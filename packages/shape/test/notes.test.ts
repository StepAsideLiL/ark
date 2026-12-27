import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  ShapeNotFoundError,
  ShapeValidationError,
  openShapeStore,
  type ShapeStore,
} from "../src/index.ts";

describe("notes", () => {
  let store: ShapeStore;

  beforeEach(() => {
    store = openShapeStore({ file: ":memory:" });
  });

  afterEach(() => {
    store.close();
  });

  test("creates and reads a built-in note", () => {
    const created = store.createNote({ title: "Welcome" });
    expect(created.id).toEqual(expect.any(String));
    expect(created.shapeKey).toBe("note");
    expect(created.body).toBe("");
    expect(created.fields).toEqual({});
    expect(store.getNote(created.id)).toEqual(created);
  });

  test("validates notes by shape", () => {
    store.createShape({
      key: "book",
      label: "Book",
      fields: [
        { key: "isbn", label: "ISBN", kind: "text", required: true },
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

    expect(() => store.createNote({ shapeKey: "book", title: "Dune" })).toThrow(
      ShapeValidationError,
    );

    const valid = store.createNote({
      shapeKey: "book",
      title: "Dune",
      body: "# Dune",
      fields: {
        isbn: "123",
        pages: 412,
        finished_on: "2024-02-29",
        status: "reading",
        genres: ["scifi"],
      },
    });
    expect(valid.fields.read).toBe(false);
    expect(valid.fields.genres).toEqual(["scifi"]);

    expect(() =>
      store.createNote({
        shapeKey: "book",
        title: "Bad",
        fields: { isbn: "123", unknown: "x" },
      }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.createNote({
        shapeKey: "book",
        title: "Bad",
        fields: { isbn: "123", finished_on: "2024-02-30" },
      }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.createNote({
        shapeKey: "book",
        title: "Bad",
        fields: { isbn: "123", status: "unknown" },
      }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.createNote({
        shapeKey: "book",
        title: "Bad",
        fields: { isbn: "123", genres: ["scifi", "scifi"] },
      }),
    ).toThrow(ShapeValidationError);
  });

  test("validates title and body", () => {
    expect(() => store.createNote({ title: "   " })).toThrow(ShapeValidationError);
    expect(() => store.createNote({ title: "ok", body: 42 as unknown as string })).toThrow(
      ShapeValidationError,
    );
    expect(() => store.createNote({ shapeKey: "missing", title: "ok" })).toThrow(
      ShapeNotFoundError,
    );
  });

  test("updates patches and replaces fields as a whole", () => {
    store.createShape({
      key: "book",
      label: "Book",
      fields: [
        { key: "isbn", label: "ISBN", kind: "text", required: true },
        { key: "pages", label: "Pages", kind: "number" },
      ],
    });
    const note = store.createNote({
      shapeKey: "book",
      title: "Dune",
      body: "Original",
      fields: { isbn: "123", pages: 412 },
    });

    const titleOnly = store.updateNote(note.id, { title: "Dune Messiah" });
    expect(titleOnly.title).toBe("Dune Messiah");
    expect(titleOnly.fields).toEqual(note.fields);

    const replaced = store.updateNote(note.id, {
      title: "Dune",
      body: "Updated",
      fields: { isbn: "123" },
    });
    expect(replaced.body).toBe("Updated");
    expect(replaced.fields).toEqual({ isbn: "123" });
    expect(replaced.updatedAt >= note.updatedAt).toBe(true);
  });

  test("deletes notes and rejects missing ones", () => {
    const note = store.createNote({ title: "Delete me" });
    store.deleteNote(note.id);
    expect(() => store.getNote(note.id)).toThrow(ShapeNotFoundError);
    expect(() => store.deleteNote(note.id)).toThrow(ShapeNotFoundError);
    expect(() => store.updateNote(note.id, { title: "x" })).toThrow(ShapeNotFoundError);
  });
});
