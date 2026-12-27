import { describe, expect, test } from "bun:test";

import { createShapeApiHandler } from "../shape-server";

describe("shape demo API", () => {
  test("serves seeded shapes and notes", async () => {
    const handle = createShapeApiHandler();
    const shapesResponse = await handle(new Request("http://localhost/api/shape/shapes"));
    expect(shapesResponse.status).toBe(200);
    const shapesBody = (await shapesResponse.json()) as {
      shapes: Array<{ key: string; fields: unknown[] }>;
    };
    expect(shapesBody.shapes.map((shape) => shape.key)).toEqual(["note", "book"]);
    expect(shapesBody.shapes[1]?.fields.length).toBeGreaterThan(0);

    const notesResponse = await handle(
      new Request("http://localhost/api/shape/notes?search=dune&shape=book"),
    );
    const notesBody = (await notesResponse.json()) as { total: number; items: unknown[] };
    expect(notesResponse.status).toBe(200);
    expect(notesBody.total).toBe(2);
    expect(notesBody.items).toHaveLength(2);
  });

  test("creates shapes and notes through the API", async () => {
    const handle = createShapeApiHandler();
    const createShapeResponse = await handle(
      new Request("http://localhost/api/shape/shapes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "task",
          label: "Task",
          fields: [{ key: "done", label: "Done", kind: "boolean", required: false }],
        }),
      }),
    );
    expect(createShapeResponse.status).toBe(201);

    const createNoteResponse = await handle(
      new Request("http://localhost/api/shape/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shapeKey: "task",
          title: "Ship playground",
          fields: { done: true },
        }),
      }),
    );
    expect(createNoteResponse.status).toBe(201);
    const noteBody = (await createNoteResponse.json()) as { note: { id: string } };

    const deleteResponse = await handle(
      new Request(`http://localhost/api/shape/notes/${noteBody.note.id}`, {
        method: "DELETE",
      }),
    );
    expect(deleteResponse.status).toBe(200);
  });

  test("returns structured validation errors", async () => {
    const handle = createShapeApiHandler();
    const response = await handle(
      new Request("http://localhost/api/shape/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shapeKey: "book", title: "" }),
      }),
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      error: { code: string; issues: unknown[] };
    };
    expect(body.error.code).toBe("invalid-input");
    expect(body.error.issues.length).toBeGreaterThan(0);
  });
});
