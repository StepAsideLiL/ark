import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  ShapeConflictError,
  ShapeDestructiveChangeError,
  ShapeNotFoundError,
  ShapeValidationError,
  openShapeStore,
  type ShapeInput,
  type ShapeStore,
} from "../src/index.ts";

const bookShape: ShapeInput = {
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
};

describe("shapes", () => {
  let store: ShapeStore;

  beforeEach(() => {
    store = openShapeStore({ file: ":memory:" });
  });

  afterEach(() => {
    store.close();
  });

  test("creates, lists and gets a custom shape", () => {
    const created = store.createShape(bookShape);
    expect(created.key).toBe("book");
    expect(created.builtIn).toBe(false);
    expect(created.fields.map((field) => field.key)).toEqual([
      "isbn",
      "pages",
      "read",
      "finished_on",
      "status",
      "genres",
    ]);

    const list = store.listShapes();
    expect(list.map((shape) => shape.key)).toEqual(["note", "book"]);
    expect(store.getShape("book").label).toBe("Book");
  });

  test("rejects missing shapes", () => {
    expect(() => store.getShape("missing")).toThrow(ShapeNotFoundError);
  });

  test("protects the built-in note shape", () => {
    expect(() => store.createShape({ key: "note", label: "Note", fields: [] })).toThrow(
      ShapeConflictError,
    );
    expect(() => store.updateShape("note", { key: "note", label: "Other", fields: [] })).toThrow(
      ShapeConflictError,
    );
    expect(() => store.deleteShape("note")).toThrow(ShapeConflictError);
  });

  test("rejects duplicate shapes", () => {
    store.createShape(bookShape);
    expect(() => store.createShape(bookShape)).toThrow(ShapeConflictError);
  });

  test("validates shape keys, fields, options and defaults", () => {
    expect(() => store.createShape({ key: "Bad Key", label: "Bad", fields: [] })).toThrow(
      ShapeValidationError,
    );
    expect(() =>
      store.createShape({
        key: "bad",
        label: "Bad",
        fields: [
          { key: "a", label: "A", kind: "text" },
          { key: "a", label: "Again", kind: "text" },
        ],
      }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.createShape({
        key: "bad",
        label: "Bad",
        fields: [{ key: "a", label: "A", kind: "select" }],
      }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.createShape({
        key: "bad",
        label: "Bad",
        fields: [
          {
            key: "a",
            label: "A",
            kind: "select",
            options: [
              { key: "x", label: "X" },
              { key: "x", label: "X2" },
            ],
          },
        ],
      }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.createShape({
        key: "bad",
        label: "Bad",
        fields: [{ key: "a", label: "A", kind: "date", defaultValue: "2024-02-30" }],
      }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.createShape({
        key: "bad",
        label: "Bad",
        fields: [
          {
            key: "a",
            label: "A",
            kind: "select",
            defaultValue: "missing",
            options: [{ key: "x", label: "X" }],
          },
        ],
      }),
    ).toThrow(ShapeValidationError);
  });

  test("updates additive changes without destructive confirmation", () => {
    store.createShape(bookShape);
    const updated = store.updateShape("book", {
      ...bookShape,
      label: "Books",
      fields: [...bookShape.fields, { key: "notes", label: "Notes", kind: "longText" }],
    });
    expect(updated.label).toBe("Books");
    expect(updated.fields.map((field) => field.key)).toContain("notes");
  });

  test("rejects immutable key changes", () => {
    store.createShape(bookShape);
    expect(() => store.updateShape("book", { ...bookShape, key: "novel" })).toThrow(
      ShapeValidationError,
    );
  });

  test("blocks destructive field changes while notes use them unless confirmed", () => {
    store.createShape(bookShape);
    const note = store.createNote({
      shapeKey: "book",
      title: "Dune",
      fields: { isbn: "123", pages: 412, status: "reading", genres: ["scifi"] },
    });

    expect(() =>
      store.updateShape("book", {
        ...bookShape,
        fields: bookShape.fields.filter((field) => field.key !== "pages"),
      }),
    ).toThrow(ShapeDestructiveChangeError);

    const updated = store.updateShape(
      "book",
      {
        ...bookShape,
        fields: bookShape.fields
          .filter((field) => field.key !== "pages")
          .map((field) =>
            field.key === "status"
              ? Object.assign({}, field, {
                  options: field.options?.filter((option) => option.key !== "reading"),
                })
              : field,
          ),
      },
      { destructive: true },
    );
    expect(updated.fields.map((field) => field.key)).not.toContain("pages");
    expect(store.getNote(note.id).fields).toEqual({
      isbn: "123",
      read: false,
      genres: ["scifi"],
    });
    expect("status" in store.getNote(note.id).fields).toBe(false);
  });

  test("blocks destructive option removal while notes use the option", () => {
    store.createShape(bookShape);
    store.createNote({
      shapeKey: "book",
      title: "Dune",
      fields: { isbn: "123", genres: ["scifi", "essay"] },
    });

    expect(() =>
      store.updateShape("book", {
        ...bookShape,
        fields: bookShape.fields.map((field) =>
          field.key === "genres"
            ? {
                ...field,
                options: field.options?.filter((option) => option.key !== "scifi"),
              }
            : field,
        ),
      }),
    ).toThrow(ShapeDestructiveChangeError);
  });

  test("deletes shapes only when they have no notes", () => {
    store.createShape(bookShape);
    const note = store.createNote({
      shapeKey: "book",
      title: "Dune",
      fields: { isbn: "123" },
    });
    expect(() => store.deleteShape("book")).toThrow(ShapeConflictError);
    store.deleteNote(note.id);
    store.deleteShape("book");
    expect(() => store.getShape("book")).toThrow(ShapeNotFoundError);
  });
});
