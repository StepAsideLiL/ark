import { z } from "zod";

import {
  workspaceEntrySchema as registryWorkspaceEntrySchema,
  workspaceRegistrySchema,
} from "../registry-schema.ts";

export const fieldKindSchema = z.enum([
  "text",
  "longText",
  "number",
  "boolean",
  "date",
  "select",
  "multiSelect",
]);

export const fieldValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);

export const selectOptionSchema = z.object({
  key: z.string(),
  label: z.string(),
});

export const fieldDefinitionInputSchema = z.object({
  key: z.string(),
  label: z.string(),
  kind: fieldKindSchema,
  required: z.boolean().optional(),
  defaultValue: fieldValueSchema.optional(),
  options: z.array(selectOptionSchema).optional(),
});

export const fieldDefinitionSchema = z.object({
  key: z.string(),
  label: z.string(),
  kind: fieldKindSchema,
  required: z.boolean(),
  defaultValue: fieldValueSchema.optional(),
  options: z.array(selectOptionSchema).optional(),
});

export const shapeInputSchema = z.object({
  key: z.string(),
  label: z.string(),
  fields: z.array(fieldDefinitionInputSchema),
});

export const shapeSchema = z.object({
  key: z.string(),
  label: z.string(),
  fields: z.array(fieldDefinitionSchema),
  builtIn: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const noteSchema = z.object({
  id: z.string(),
  shapeKey: z.string(),
  title: z.string(),
  body: z.string(),
  fields: z.record(z.string(), fieldValueSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const createNoteInputSchema = z.object({
  shapeKey: z.string().optional(),
  title: z.string(),
  body: z.string().optional(),
  fields: z.record(z.string(), fieldValueSchema).optional(),
});

export const updateNoteInputSchema = z.object({
  title: z.string().optional(),
  body: z.string().optional(),
  fields: z.record(z.string(), fieldValueSchema).optional(),
});

export const noteFilterSchema = z.object({
  field: z.string(),
  op: z.enum(["eq", "contains", "lt", "lte", "gt", "gte"]),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export const noteSortSchema = z.union([
  z.enum(["createdAt", "updatedAt", "title"]),
  z.object({ field: z.string() }),
]);

export const noteQueryInputSchema = z.object({
  workspaceId: z.uuid(),
  search: z.string().optional(),
  shape: z.string().optional(),
  filters: z.array(noteFilterSchema).optional(),
  sort: noteSortSchema.optional(),
  order: z.enum(["asc", "desc"]).optional(),
  limit: z.number().int().min(0).optional(),
  offset: z.number().int().min(0).optional(),
});

export const queryNotesResultSchema = z.object({
  items: z.array(noteSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});

export const workspaceEntrySchema = registryWorkspaceEntrySchema;
export const workspaceRegistryOutputSchema = workspaceRegistrySchema;

export const workspaceCreateInputSchema = z.discriminatedUnion("source", [
  z.object({ name: z.string().min(1), source: z.literal("default") }),
  z.object({ name: z.string().min(1), source: z.literal("picked"), workspace: z.string().min(1) }),
]);

export const workspaceUnregisterInputSchema = z.object({ workspaceId: z.uuid() });
export const workspaceSetDefaultDirInputSchema = z.object({ directory: z.string().min(1) });
export const workspaceBrowseInputSchema = z.object({ directory: z.string().optional() });
export const workspaceCreateDirectoryInputSchema = z.object({
  parent: z.string().min(1),
  name: z.string().min(1),
});
export const pickDirectoryInputSchema = z.object({ initialDirectory: z.string().optional() });

export const workspaceMutationOutputSchema = z.object({
  workspace: workspaceEntrySchema,
  registry: workspaceRegistryOutputSchema,
});

export const directoryListingSchema = z.object({
  current: z.string(),
  parent: z.string().nullable(),
  directories: z.array(z.object({ name: z.string(), path: z.string() })),
});

export const workspaceIdInputSchema = z.object({ workspaceId: z.uuid() });
export const shapeKeyInputSchema = z.object({ workspaceId: z.uuid(), key: z.string().min(1) });
export const shapeCreateInputSchema = z.object({
  workspaceId: z.uuid(),
  input: shapeInputSchema,
});
export const shapeUpdateInputSchema = z.object({
  workspaceId: z.uuid(),
  key: z.string().min(1),
  input: shapeInputSchema,
  destructive: z.boolean().optional(),
});
export const noteIdInputSchema = z.object({
  workspaceId: z.uuid(),
  id: z.string().min(1),
});
export const noteCreateInputSchema = z.object({
  workspaceId: z.uuid(),
  input: createNoteInputSchema,
});
export const noteUpdateInputSchema = z.object({
  workspaceId: z.uuid(),
  id: z.string().min(1),
  patch: updateNoteInputSchema,
});

export type WorkspaceCreateInput = z.infer<typeof workspaceCreateInputSchema>;
