import { isAbsolute, resolve } from "node:path";
import { z } from "zod";

export interface WorkspaceEntry {
  id: string;
  name: string;
  workspace: string;
  createdAt: string;
}

export interface WorkspaceRegistry {
  defaultWorkspaceDir: string;
  workspaces: WorkspaceEntry[];
}

export function canonicalPath(value: string): string {
  const resolved = resolve(value);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

const absolutePath = z
  .string()
  .min(1)
  .refine((value) => isAbsolute(value), { message: "Path must be absolute" });

export const workspaceEntrySchema = z.strictObject({
  id: z.uuid(),
  name: z.string().trim().min(1),
  workspace: absolutePath,
  createdAt: z.iso.datetime(),
});

export const workspaceRegistrySchema = z
  .strictObject({
    defaultWorkspaceDir: absolutePath,
    workspaces: z.array(workspaceEntrySchema),
  })
  .superRefine((value, context) => {
    const ids = new Set<string>();
    const paths = new Set<string>();
    value.workspaces.forEach((entry, index) => {
      if (ids.has(entry.id)) {
        context.addIssue({
          code: "custom",
          path: ["workspaces", index, "id"],
          message: `Duplicate Workspace ID "${entry.id}"`,
        });
      }
      ids.add(entry.id);

      const canonical = canonicalPath(entry.workspace);
      if (paths.has(canonical)) {
        context.addIssue({
          code: "custom",
          path: ["workspaces", index, "workspace"],
          message: `Duplicate Workspace directory "${entry.workspace}"`,
        });
      }
      paths.add(canonical);
    });
  });
