import type { FieldValue, Note, Shape, ValidationIssue } from "@ark/core";

export type FieldDrafts = Record<string, FieldValue | undefined>;

export function draftsFromNote(note: Note | null, shape: Shape | undefined): FieldDrafts {
  const drafts: FieldDrafts = {};
  if (!shape) {
    return drafts;
  }
  for (const field of shape.fields) {
    const value = note?.fields[field.key];
    drafts[field.key] = value === undefined ? undefined : value;
  }
  return drafts;
}

/** Build the fields payload, omitting unset optional Fields. */
export function buildFieldsPayload(shape: Shape, drafts: FieldDrafts): Record<string, FieldValue> {
  const payload: Record<string, FieldValue> = {};
  for (const field of shape.fields) {
    const value = drafts[field.key];
    if (value !== undefined) {
      payload[field.key] = value;
    }
  }
  return payload;
}

export type TriState = "unset" | "yes" | "no";

export function booleanTriState(value: FieldValue | undefined): TriState {
  if (value === true) {
    return "yes";
  }
  if (value === false) {
    return "no";
  }
  return "unset";
}

export function triStateToBoolean(value: TriState): boolean | undefined {
  return value === "unset" ? undefined : value === "yes";
}

export interface IssueLike {
  path?: string;
  field?: string;
  message?: string;
}

export function extractIssues(error: unknown): ValidationIssue[] {
  const data =
    typeof error === "object" && error !== null && "data" in error
      ? (error as { data?: unknown }).data
      : undefined;
  if (typeof data === "object" && data !== null && "issues" in data) {
    const issues = (data as { issues?: unknown }).issues;
    if (Array.isArray(issues)) {
      return issues
        .filter(
          (issue): issue is Record<string, unknown> => typeof issue === "object" && issue !== null,
        )
        .map((issue) => {
          const result: ValidationIssue = {
            path: typeof issue.path === "string" ? issue.path : "",
            message: typeof issue.message === "string" ? issue.message : "Invalid value",
          };
          if (typeof issue.field === "string") {
            result.field = issue.field;
          }
          return result;
        });
    }
  }
  if (error instanceof Error && error.message) {
    return [{ path: "", message: error.message }];
  }
  return [{ path: "", message: "Unknown error" }];
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export function errorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

export function makeSnippet(body: string, query: string, maxLength = 140): string {
  const compact = body.replace(/\s+/g, " ").trim();
  if (compact.length === 0) {
    return "";
  }
  if (compact.length <= maxLength) {
    return compact;
  }
  const needle = query.trim().toLowerCase();
  const index = needle ? compact.toLowerCase().indexOf(needle) : -1;
  const start = Math.max(0, index >= 0 ? index - 40 : 0);
  const excerpt = compact.slice(start, start + maxLength);
  return `${start > 0 ? "…" : ""}${excerpt}${start + maxLength < compact.length ? "…" : ""}`;
}

export function countWords(text: string): number {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}

export function basename(path: string): string {
  const parts = path.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

export function isFilesystemSafeName(name: string): boolean {
  const trimmed = name.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== "." &&
    trimmed !== ".." &&
    !/[/\\\0<>:"|?*]/.test(trimmed) &&
    !trimmed.endsWith(".") &&
    !trimmed.endsWith(" ") &&
    !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(trimmed)
  );
}

export function joinPath(parent: string, segment: string): string {
  const separator = parent.includes("\\") && !parent.includes("/") ? "\\" : "/";
  return `${parent.replace(/[/\\]+$/, "")}${separator}${segment}`;
}
