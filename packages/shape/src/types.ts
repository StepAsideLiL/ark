export type FieldKind =
  | "text"
  | "longText"
  | "number"
  | "boolean"
  | "date"
  | "select"
  | "multiSelect";

export interface SelectOption {
  key: string;
  label: string;
}

export type FieldValue = string | number | boolean | string[];

export interface FieldDefinition {
  key: string;
  label: string;
  kind: FieldKind;
  required: boolean;
  defaultValue?: FieldValue;
  options?: SelectOption[];
}

export interface ShapeInput {
  key: string;
  label: string;
  fields: FieldDefinitionInput[];
}

export interface FieldDefinitionInput {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  defaultValue?: FieldValue;
  options?: SelectOption[];
}

export interface Shape {
  key: string;
  label: string;
  fields: FieldDefinition[];
  builtIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  shapeKey: string;
  title: string;
  body: string;
  fields: Record<string, FieldValue>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNoteInput {
  shapeKey?: string;
  title: string;
  body?: string;
  fields?: Record<string, FieldValue>;
}

export interface UpdateNoteInput {
  title?: string;
  body?: string;
  fields?: Record<string, FieldValue>;
}

export type FilterOperator = "eq" | "contains" | "lt" | "lte" | "gt" | "gte";

export interface NoteFilter {
  field: string;
  op: FilterOperator;
  value: string | number | boolean;
}

export type NoteSort = "createdAt" | "updatedAt" | "title" | { field: string };

export type SortOrder = "asc" | "desc";

export interface QueryNotesInput {
  search?: string;
  shape?: string;
  filters?: NoteFilter[];
  sort?: NoteSort;
  order?: SortOrder;
  limit?: number;
  offset?: number;
}

export interface QueryNotesResult {
  items: Note[];
  total: number;
  limit: number;
  offset: number;
}

export interface UpdateShapeOptions {
  destructive?: boolean;
}

export interface OpenShapeStoreOptions {
  file: string;
  /** Override the Drizzle migrations directory (useful for bundled servers). */
  migrationsFolder?: string;
}

export interface ValidationIssue {
  path: string;
  field?: string;
  message: string;
}
