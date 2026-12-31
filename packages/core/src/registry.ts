import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { ConfigValidationError } from "./errors.ts";
import {
  type WorkspaceEntry,
  type WorkspaceRegistry,
  workspaceRegistrySchema,
} from "./registry-schema.ts";

export interface LoadRegistryOptions {
  registryFile: string;
  defaultWorkspaceDir: string;
  onPruned?: (entry: WorkspaceEntry) => void;
}

export function isExistingDirectory(path: string): boolean {
  try {
    return existsSync(path) && statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function ensureDirectory(path: string, label: string): void {
  if (existsSync(path) && !isExistingDirectory(path)) {
    throw new ConfigValidationError(`${label} "${path}" is not a directory.`);
  }
  try {
    mkdirSync(path, { recursive: true });
  } catch (error) {
    throw new ConfigValidationError(
      `Could not create ${label.toLowerCase()} "${path}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export function parseRegistry(raw: string, file: string): WorkspaceRegistry {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new ConfigValidationError(
      `Could not parse ${file}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const result = workspaceRegistrySchema.safeParse(data);
  if (!result.success) {
    throw new ConfigValidationError(
      `Invalid workspace registry ${file}: ${result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`,
      result.error.issues,
    );
  }
  return result.data;
}

export function writeRegistry(file: string, registry: WorkspaceRegistry): void {
  const result = workspaceRegistrySchema.safeParse(registry);
  if (!result.success) {
    throw new ConfigValidationError(
      `Invalid workspace registry: ${result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`,
      result.error.issues,
    );
  }
  mkdirSync(dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(result.data, null, 2)}\n`, "utf8");
  renameSync(temporary, file);
}

/**
 * Read, validate and normalize `workspace.json`. Missing files create defaults;
 * malformed files fail without overwriting. Entries whose directory is missing
 * are pruned and the registry is rewritten.
 */
export function loadRegistry(options: LoadRegistryOptions): WorkspaceRegistry {
  const { registryFile, defaultWorkspaceDir, onPruned } = options;
  let registry: WorkspaceRegistry;
  let changed = false;

  if (!existsSync(registryFile)) {
    registry = { defaultWorkspaceDir, workspaces: [] };
    ensureDirectory(dirname(registryFile), "OS Config directory");
    writeRegistry(registryFile, registry);
    changed = true;
  } else {
    const raw = readFileSync(registryFile, "utf8");
    registry = parseRegistry(raw, registryFile);
  }

  ensureDirectory(registry.defaultWorkspaceDir, "Default Workspace Directory");

  const kept: WorkspaceEntry[] = [];
  for (const entry of registry.workspaces) {
    if (isExistingDirectory(entry.workspace)) {
      kept.push(entry);
    } else {
      changed = true;
      onPruned?.(entry);
    }
  }

  if (kept.length !== registry.workspaces.length) {
    registry = { ...registry, workspaces: kept };
  }
  if (changed) {
    writeRegistry(registryFile, registry);
  }
  return registry;
}

export function workspaceStoreFile(workspaceDir: string): string {
  return join(workspaceDir, ".ark", "shape.db");
}
