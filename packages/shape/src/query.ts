import type {
  FieldDefinition,
  FieldKind,
  FilterOperator,
  NoteFilter,
  NoteSort,
  QueryNotesInput,
  SortOrder,
} from "./types.ts";

import { sql, type SQL } from "drizzle-orm";

import { ShapeValidationError } from "./errors.ts";
import { isValidDate, isValidKey } from "./validation.ts";

export interface NormalizedQuery {
  search: string | null;
  shape?: string;
  shapeFields?: FieldDefinition[];
  filters: NoteFilter[];
  sort: NoteSort;
  order: SortOrder;
  limit: number;
  offset: number;
}

const DEFAULT_LIMIT = 50;

function jsonPath(field: string): string {
  return `$."${field}"`;
}

function fieldByKey(
  fields: FieldDefinition[] | undefined,
  key: string,
): FieldDefinition | undefined {
  return fields?.find((field) => field.key === key);
}

function isComparisonOp(op: FilterOperator): op is "lt" | "lte" | "gt" | "gte" {
  return op === "lt" || op === "lte" || op === "gt" || op === "gte";
}

function comparisonSymbol(op: "lt" | "lte" | "gt" | "gte"): string {
  switch (op) {
    case "lt": {
      return "<";
    }
    case "lte": {
      return "<=";
    }
    case "gt": {
      return ">";
    }
    case "gte": {
      return ">=";
    }
  }
}

function validateFilter(
  filter: NoteFilter,
  index: number,
  shapeFields: FieldDefinition[] | undefined,
): void {
  const path = `filters.${index}`;
  if (typeof filter !== "object" || filter === null) {
    throw new ShapeValidationError("Query filter is invalid", [
      { path, message: "Filter must be an object" },
    ]);
  }
  if (!isValidKey(filter.field)) {
    throw new ShapeValidationError("Query filter is invalid", [
      { path: `${path}.field`, field: filter.field, message: "Field key must be a lowercase slug" },
    ]);
  }
  if (!["eq", "contains", "lt", "lte", "gt", "gte"].includes(filter.op)) {
    throw new ShapeValidationError("Query filter is invalid", [
      { path: `${path}.op`, field: filter.field, message: "Unsupported filter operator" },
    ]);
  }

  const definition = fieldByKey(shapeFields, filter.field);
  if (shapeFields !== undefined && definition === undefined) {
    throw new ShapeValidationError("Query filter is invalid", [
      {
        path: `${path}.field`,
        field: filter.field,
        message: `Shape has no field "${filter.field}"`,
      },
    ]);
  }

  const kind = definition?.kind;
  const value = filter.value;
  const invalid = (message: string): never => {
    throw new ShapeValidationError("Query filter is invalid", [
      { path: `${path}.value`, field: filter.field, message },
    ]);
  };

  if (filter.op === "contains") {
    if (typeof value !== "string") {
      invalid("contains requires a string value");
    }
    if (kind === "number" || kind === "boolean" || kind === "date" || kind === "select") {
      invalid(`contains is not supported for ${kind} fields`);
    }
    if (
      (kind === "multiSelect" || kind === undefined) &&
      definition !== undefined &&
      !definition.options?.some((option) => option.key === value)
    ) {
      invalid(`Unknown option key "${value}"`);
    }
    if (kind === "text" || kind === "longText") {
      return;
    }
    return;
  }

  if (isComparisonOp(filter.op)) {
    if (kind === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        invalid("Comparison requires a finite number");
      }
      return;
    }
    if (kind === "date") {
      if (typeof value !== "string" || !isValidDate(value)) {
        invalid("Comparison requires a calendar date (YYYY-MM-DD)");
      }
      return;
    }
    if (kind === "text" || kind === "longText" || kind === "select") {
      if (typeof value !== "string") {
        invalid(`Comparison on ${kind} field requires a string`);
      }
      return;
    }
    if (kind === "boolean" || kind === "multiSelect") {
      invalid(`Comparison is not supported for ${kind} fields`);
    }
    if (typeof value !== "number" && typeof value !== "string") {
      invalid("Comparison requires a number or string");
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
      invalid("Comparison requires a finite number");
    }
    if (typeof value === "string" && !isValidDate(value) && !isValidKey(value)) {
      invalid("Comparison value is invalid");
    }
    return;
  }

  if (kind === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      invalid("Number fields require a finite number");
    }
    return;
  }
  if (kind === "boolean") {
    if (typeof value !== "boolean") {
      invalid("Boolean fields require a boolean");
    }
    return;
  }
  if (kind === "date") {
    if (typeof value !== "string" || !isValidDate(value)) {
      invalid("Date fields require a calendar date (YYYY-MM-DD)");
    }
    return;
  }
  if (kind === "select" || kind === "multiSelect") {
    if (typeof value !== "string") {
      invalid("Select fields require an option key");
    }
    if (!definition?.options?.some((option) => option.key === value)) {
      invalid(`Unknown option key "${String(value)}"`);
    }
    return;
  }
  if (kind === "text" || kind === "longText") {
    if (typeof value !== "string") {
      invalid("Text fields require a string");
    }
    return;
  }
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    invalid("Filter value must be a string, number or boolean");
  }
}

