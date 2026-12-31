import type { CorePaths } from "../paths.ts";
import type { WorkspaceRegistry } from "../registry-schema.ts";
import type { ShapeStore } from "@ark/shape";

import {
  ShapeConflictError,
  ShapeDestructiveChangeError,
  ShapeError,
  ShapeNotFoundError,
  ShapeValidationError,
} from "@ark/shape";
import { ORPCError, os } from "@orpc/server";
import { z } from "zod";

import { browseDirectories, createSubdirectory } from "../directory-browser.ts";
import {
  ArkCoreError,
  DirectoryPickerUnavailableError,
  WorkspaceNotFoundError,
} from "../errors.ts";
import { type WorkspaceService } from "../workspace-service.ts";
import {
  directoryListingSchema,
  noteCreateInputSchema,
  noteIdInputSchema,
  noteQueryInputSchema,
  noteSchema,
  noteUpdateInputSchema,
  pickDirectoryInputSchema,
  queryNotesResultSchema,
  shapeCreateInputSchema,
  shapeKeyInputSchema,
  shapeSchema,
  shapeUpdateInputSchema,
  workspaceBrowseInputSchema,
  workspaceCreateDirectoryInputSchema,
  workspaceCreateInputSchema,
  workspaceIdInputSchema,
  workspaceMutationOutputSchema,
  workspaceRegistryOutputSchema,
  workspaceSetDefaultDirInputSchema,
  workspaceUnregisterInputSchema,
} from "./contract.ts";

export type DirectoryPicker = (initialDirectory?: string) => Promise<string | null>;

export interface CreateArkCoreOptions {
  configDir?: string;
  dataDir?: string;
  migrationsFolder?: string;
  pickDirectory?: DirectoryPicker;
}

export interface ArkCore {
  readonly service: WorkspaceService;
  readonly router: ArkRouter;
  close(): void;
}

const okSchema = z.object({ ok: z.literal(true) });
const shapeListOutputSchema = z.object({ shapes: z.array(shapeSchema) });
const shapeOutputSchema = z.object({ shape: shapeSchema });
const noteOutputSchema = z.object({ note: noteSchema });
const deletedSchema = z.object({ ok: z.literal(true) });
const pickOutputSchema = z.object({ path: z.string().nullable() });
const createDirectoryOutputSchema = z.object({ path: z.string() });

type ErrorData = { issues?: unknown; [key: string]: unknown };

function orpcError(
  code: string,
  message: string,
  data: ErrorData = {},
): ORPCError<string, ErrorData> {
  return new ORPCError<string, ErrorData>(code, { message, data });
}

function mapError(error: unknown): ORPCError<string, ErrorData> {
  if (error instanceof ORPCError) {
    return error as ORPCError<string, ErrorData>;
  }
  if (error instanceof WorkspaceNotFoundError) {
    return orpcError("workspace-not-found", error.message);
  }
  if (error instanceof DirectoryPickerUnavailableError) {
    return orpcError("picker-unavailable", error.message);
  }
  if (error instanceof ArkCoreError) {
    return orpcError(error.code, error.message, error.issues ? { issues: error.issues } : {});
  }
  if (error instanceof ShapeValidationError) {
    return orpcError("validation", error.message, { issues: error.issues });
  }
  if (error instanceof ShapeNotFoundError) {
    return orpcError("not-found", error.message);
  }
  if (error instanceof ShapeConflictError) {
    return orpcError("conflict", error.message);
  }
  if (error instanceof ShapeDestructiveChangeError) {
    return orpcError("destructive-change-required", error.message);
  }
  if (error instanceof ShapeError) {
    return orpcError(error.code, error.message, error.issues ? { issues: error.issues } : {});
  }
  return orpcError("internal", error instanceof Error ? error.message : String(error));
}

function run<T>(fn: () => T | Promise<T>): Promise<T> {
  return Promise.resolve()
    .then(fn)
    .catch((error: unknown) => {
      throw mapError(error);
    });
}

function cloneRegistry(registry: WorkspaceRegistry): WorkspaceRegistry {
  return structuredClone(registry);
}

export function createArkRouter(core: {
  service: WorkspaceService;
  paths: CorePaths;
  pickDirectory?: DirectoryPicker;
}): ReturnType<typeof buildRouter> {
  const { service, pickDirectory } = core;
  return buildRouter(service, pickDirectory);
}

