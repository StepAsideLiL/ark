import type { FieldKind, FieldValue, Note, SelectOption, Shape, ShapeInput } from "@ark/core";

import { draftsFromNote, type FieldDrafts } from "./note-fields.ts";

export type SaveState = "saved" | "unsaved" | "saving" | "error";

export interface NoteDraft {
  title: string;
  body: string;
  fields: FieldDrafts;
  dirty: boolean;
  saveState: SaveState;
}

export interface ShapeFieldDraft {
  key: string;
  label: string;
  kind: FieldKind;
  required: boolean;
  defaultValue?: FieldValue;
  options: SelectOption[];
}

export interface ShapeDraft {
  label: string;
  fields: ShapeFieldDraft[];
  dirty: boolean;
  saveState: SaveState;
}

export const FIELD_KIND_OPTIONS: Array<{ value: FieldKind; label: string }> = [
  { value: "text", label: "Text" },
  { value: "longText", label: "Long Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Boolean" },
  { value: "date", label: "Date" },
  { value: "select", label: "Select" },
  { value: "multiSelect", label: "Multi Select" },
];

export function noteDraftFromNote(note: Note, shape: Shape | undefined): NoteDraft {
  return {
    title: note.title,
    body: note.body,
    fields: draftsFromNote(note, shape),
    dirty: false,
    saveState: "saved",
  };
}

export function shapeDraftFromShape(shape: Shape): ShapeDraft {
  return {
    label: shape.label,
    fields: shape.fields.map((field) => {
      const draft: ShapeFieldDraft = {
        key: field.key,
        label: field.label,
        kind: field.kind,
        required: field.required,
        options: field.options
          ? field.options.map((option) => ({ key: option.key, label: option.label }))
          : [],
      };
      if (field.defaultValue !== undefined) {
        draft.defaultValue = field.defaultValue;
      }
      return draft;
    }),
    dirty: false,
    saveState: "saved",
  };
}

export function shapeInputFromDraft(key: string, draft: ShapeDraft): ShapeInput {
  return {
    key,
    label: draft.label,
    fields: draft.fields.map((field) => {
      const input: ShapeInput["fields"][number] = {
        key: field.key,
        label: field.label,
        kind: field.kind,
        required: field.required,
      };
      if (field.defaultValue !== undefined) {
        input.defaultValue = field.defaultValue;
      }
      if (field.kind === "select" || field.kind === "multiSelect") {
        input.options = field.options;
      }
      return input;
    }),
  };
}
