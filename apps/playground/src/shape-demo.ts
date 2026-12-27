import type {
  FieldDefinition,
  FieldKind,
  FieldValue,
  SelectOption,
  Shape,
  ShapeInput,
} from "@ark/shape";

export interface FieldDraft {
  key: string;
  label: string;
  kind: FieldKind;
  required: boolean;
  optionsText: string;
}

export interface ShapeDraft {
  key: string;
  label: string;
  fields: FieldDraft[];
}

export type DemoFieldValue = string | boolean | string[];

export const fieldKindOptions: ReadonlyArray<{ value: FieldKind; label: string }> = [
  { value: "text", label: "Text" },
  { value: "longText", label: "Long Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Boolean" },
  { value: "date", label: "Date" },
  { value: "select", label: "Select" },
  { value: "multiSelect", label: "Multi Select" },
];

export function emptyFieldDraft(kind: FieldKind = "text"): FieldDraft {
  return {
    key: "",
    label: "",
    kind,
    required: false,
    optionsText: "",
  };
}

export function emptyShapeDraft(): ShapeDraft {
  return {
    key: "",
    label: "",
    fields: [emptyFieldDraft()],
  };
}

export function parseOptionsText(text: string): SelectOption[] {
  return text
    .split(/[,\n]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map((entry) => {
      const separatorIndex = entry.search(/[=:]/);
      if (separatorIndex === -1) {
        return { key: entry, label: entry };
      }
      const key = entry.slice(0, separatorIndex).trim();
      const label = entry.slice(separatorIndex + 1).trim();
      return { key, label: label.length > 0 ? label : key };
    });
}

export function draftToShapeInput(draft: ShapeDraft): ShapeInput {
  return {
    key: draft.key.trim(),
    label: draft.label.trim(),
    fields: draft.fields.map((field) => {
      const input: ShapeInput["fields"][number] = {
        key: field.key.trim(),
        label: field.label.trim(),
        kind: field.kind,
        required: field.required,
      };
      if (field.kind === "select" || field.kind === "multiSelect") {
        input.options = parseOptionsText(field.optionsText);
      }
      return input;
    }),
  };
}

export function initialNoteValues(shape: Shape | undefined): Record<string, DemoFieldValue> {
  const values: Record<string, DemoFieldValue> = {};
  if (!shape) {
    return values;
  }
  for (const field of shape.fields) {
    values[field.key] = defaultValueForField(field);
  }
  return values;
}

function defaultValueForField(field: FieldDefinition): DemoFieldValue {
  if (field.kind === "boolean") {
    return typeof field.defaultValue === "boolean" ? field.defaultValue : false;
  }
  if (field.kind === "multiSelect") {
    return Array.isArray(field.defaultValue) ? [...field.defaultValue] : [];
  }
  if (field.defaultValue !== undefined && !Array.isArray(field.defaultValue)) {
    return String(field.defaultValue);
  }
  if (field.kind === "select") {
    return field.options?.[0]?.key ?? "";
  }
  return "";
}

export function coerceDraftFields(
  shape: Shape | undefined,
  draftValues: Record<string, DemoFieldValue>,
): Record<string, FieldValue> {
  const fields: Record<string, FieldValue> = {};
  if (!shape) {
    return fields;
  }
  for (const field of shape.fields) {
    const raw = draftValues[field.key];
    if (field.kind === "boolean") {
      fields[field.key] = raw === true;
      continue;
    }
    if (field.kind === "multiSelect") {
      if (Array.isArray(raw) && raw.length > 0) {
        fields[field.key] = raw;
      }
      continue;
    }
    const text = typeof raw === "string" ? raw : "";
    if (text.trim().length === 0) {
      continue;
    }
    if (field.kind === "number") {
      const number = Number(text);
      if (!Number.isFinite(number)) {
        throw new Error(`${field.label} must be a finite number`);
      }
      fields[field.key] = number;
      continue;
    }
    fields[field.key] = text;
  }
  return fields;
}
