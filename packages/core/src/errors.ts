/** Domain errors thrown by `@ark/core`. */
export class ArkCoreError extends Error {
  readonly code: string;
  readonly issues?: unknown;

  constructor(code: string, message: string, issues?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.issues = issues;
  }
}

export class ConfigValidationError extends ArkCoreError {
  constructor(message: string, issues?: unknown) {
    super("config-invalid", message, issues);
  }
}

export class WorkspaceNotFoundError extends ArkCoreError {
  constructor(workspaceId: string) {
    super("workspace-not-found", `Workspace "${workspaceId}" was not found.`);
  }
}

export class WorkspaceConflictError extends ArkCoreError {
  constructor(message: string) {
    super("workspace-conflict", message);
  }
}

export class WorkspaceValidationError extends ArkCoreError {
  constructor(message: string) {
    super("workspace-validation", message);
  }
}

export class DirectoryUnavailableError extends ArkCoreError {
  constructor(message: string) {
    super("directory-unavailable", message);
  }
}

export class DirectoryPickerUnavailableError extends ArkCoreError {
  constructor(message = "Native folder picker is unavailable.") {
    super("picker-unavailable", message);
  }
}

export type ArkErrorCode =
  | "config-invalid"
  | "workspace-not-found"
  | "workspace-conflict"
  | "workspace-validation"
  | "directory-unavailable"
  | "picker-unavailable"
  | "validation"
  | "not-found"
  | "conflict"
  | "destructive-change-required"
  | "internal";
