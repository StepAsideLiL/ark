import type {
  CreateNoteInput,
  Note,
  NoteFilter,
  NoteSort,
  QueryNotesResult,
  Shape,
  ShapeInput,
  SortOrder,
  UpdateNoteInput,
  ValidationIssue,
} from "@ark/shape";

export class ShapeApiError extends Error {
  readonly code: string;
  readonly issues?: ValidationIssue[];

  constructor(code: string, message: string, issues?: ValidationIssue[]) {
    super(message);
    this.name = "ShapeApiError";
    this.code = code;
    this.issues = issues;
  }
}

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
    issues?: ValidationIssue[];
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const errorBody = (body ?? {}) as ErrorBody;
    throw new ShapeApiError(
      errorBody.error?.code ?? "request-failed",
      errorBody.error?.message ?? `Request failed with status ${response.status}`,
      errorBody.error?.issues,
    );
  }
  return body as T;
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export async function fetchShapes(): Promise<Shape[]> {
  const body = await requestJson<{ shapes: Shape[] }>("/api/shape/shapes");
  return body.shapes;
}

export async function createShape(input: ShapeInput): Promise<Shape> {
  const body = await requestJson<{ shape: Shape }>("/api/shape/shapes", jsonInit("POST", input));
  return body.shape;
}

export async function deleteShape(key: string): Promise<void> {
  await requestJson<{ ok: boolean }>(`/api/shape/shapes/${encodeURIComponent(key)}`, {
    method: "DELETE",
  });
}

export interface QueryNotesParams {
  search?: string;
  shape?: string;
  filters?: NoteFilter[];
  sort?: NoteSort;
  order?: SortOrder;
  limit?: number;
  offset?: number;
}

export async function queryNotes(params: QueryNotesParams): Promise<QueryNotesResult> {
  const searchParams = new URLSearchParams();
  if (params.search) {
    searchParams.set("search", params.search);
  }
  if (params.shape) {
    searchParams.set("shape", params.shape);
  }
  if (params.filters && params.filters.length > 0) {
    searchParams.set("filters", JSON.stringify(params.filters));
  }
  if (params.sort !== undefined) {
    searchParams.set("sort", typeof params.sort === "string" ? params.sort : params.sort.field);
  }
  if (params.order !== undefined) {
    searchParams.set("order", params.order);
  }
  if (params.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    searchParams.set("offset", String(params.offset));
  }
  const query = searchParams.toString();
  return requestJson<QueryNotesResult>(`/api/shape/notes${query.length > 0 ? `?${query}` : ""}`);
}

export async function createNote(input: CreateNoteInput): Promise<Note> {
  const body = await requestJson<{ note: Note }>("/api/shape/notes", jsonInit("POST", input));
  return body.note;
}

export async function updateNote(id: string, patch: UpdateNoteInput): Promise<Note> {
  const body = await requestJson<{ note: Note }>(
    `/api/shape/notes/${encodeURIComponent(id)}`,
    jsonInit("PATCH", patch),
  );
  return body.note;
}

export async function deleteNote(id: string): Promise<void> {
  await requestJson<{ ok: boolean }>(`/api/shape/notes/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
