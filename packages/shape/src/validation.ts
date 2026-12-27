import type {
  FieldDefinition,
  FieldDefinitionInput,
  FieldKind,
  FieldValue,
  SelectOption,
  ShapeInput,
  ValidationIssue,
} from "./types.ts";

import { ShapeValidationError } from "./errors.ts";

const KEY_PATTERN = /^[a-z][a-z0-9_-]*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const FIELD_KINDS: readonly FieldKind[] = [
  "text",
  "longText",
  "number",
  "boolean",
  "date",
  "select",
  "multiSelect",
];

export function isValidKey(key: unknown): key is string {
  return typeof key === "string" && KEY_PATTERN.test(key);
}

export function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSelectKind(kind: FieldKind): boolean {
  return kind === "select" || kind === "multiSelect";
}

function validateValue(field: FieldDefinition, value: unknown): string | null {
  switch (field.kind) {
    case "text":
    case "longText": {
      if (typeof value !== "string") {
        return `${field.label} must be a string`;
      }
      return null;
    }
    case "number": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return `${field.label} must be a finite number`;
      }
      return null;
    }
    case "boolean": {
      if (typeof value !== "boolean") {
        return `${field.label} must be a boolean`;
      }
      return null;
    }
    case "date": {
      if (typeof value !== "string" || !isValidDate(value)) {
        return `${field.label} must be a calendar date (YYYY-MM-DD)`;
      }
      return null;
    }
    case "select": {
      if (typeof value !== "string") {
        return `${field.label} must be an option key`;
      }
      const keys = new Set((field.options ?? []).map((option) => option.key));
      if (!keys.has(value)) {
        return `${field.label} must be one of its option keys`;
      }
      return null;
    }
    case "multiSelect": {
      if (!Array.isArray(value)) {
        return `${field.label} must be an array of option keys`;
      }
      const keys = new Set((field.options ?? []).map((option) => option.key));
      const seen = new Set<string>();
      for (const item of value) {
        if (typeof item !== "string" || !keys.has(item)) {
          return `${field.label} contains an unknown option key`;
        }
        if (seen.has(item)) {
          return `${field.label} contains a duplicate option key`;
        }
        seen.add(item);
      }
      return null;
    }
  }
}

