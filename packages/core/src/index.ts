/**
 * Workspace registry, Shape stores and typed RPC for ARK.
 *
 * @module @ark/core
 */

import type { ArkRouter, CreateArkCoreOptions, DirectoryPicker } from "./rpc/router.ts";
import type { RouterClient } from "@orpc/server";

import { resolveCorePaths } from "./paths.ts";
import { createArkRouter } from "./rpc/router.ts";
import { WorkspaceService } from "./workspace-service.ts";

export {
  createSubdirectory,
  browseDirectories,
  validateDirectoryName,
} from "./directory-browser.ts";
export {
  ArkCoreError,
  ConfigValidationError,
  DirectoryPickerUnavailableError,
  DirectoryUnavailableError,
  WorkspaceConflictError,
  WorkspaceNotFoundError,
  WorkspaceValidationError,
  type ArkErrorCode,
} from "./errors.ts";
export { resolveCorePaths, type CorePathOptions, type CorePaths } from "./paths.ts";
export {
  canonicalPath,
  workspaceEntrySchema,
  workspaceRegistrySchema,
  type WorkspaceEntry,
  type WorkspaceRegistry,
} from "./registry-schema.ts";
export type { DirectoryPicker, ArkRouter } from "./rpc/router.ts";
export { createArkRouter } from "./rpc/router.ts";
export {
  createNoteInputSchema,
  fieldDefinitionInputSchema,
  fieldDefinitionSchema,
  fieldKindSchema,
  fieldValueSchema,
  noteFilterSchema,
  noteQueryInputSchema,
  noteSchema,
  noteSortSchema,
  queryNotesResultSchema,
  selectOptionSchema,
  shapeInputSchema,
  shapeSchema,
  updateNoteInputSchema,
  workspaceBrowseInputSchema,
  workspaceCreateDirectoryInputSchema,
  workspaceCreateInputSchema,
  workspaceEntrySchema as workspaceEntryRpcSchema,
  workspaceMutationOutputSchema,
  workspaceRegistryOutputSchema,
  workspaceSetDefaultDirInputSchema,
  workspaceUnregisterInputSchema,
  type WorkspaceCreateInput,
} from "./rpc/contract.ts";
export {
  WorkspaceService,
  type CreateDefaultWorkspaceInput,
  type CreatePickedWorkspaceInput,
  type WorkspaceMutationResult,
  type WorkspaceServiceOptions,
} from "./workspace-service.ts";
export {
  isExistingDirectory,
  loadRegistry,
  parseRegistry,
  workspaceStoreFile,
  writeRegistry,
} from "./registry.ts";
export {
  ShapeConflictError,
  ShapeDestructiveChangeError,
  ShapeError,
  ShapeNotFoundError,
  ShapeValidationError,
  openShapeStore,
  type CreateNoteInput,
  type FieldDefinition,
  type FieldDefinitionInput,
  type FieldKind,
  type FieldValue,
  type FilterOperator,
  type Note,
  type NoteFilter,
  type NoteSort,
  type QueryNotesInput,
  type QueryNotesResult,
  type SelectOption,
  type Shape,
  type ShapeErrorCode,
  type ShapeInput,
  type ShapeStore,
  type SortOrder,
  type UpdateNoteInput,
  type UpdateShapeOptions,
  type ValidationIssue,
} from "@ark/shape";

export interface ArkCore {
  readonly service: WorkspaceService;
  readonly router: ReturnType<typeof createArkRouter>;
  close(): void;
}

/** Create the core services and typed RPC router. Loads and validates the registry eagerly. */
export function createArkCore(options: CreateArkCoreOptions = {}): ArkCore {
  const paths = resolveCorePaths({
    ...(options.configDir !== undefined ? { configDir: options.configDir } : {}),
    ...(options.dataDir !== undefined ? { dataDir: options.dataDir } : {}),
  });
  const service = new WorkspaceService({
    paths,
    ...(options.migrationsFolder !== undefined
      ? { migrationsFolder: options.migrationsFolder }
      : {}),
  });
  const router = createArkRouter({
    service,
    paths,
    ...(options.pickDirectory !== undefined ? { pickDirectory: options.pickDirectory } : {}),
  });
  return {
    service,
    router,
    close() {
      service.close();
    },
  };
}

export type ArkClient = RouterClient<ArkRouter>;
export type { DirectoryPicker as ArkDirectoryPicker };
