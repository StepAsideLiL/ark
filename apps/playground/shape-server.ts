import type {
  CreateNoteInput,
  NoteFilter,
  NoteSort,
  QueryNotesInput,
  ShapeInput,
  ShapeStore,
  SortOrder,
  UpdateNoteInput,
} from "@ark/shape";

import {
  ShapeConflictError,
  ShapeDestructiveChangeError,
  ShapeError,
  ShapeNotFoundError,
  ShapeValidationError,
  openShapeStore,
} from "@ark/shape";

type ShapeStoreInstance = ShapeStore;

export interface ShapeApiHandlerOptions {
  migrationsFolder?: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function errorResponse(error: unknown): Response {
  if (error instanceof ShapeError) {
    let status = 500;
    if (error instanceof ShapeValidationError) {
      status = 400;
    } else if (error instanceof ShapeNotFoundError) {
      status = 404;
    } else if (
      error instanceof ShapeConflictError ||
      error instanceof ShapeDestructiveChangeError
    ) {
      status = 409;
    }
    return jsonResponse(
      {
        error: {
          code: error.code,
          message: error.message,
          issues: error.issues,
        },
      },
      status,
    );
  }
  return jsonResponse(
    {
      error: {
        code: "internal",
        message: error instanceof Error ? error.message : String(error),
      },
    },
    500,
  );
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ShapeValidationError("Request body must be valid JSON", [
      { path: "", message: "Request body must be valid JSON" },
    ]);
  }
}

function seedDemoStore(store: ShapeStoreInstance): void {
  const shapes = store.listShapes();
  if (!shapes.some((shape) => shape.key === "book")) {
    store.createShape({
      key: "book",
      label: "Book",
      fields: [
        { key: "isbn", label: "ISBN", kind: "text" },
        { key: "summary", label: "Summary", kind: "longText" },
        { key: "pages", label: "Pages", kind: "number" },
        { key: "read", label: "Read", kind: "boolean", defaultValue: false },
        { key: "finished_on", label: "Finished On", kind: "date" },
        {
          key: "status",
          label: "Status",
          kind: "select",
          options: [
            { key: "reading", label: "Reading" },
            { key: "finished", label: "Finished" },
          ],
        },
        {
          key: "genres",
          label: "Genres",
          kind: "multiSelect",
          options: [
            { key: "scifi", label: "Sci-Fi" },
            { key: "essay", label: "Essay" },
          ],
        },
      ],
    });
  }

  if (store.queryNotes({ limit: 0 }).total > 0) {
    return;
  }

  store.createNote({
    shapeKey: "book",
    title: "Dune",
    body: "A desert planet saga about spice, sandworms and political intrigue.",
    fields: {
      isbn: "9780441172719",
      summary: "Paul Atreides arrives on Arrakis.",
      pages: 412,
      read: true,
      finished_on: "2024-03-01",
      status: "finished",
      genres: ["scifi"],
    },
  });
  store.createNote({
    shapeKey: "book",
    title: "Dune Messiah",
    body: "Political intrigue continues on Arrakis.",
    fields: {
      isbn: "9780593098233",
      summary: "The sequel to Dune.",
      pages: 256,
      read: false,
      finished_on: "2024-01-15",
      status: "reading",
      genres: ["scifi", "essay"],
    },
  });
  store.createNote({
    shapeKey: "book",
    title: "Essays",
    body: "Collected notes about books and systems.",
    fields: {
      isbn: "9780156027328",
      pages: 120,
      read: false,
      status: "reading",
      genres: ["essay"],
    },
  });
  store.createNote({
    title: "Plain note",
    body: "A simple note using the built-in note Shape.",
  });
}

function parseSort(value: string | null): NoteSort {
  if (value === null || value.length === 0 || value === "updatedAt") {
    return "updatedAt";
  }
  if (value === "createdAt" || value === "title") {
    return value;
  }
  return { field: value };
}

function parseOrder(value: string | null): SortOrder {
  return value === "asc" ? "asc" : "desc";
}

function parseInteger(value: string | null, fallback: number): number {
  if (value === null || value.length === 0) {
    return fallback;
  }
  return Number(value);
}

function parseQuery(url: URL): QueryNotesInput {
  const filtersParam = url.searchParams.get("filters");
  let filters: NoteFilter[] | undefined;
  if (filtersParam) {
    try {
      const parsed = JSON.parse(filtersParam) as unknown;
      if (Array.isArray(parsed)) {
        filters = parsed as NoteFilter[];
      }
    } catch {
      throw new ShapeValidationError("Query is invalid", [
        { path: "filters", message: "filters must be valid JSON" },
      ]);
    }
  }

  const shape = url.searchParams.get("shape");
  const search = url.searchParams.get("search");
  const query: QueryNotesInput = {
    sort: parseSort(url.searchParams.get("sort")),
    order: parseOrder(url.searchParams.get("order")),
    limit: parseInteger(url.searchParams.get("limit"), 50),
    offset: parseInteger(url.searchParams.get("offset"), 0),
  };
  if (search !== null && search.length > 0) {
    query.search = search;
  }
  if (shape !== null && shape.length > 0) {
    query.shape = shape;
  }
  if (filters !== undefined) {
    query.filters = filters;
  }
  return query;
}

export function createShapeApiHandler(
  options: ShapeApiHandlerOptions = {},
): (request: Request) => Promise<Response> {
  const store = openShapeStore({ file: ":memory:", migrationsFolder: options.migrationsFolder });
  seedDemoStore(store);

  return async (request: Request): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/^\/api\/shape\/?/, "");
      const segments = path.split("/").filter(Boolean);
      const method = request.method.toUpperCase();

      if (segments[0] === "shapes") {
        if (segments.length === 1 && method === "GET") {
          return jsonResponse({ shapes: store.listShapes() });
        }
        if (segments.length === 1 && method === "POST") {
          const body = (await readJsonBody(request)) as ShapeInput;
          return jsonResponse({ shape: store.createShape(body) }, 201);
        }
        if (segments.length === 2 && method === "PUT") {
          const key = decodeURIComponent(segments[1] ?? "");
          const body = (await readJsonBody(request)) as ShapeInput;
          return jsonResponse({ shape: store.updateShape(key, body) });
        }
        if (segments.length === 2 && method === "DELETE") {
          const key = decodeURIComponent(segments[1] ?? "");
          store.deleteShape(key);
          return jsonResponse({ ok: true });
        }
      }

      if (segments[0] === "notes") {
        if (segments.length === 1 && method === "GET") {
          return jsonResponse(store.queryNotes(parseQuery(url)));
        }
        if (segments.length === 1 && method === "POST") {
          const body = (await readJsonBody(request)) as CreateNoteInput;
          return jsonResponse({ note: store.createNote(body) }, 201);
        }
        if (segments.length === 2 && method === "PATCH") {
          const id = decodeURIComponent(segments[1] ?? "");
          const body = (await readJsonBody(request)) as UpdateNoteInput;
          return jsonResponse({ note: store.updateNote(id, body) });
        }
        if (segments.length === 2 && method === "DELETE") {
          const id = decodeURIComponent(segments[1] ?? "");
          store.deleteNote(id);
          return jsonResponse({ ok: true });
        }
      }

      return jsonResponse(
        { error: { code: "not-found", message: "Shape API route not found" } },
        404,
      );
    } catch (error) {
      return errorResponse(error);
    }
  };
}
