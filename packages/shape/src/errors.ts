import type { ValidationIssue } from "./types.ts";

export type ShapeErrorCode =
  | "invalid-input"
  | "not-found"
  | "conflict"
  | "destructive-change-required";

export class ShapeError extends Error {
  readonly code: ShapeErrorCode;
  readonly issues?: ValidationIssue[];

  constructor(code: ShapeErrorCode, message: string, issues?: ValidationIssue[]) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.issues = issues;
  }
}

export class ShapeValidationError extends ShapeError {
  constructor(message: string, issues: ValidationIssue[]) {
    super("invalid-input", message, issues);
  }
}

export class ShapeNotFoundError extends ShapeError {
  constructor(message: string) {
    super("not-found", message);
  }
}

export class ShapeConflictError extends ShapeError {
  constructor(message: string) {
    super("conflict", message);
  }
}

export class ShapeDestructiveChangeError extends ShapeError {
  constructor(message: string) {
    super("destructive-change-required", message);
  }
}