export function normalizeQuery(
  input: QueryNotesInput,
  resolveShapeFields: (shapeKey: string) => FieldDefinition[],
): NormalizedQuery {
  if (typeof input !== "object" || input === null) {
    throw new ShapeValidationError("Query is invalid", [
      { path: "", message: "Query must be an object" },
    ]);
  }
  if (input.search !== undefined && typeof input.search !== "string") {
    throw new ShapeValidationError("Query is invalid", [
      { path: "search", message: "Search must be a string" },
    ]);
  }

  let shapeFields: FieldDefinition[] | undefined;
  if (input.shape !== undefined) {
    if (typeof input.shape !== "string" || input.shape.length === 0) {
      throw new ShapeValidationError("Query is invalid", [
        { path: "shape", message: "Shape key must be a non-empty string" },
      ]);
    }
    shapeFields = resolveShapeFields(input.shape);
  }

  const filters = input.filters ?? [];
  if (!Array.isArray(filters)) {
    throw new ShapeValidationError("Query is invalid", [
      { path: "filters", message: "Filters must be an array" },
    ]);
  }
  for (const [index, filter] of filters.entries()) {
    validateFilter(filter, index, shapeFields);
  }

  const sort = input.sort ?? "updatedAt";
  if (typeof sort === "string") {
    if (sort !== "createdAt" && sort !== "updatedAt" && sort !== "title") {
      throw new ShapeValidationError("Query is invalid", [
        { path: "sort", message: `Unsupported sort "${sort}"` },
      ]);
    }
  } else if (typeof sort === "object" && sort !== null && "field" in sort) {
    if (!isValidKey(sort.field)) {
      throw new ShapeValidationError("Query is invalid", [
        { path: "sort.field", field: sort.field, message: "Field key must be a lowercase slug" },
      ]);
    }
    if (shapeFields !== undefined && fieldByKey(shapeFields, sort.field) === undefined) {
      throw new ShapeValidationError("Query is invalid", [
        {
          path: "sort.field",
          field: sort.field,
          message: `Shape has no field "${sort.field}"`,
        },
      ]);
    }
  } else {
    throw new ShapeValidationError("Query is invalid", [
      { path: "sort", message: "Sort must be a system sort key or a field reference" },
    ]);
  }

  const order = input.order ?? "desc";
  if (order !== "asc" && order !== "desc") {
    throw new ShapeValidationError("Query is invalid", [
      { path: "order", message: "Order must be asc or desc" },
    ]);
  }

  const limit = input.limit ?? DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || limit < 0) {
    throw new ShapeValidationError("Query is invalid", [
      { path: "limit", message: "Limit must be a non-negative integer" },
    ]);
  }
  const offset = input.offset ?? 0;
  if (!Number.isInteger(offset) || offset < 0) {
    throw new ShapeValidationError("Query is invalid", [
      { path: "offset", message: "Offset must be a non-negative integer" },
    ]);
  }

  const search = input.search === undefined ? null : input.search;

  return {
    search,
    shape: input.shape,
    shapeFields,
    filters,
    sort,
    order,
    limit,
    offset,
  };
}

function escapeLike(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export function buildFilterCondition(
  filter: NoteFilter,
  shapeFields: FieldDefinition[] | undefined,
): SQL {
  const expression = sql`json_extract(n.fields, ${jsonPath(filter.field)})`;
  const definition = fieldByKey(shapeFields, filter.field);
  const kind = definition?.kind;

  if (filter.op === "contains") {
    const value = String(filter.value);
    if (kind === "multiSelect") {
      return sql`EXISTS (SELECT 1 FROM json_each(${expression}) AS item WHERE item.value = ${value})`;
    }
    if (kind === "text" || kind === "longText") {
      return sql`LOWER(CAST(${expression} AS TEXT)) LIKE LOWER(${`%${escapeLike(value)}%`}) ESCAPE '\\'`;
    }
    return sql`((json_type(${expression}) = 'array' AND EXISTS (SELECT 1 FROM json_each(${expression}) AS item WHERE item.value = ${value})) OR (COALESCE(json_type(${expression}), '') <> 'array' AND LOWER(CAST(${expression} AS TEXT)) LIKE LOWER(${`%${escapeLike(value)}%`}) ESCAPE '\\'))`;
  }

  if (filter.op === "eq") {
    if (typeof filter.value === "boolean") {
      return sql`${expression} = ${filter.value ? 1 : 0}`;
    }
    return sql`${expression} = ${filter.value}`;
  }

  const symbol = comparisonSymbol(filter.op);
  if (typeof filter.value === "number" || kind === "number") {
    return sql`CAST(${expression} AS REAL) ${sql.raw(symbol)} ${Number(filter.value)}`;
  }
  return sql`${expression} ${sql.raw(symbol)} ${String(filter.value)}`;
}

function sortValueExpression(field: string, kind: FieldKind | undefined): SQL {
  const expression = sql`json_extract(n.fields, ${jsonPath(field)})`;
  if (kind === "number") {
    return sql`CAST(${expression} AS REAL)`;
  }
  if (kind === "boolean") {
    return sql`CAST(${expression} AS INTEGER)`;
  }
  return sql`CAST(${expression} AS TEXT)`;
}

export function buildOrderBy(query: NormalizedQuery): SQL {
  const direction = sql.raw(query.order === "asc" ? "ASC" : "DESC");
  if (query.search !== null) {
    return sql`bm25(notes_fts) ASC, n.id ASC`;
  }
  if (query.sort === "createdAt") {
    return sql`n.created_at ${direction}, n.id ASC`;
  }
  if (query.sort === "updatedAt") {
    return sql`n.updated_at ${direction}, n.id ASC`;
  }
  if (query.sort === "title") {
    return sql`n.title COLLATE NOCASE ${direction}, n.id ASC`;
  }
  const fieldKey = query.sort.field;
  const definition = fieldByKey(query.shapeFields, fieldKey);
  const expression = sortValueExpression(fieldKey, definition?.kind);
  return sql`CASE WHEN json_extract(n.fields, ${jsonPath(fieldKey)}) IS NULL THEN 1 ELSE 0 END ASC, ${expression} ${direction}, n.id ASC`;
}