function isMissingValue(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function normalizeOptions(
  options: SelectOption[] | undefined,
  issues: ValidationIssue[],
  basePath: string,
  fieldKey: string | undefined,
  fieldLabel: string,
): SelectOption[] | undefined {
  if (options === undefined) {
    issues.push({
      path: `${basePath}.options`,
      field: fieldKey,
      message: `${fieldLabel} must define at least one option`,
    });
    return undefined;
  }
  if (!Array.isArray(options) || options.length === 0) {
    issues.push({
      path: `${basePath}.options`,
      field: fieldKey,
      message: `${fieldLabel} must define at least one option`,
    });
    return undefined;
  }
  const seen = new Set<string>();
  const normalized: SelectOption[] = [];
  for (const [index, option] of options.entries()) {
    const path = `${basePath}.options.${index}`;
    if (!isPlainObject(option)) {
      issues.push({ path, field: fieldKey, message: "Option must be an object" });
      continue;
    }
    if (!isValidKey(option.key)) {
      issues.push({
        path: `${path}.key`,
        field: fieldKey,
        message: "Option key must be a lowercase slug",
      });
    } else if (seen.has(option.key)) {
      issues.push({
        path: `${path}.key`,
        field: fieldKey,
        message: `Duplicate option key "${option.key}"`,
      });
    } else {
      seen.add(option.key);
    }
    if (typeof option.label !== "string" || option.label.trim().length === 0) {
      issues.push({
        path: `${path}.label`,
        field: fieldKey,
        message: "Option label must be a non-empty string",
      });
      continue;
    }
    if (typeof option.key === "string") {
      normalized.push({ key: option.key, label: option.label });
    }
  }
  return normalized;
}

function normalizeField(
  input: FieldDefinitionInput,
  index: number,
  issues: ValidationIssue[],
): FieldDefinition | undefined {
  const basePath = `fields.${index}`;
  if (!isPlainObject(input)) {
    issues.push({ path: basePath, message: "Field must be an object" });
    return undefined;
  }
  const fieldKey = typeof input.key === "string" ? input.key : undefined;
  const fieldLabel = typeof input.label === "string" ? input.label : "";
  let valid = true;

  if (!isValidKey(input.key)) {
    issues.push({
      path: `${basePath}.key`,
      field: fieldKey,
      message: "Field key must be a lowercase slug",
    });
    valid = false;
  }
  if (typeof input.label !== "string" || input.label.trim().length === 0) {
    issues.push({
      path: `${basePath}.label`,
      field: fieldKey,
      message: "Field label must be a non-empty string",
    });
    valid = false;
  }
  if (!FIELD_KINDS.includes(input.kind)) {
    issues.push({
      path: `${basePath}.kind`,
      field: fieldKey,
      message: `Field kind must be one of: ${FIELD_KINDS.join(", ")}`,
    });
    valid = false;
  }
  if (input.required !== undefined && typeof input.required !== "boolean") {
    issues.push({
      path: `${basePath}.required`,
      field: fieldKey,
      message: "Field required must be a boolean",
    });
    valid = false;
  }

  const selectKind = FIELD_KINDS.includes(input.kind) && isSelectKind(input.kind);
  let options: SelectOption[] | undefined;

  if (selectKind) {
    options = normalizeOptions(input.options, issues, basePath, fieldKey, fieldLabel || "Field");
    if (options === undefined) {
      valid = false;
    }
  } else if (input.options !== undefined) {
    issues.push({
      path: `${basePath}.options`,
      field: fieldKey,
      message: "Options are only allowed for select and multiSelect fields",
    });
    valid = false;
  }

  const field: FieldDefinition = {
    key: typeof input.key === "string" ? input.key : "",
    label: fieldLabel,
    kind: input.kind,
    required: input.required ?? false,
  };
  if (options !== undefined) {
    field.options = options;
  }
  if (input.defaultValue !== undefined) {
    if (valid || FIELD_KINDS.includes(input.kind)) {
      const error = validateValue(field, input.defaultValue);
      if (error !== null) {
        issues.push({
          path: `${basePath}.defaultValue`,
          field: fieldKey,
          message: `Invalid default value: ${error}`,
        });
        valid = false;
      } else {
        field.defaultValue = cloneValue(input.defaultValue as FieldValue);
      }
    }
  }

  return valid ? field : undefined;
}

export function cloneValue(value: FieldValue): FieldValue {
  return Array.isArray(value) ? [...value] : value;
}

export interface NormalizedShapeInput {
  key: string;
  label: string;
  fields: FieldDefinition[];
}

export function normalizeShapeInput(input: ShapeInput): NormalizedShapeInput {
  const issues: ValidationIssue[] = [];
  if (!isPlainObject(input)) {
    throw new ShapeValidationError("Shape definition is invalid", [
      { path: "", message: "Shape definition must be an object" },
    ]);
  }
  if (!isValidKey(input.key)) {
    issues.push({ path: "key", message: "Shape key must be a lowercase slug" });
  }
  if (typeof input.label !== "string" || input.label.trim().length === 0) {
    issues.push({ path: "label", message: "Shape label must be a non-empty string" });
  }
  if (!Array.isArray(input.fields)) {
    issues.push({ path: "fields", message: "Shape fields must be an array" });
  }

  const fields: FieldDefinition[] = [];
  const seen = new Set<string>();
  if (Array.isArray(input.fields)) {
    for (const [index, fieldInput] of input.fields.entries()) {
      const field = normalizeField(fieldInput, index, issues);
      if (field === undefined) {
        continue;
      }
      if (seen.has(field.key)) {
        issues.push({
          path: `fields.${index}.key`,
          field: field.key,
          message: `Duplicate field key "${field.key}"`,
        });
        continue;
      }
      seen.add(field.key);
      fields.push(field);
    }
  }

  if (issues.length > 0) {
    throw new ShapeValidationError("Shape definition is invalid", issues);
  }

  return {
    key: input.key,
    label: input.label,
    fields,
  };
}

export function validateNoteFields(
  shapeKey: string,
  fields: FieldDefinition[],
  rawFields: unknown,
  options: { applyDefaults: boolean } = { applyDefaults: true },
): Record<string, FieldValue> {
  const issues: ValidationIssue[] = [];
  if (rawFields === undefined) {
    rawFields = {};
  }
  if (!isPlainObject(rawFields)) {
    throw new ShapeValidationError("Note fields are invalid", [
      { path: "fields", message: "Note fields must be an object" },
    ]);
  }

  const knownKeys = new Set(fields.map((field) => field.key));
  for (const key of Object.keys(rawFields)) {
    if (!knownKeys.has(key)) {
      issues.push({
        path: `fields.${key}`,
        field: key,
        message: `Shape "${shapeKey}" has no field "${key}"`,
      });
    }
  }

  const result: Record<string, FieldValue> = {};
  for (const field of fields) {
    const rawValue = rawFields[field.key];
    let value: unknown = rawValue;

    if (value === undefined && options.applyDefaults && field.defaultValue !== undefined) {
      value = cloneValue(field.defaultValue);
    }

    if (value === undefined || value === null) {
      if (field.required) {
        issues.push({
          path: `fields.${field.key}`,
          field: field.key,
          message: `${field.label} is required`,
        });
      }
      continue;
    }

    const error = validateValue(field, value);
    if (error !== null) {
      issues.push({ path: `fields.${field.key}`, field: field.key, message: error });
      continue;
    }

    if (field.required && isMissingValue(value)) {
      issues.push({
        path: `fields.${field.key}`,
        field: field.key,
        message: `${field.label} is required`,
      });
      continue;
    }

    result[field.key] = cloneValue(value as FieldValue);
  }

  if (issues.length > 0) {
    throw new ShapeValidationError("Note fields are invalid", issues);
  }
  return result;
}

export function validateTitle(title: unknown): string {
  if (typeof title !== "string" || title.trim().length === 0) {
    throw new ShapeValidationError("Note title is invalid", [
      { path: "title", message: "Title must be a non-empty string" },
    ]);
  }
  return title;
}

export function validateBody(body: unknown): string {
  if (body === undefined) {
    return "";
  }
  if (typeof body !== "string") {
    throw new ShapeValidationError("Note body is invalid", [
      { path: "body", message: "Body must be a string" },
    ]);
  }
  return body;
}

export function validateFieldValue(field: FieldDefinition, value: unknown): string | null {
  return validateValue(field, value);
}