function buildRouter(service: WorkspaceService, pickDirectory?: DirectoryPicker) {
  const storeFor = (workspaceId: string): ShapeStore => service.getStore(workspaceId);

  return {
    workspace: {
      registry: os
        .output(workspaceRegistryOutputSchema)
        .handler(() => run(() => cloneRegistry(service.getRegistry()))),

      create: os
        .input(workspaceCreateInputSchema)
        .output(workspaceMutationOutputSchema)
        .handler(({ input }) =>
          run(() => {
            if (input.source === "default") {
              return service.createDefault({ name: input.name });
            }
            return service.createPicked({ name: input.name, workspace: input.workspace });
          }),
        ),

      unregister: os
        .input(workspaceUnregisterInputSchema)
        .output(workspaceRegistryOutputSchema)
        .handler(({ input }) => run(() => service.unregister(input.workspaceId))),

      setDefaultWorkspaceDir: os
        .input(workspaceSetDefaultDirInputSchema)
        .output(workspaceRegistryOutputSchema)
        .handler(({ input }) => run(() => service.setDefaultWorkspaceDir(input.directory))),

      browseDirectories: os
        .input(workspaceBrowseInputSchema)
        .output(directoryListingSchema)
        .handler(({ input }) =>
          run(() => browseDirectories(service.paths.defaultWorkspaceDir, input.directory)),
        ),

      createDirectory: os
        .input(workspaceCreateDirectoryInputSchema)
        .output(createDirectoryOutputSchema)
        .handler(({ input }) =>
          run(() => ({ path: createSubdirectory(input.parent, input.name) })),
        ),
    },

    shape: {
      list: os
        .input(workspaceIdInputSchema)
        .output(shapeListOutputSchema)
        .handler(({ input }) => run(() => ({ shapes: storeFor(input.workspaceId).listShapes() }))),

      get: os
        .input(shapeKeyInputSchema)
        .output(shapeOutputSchema)
        .handler(({ input }) =>
          run(() => ({ shape: storeFor(input.workspaceId).getShape(input.key) })),
        ),

      create: os
        .input(shapeCreateInputSchema)
        .output(shapeOutputSchema)
        .handler(({ input }) =>
          run(() => ({ shape: storeFor(input.workspaceId).createShape(input.input) })),
        ),

      update: os
        .input(shapeUpdateInputSchema)
        .output(shapeOutputSchema)
        .handler(({ input }) =>
          run(() => ({
            shape: storeFor(input.workspaceId).updateShape(
              input.key,
              input.input,
              input.destructive !== undefined ? { destructive: input.destructive } : {},
            ),
          })),
        ),

      delete: os
        .input(shapeKeyInputSchema)
        .output(deletedSchema)
        .handler(({ input }) =>
          run(() => {
            storeFor(input.workspaceId).deleteShape(input.key);
            return { ok: true as const };
          }),
        ),
    },

    note: {
      query: os
        .input(noteQueryInputSchema)
        .output(queryNotesResultSchema)
        .handler(({ input }) =>
          run(() => {
            const { workspaceId, ...query } = input;
            return storeFor(workspaceId).queryNotes(query);
          }),
        ),

      get: os
        .input(noteIdInputSchema)
        .output(noteOutputSchema)
        .handler(({ input }) =>
          run(() => ({ note: storeFor(input.workspaceId).getNote(input.id) })),
        ),

      create: os
        .input(noteCreateInputSchema)
        .output(noteOutputSchema)
        .handler(({ input }) =>
          run(() => ({ note: storeFor(input.workspaceId).createNote(input.input) })),
        ),

      update: os
        .input(noteUpdateInputSchema)
        .output(noteOutputSchema)
        .handler(({ input }) =>
          run(() => ({ note: storeFor(input.workspaceId).updateNote(input.id, input.patch) })),
        ),

      delete: os
        .input(noteIdInputSchema)
        .output(deletedSchema)
        .handler(({ input }) =>
          run(() => {
            storeFor(input.workspaceId).deleteNote(input.id);
            return { ok: true as const };
          }),
        ),
    },

    system: {
      health: os.output(okSchema).handler(() => Promise.resolve({ ok: true as const })),

      pickDirectory: os
        .input(pickDirectoryInputSchema)
        .output(pickOutputSchema)
        .handler(({ input }) =>
          run(async () => {
            if (!pickDirectory) {
              throw new DirectoryPickerUnavailableError();
            }
            const selected = await pickDirectory(input.initialDirectory);
            return { path: selected };
          }),
        ),
    },
  };
}

export type ArkRouter = ReturnType<typeof createArkRouter>;
