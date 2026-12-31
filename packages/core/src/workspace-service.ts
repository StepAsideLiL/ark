import type { CorePaths } from "./paths.ts";
import type { WorkspaceEntry, WorkspaceRegistry } from "./registry-schema.ts";
import type { ShapeStore } from "@ark/shape";

import { openShapeStore } from "@ark/shape";
import { existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

import { validateDirectoryName } from "./directory-browser.ts";
import {
  DirectoryUnavailableError,
  WorkspaceConflictError,
  WorkspaceNotFoundError,
  WorkspaceValidationError,
} from "./errors.ts";
import { canonicalPath } from "./registry-schema.ts";
import {
  isExistingDirectory,
  loadRegistry,
  workspaceStoreFile,
  writeRegistry,
} from "./registry.ts";

export interface WorkspaceServiceOptions {
  paths: CorePaths;
  migrationsFolder?: string;
}

export interface CreateDefaultWorkspaceInput {
  name: string;
}

export interface CreatePickedWorkspaceInput {
  name: string;
  workspace: string;
}

export interface WorkspaceMutationResult {
  workspace: WorkspaceEntry;
  registry: WorkspaceRegistry;
}

export class WorkspaceService {
  readonly paths: CorePaths;
  private readonly migrationsFolder: string | undefined;
  private readonly stores = new Map<string, ShapeStore>();
  private registry: WorkspaceRegistry;

  constructor(options: WorkspaceServiceOptions) {
    this.paths = options.paths;
    this.migrationsFolder = options.migrationsFolder;
    this.registry = loadRegistry({
      registryFile: this.paths.registryFile,
      defaultWorkspaceDir: this.paths.defaultWorkspaceDir,
    });
  }

  /** Reload and prune the registry. */
  refresh(): WorkspaceRegistry {
    this.registry = loadRegistry({
      registryFile: this.paths.registryFile,
      defaultWorkspaceDir: this.paths.defaultWorkspaceDir,
      onPruned: (entry) => {
        this.closeStore(entry.id);
      },
    });
    return this.cloneRegistry();
  }

  getRegistry(): WorkspaceRegistry {
    return this.refresh();
  }

  createDefault(input: CreateDefaultWorkspaceInput): WorkspaceMutationResult {
    const name = validateDirectoryName(input.name);
    this.refresh();
    const target = resolve(this.paths.defaultWorkspaceDir, name);
    if (this.hasPath(target)) {
      throw new WorkspaceConflictError(`Workspace directory "${target}" is already registered.`);
    }
    if (existsSync(target)) {
      throw new WorkspaceConflictError(
        `"${target}" already exists. Use "Select from Files" to adopt an existing folder.`,
      );
    }

    let createdTarget = false;
    let createdArkDir = false;
    try {
      mkdirSync(target, { recursive: false });
      createdTarget = true;
      const storeResult = this.openStoreAt(target);
      createdArkDir = storeResult.createdArkDir;
      const entry: WorkspaceEntry = {
        id: crypto.randomUUID(),
        name,
        workspace: target,
        createdAt: new Date().toISOString(),
      };
      const nextRegistry: WorkspaceRegistry = {
        ...this.registry,
        workspaces: [...this.registry.workspaces, entry],
      };
      try {
        writeRegistry(this.paths.registryFile, nextRegistry);
      } catch (error) {
        storeResult.store.close();
        throw error;
      }
      this.registry = nextRegistry;
      this.stores.set(entry.id, storeResult.store);
      return { workspace: entry, registry: this.cloneRegistry() };
    } catch (error) {
      if (createdTarget) {
        rmSync(target, { recursive: true, force: true });
      } else if (createdArkDir) {
        rmSync(join(target, ".ark"), { recursive: true, force: true });
      }
      throw error;
    }
  }

  createPicked(input: CreatePickedWorkspaceInput): WorkspaceMutationResult {
    const name = validateDirectoryName(input.name);
    if (!isAbsolute(input.workspace)) {
      throw new WorkspaceValidationError("Workspace directory must be an absolute path.");
    }
    const workspace = resolve(input.workspace);
    if (!isExistingDirectory(workspace)) {
      throw new WorkspaceValidationError(`"${workspace}" does not exist or is not a directory.`);
    }
    this.refresh();
    if (this.hasPath(workspace)) {
      throw new WorkspaceConflictError(`Workspace directory "${workspace}" is already registered.`);
    }

    let createdArkDir = false;
    try {
      const storeResult = this.openStoreAt(workspace);
      createdArkDir = storeResult.createdArkDir;
      const entry: WorkspaceEntry = {
        id: crypto.randomUUID(),
        name,
        workspace,
        createdAt: new Date().toISOString(),
      };
      const nextRegistry: WorkspaceRegistry = {
        ...this.registry,
        workspaces: [...this.registry.workspaces, entry],
      };
      try {
        writeRegistry(this.paths.registryFile, nextRegistry);
      } catch (error) {
        storeResult.store.close();
        if (createdArkDir) {
          rmSync(join(workspace, ".ark"), { recursive: true, force: true });
        }
        throw error;
      }
      this.registry = nextRegistry;
      this.stores.set(entry.id, storeResult.store);
      return { workspace: entry, registry: this.cloneRegistry() };
    } catch (error) {
      if (createdArkDir) {
        rmSync(join(workspace, ".ark"), { recursive: true, force: true });
      }
      throw error;
    }
  }

  unregister(workspaceId: string): WorkspaceRegistry {
    this.refresh();
    const entry = this.registry.workspaces.find((item) => item.id === workspaceId);
    if (!entry) {
      throw new WorkspaceNotFoundError(workspaceId);
    }
    const nextRegistry: WorkspaceRegistry = {
      ...this.registry,
      workspaces: this.registry.workspaces.filter((item) => item.id !== workspaceId),
    };
    writeRegistry(this.paths.registryFile, nextRegistry);
    this.closeStore(workspaceId);
    this.registry = nextRegistry;
    return this.cloneRegistry();
  }

  setDefaultWorkspaceDir(directory: string): WorkspaceRegistry {
    if (!isAbsolute(directory)) {
      throw new WorkspaceValidationError("Default Workspace Directory must be an absolute path.");
    }
    const resolved = resolve(directory);
    if (!isExistingDirectory(resolved)) {
      throw new DirectoryUnavailableError(`"${resolved}" does not exist or is not a directory.`);
    }
    this.refresh();
    const nextRegistry: WorkspaceRegistry = {
      ...this.registry,
      defaultWorkspaceDir: resolved,
    };
    writeRegistry(this.paths.registryFile, nextRegistry);
    this.registry = nextRegistry;
    return this.cloneRegistry();
  }

  getStore(workspaceId: string): ShapeStore {
    const existing = this.stores.get(workspaceId);
    if (existing) {
      // A missing directory should be pruned even when the store is still cached.
      if (!isExistingDirectory(this.findEntry(workspaceId)?.workspace ?? "")) {
        this.closeStore(workspaceId);
        this.refresh();
        throw new WorkspaceNotFoundError(workspaceId);
      }
      return existing;
    }
    this.refresh();
    const entry = this.registry.workspaces.find((item) => item.id === workspaceId);
    if (!entry) {
      throw new WorkspaceNotFoundError(workspaceId);
    }
    const storeResult = this.openStoreAt(entry.workspace);
    this.stores.set(workspaceId, storeResult.store);
    return storeResult.store;
  }

  close(): void {
    for (const store of this.stores.values()) {
      store.close();
    }
    this.stores.clear();
  }

  private findEntry(workspaceId: string): WorkspaceEntry | undefined {
    return this.registry.workspaces.find((item) => item.id === workspaceId);
  }

  private hasPath(workspacePath: string): boolean {
    const canonical = canonicalPath(workspacePath);
    return this.registry.workspaces.some((entry) => canonicalPath(entry.workspace) === canonical);
  }

  private cloneRegistry(): WorkspaceRegistry {
    return structuredClone(this.registry);
  }

  private closeStore(workspaceId: string): void {
    const store = this.stores.get(workspaceId);
    if (!store) {
      return;
    }
    this.stores.delete(workspaceId);
    try {
      store.close();
    } catch {
      // Closing a store that already failed to open is harmless.
    }
  }

  private openStoreAt(workspaceDir: string): { store: ShapeStore; createdArkDir: boolean } {
    const arkDir = join(workspaceDir, ".ark");
    const createdArkDir = !existsSync(arkDir);
    if (createdArkDir) {
      mkdirSync(arkDir, { recursive: true });
    } else if (!statSync(arkDir).isDirectory()) {
      throw new DirectoryUnavailableError(`"${arkDir}" exists and is not a directory.`);
    }
    const file = workspaceStoreFile(workspaceDir);
    try {
      const store = openShapeStore({
        file,
        ...(this.migrationsFolder ? { migrationsFolder: this.migrationsFolder } : {}),
      });
      return { store, createdArkDir };
    } catch (error) {
      if (createdArkDir) {
        rmSync(arkDir, { recursive: true, force: true });
      }
      throw error;
    }
  }
}
