import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  ShapeNotFoundError,
  ShapeValidationError,
  openShapeStore,
  type ShapeStore,
} from "../src/index.ts";

describe("queryNotes", () => {
  let store: ShapeStore;

  beforeEach(() => {
    store = openShapeStore({ file: ":memory:" });
    store.createShape({
      key: "book",
      label: "Book",
      fields: [
        { key: "isbn", label: "ISBN", kind: "text" },
        { key: "summary", label: "Summary", kind: "longText" },
        { key: "pages", label: "Pages", kind: "number" },
        { key: "read", label: "Read", kind: "boolean" },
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

    store.createNote({
      shapeKey: "book",
      title: "Dune",
      body: "A desert planet saga about spice and sandworms",
      fields: {
        isbn: "111",
        summary: "Arrakis politics",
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
      body: "Political intrigue continues",
      fields: {
        isbn: "222",
        summary: "Sequel",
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
      body: "Collected notes",
      fields: {
        isbn: "333",
        pages: 120,
        read: false,
        status: "reading",
        genres: ["essay"],
      },
    });
    store.createNote({ title: "Plain note", body: "No custom fields" });
  });

  afterEach(() => {
    store.close();
  });

  test("searches title, body and textual fields with quoted phrases and prefix", () => {
    expect(store.queryNotes({ search: "desert" }).items.map((n) => n.title)).toEqual(["Dune"]);
    expect(store.queryNotes({ search: "arrakis" }).items.map((n) => n.title)).toEqual(["Dune"]);
    expect(
      store
        .queryNotes({ search: "sci-fi" })
        .items.map((n) => n.title)
        .toSorted(),
    ).toEqual(["Dune", "Dune Messiah"]);
    expect(
      store
        .queryNotes({ search: "essay" })
        .items.map((n) => n.title)
        .toSorted(),
    ).toEqual(["Dune Messiah", "Essays"]);
    expect(store.queryNotes({ search: '"political intrigue"' }).items.map((n) => n.title)).toEqual([
      "Dune Messiah",
    ]);
    expect(store.queryNotes({ search: "saga spirit" }).items).toEqual([]);
    expect(
      store
        .queryNotes({ search: "du" })
        .items.map((n) => n.title)
        .toSorted(),
    ).toEqual(["Dune", "Dune Messiah"]);
  });

  test("filters by shape and custom fields", () => {
    expect(store.queryNotes({ shape: "note" }).items.map((n) => n.title)).toEqual(["Plain note"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          filters: [{ field: "isbn", op: "eq", value: "111" }],
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          filters: [{ field: "summary", op: "contains", value: "SEQUEL" }],
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune Messiah"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          filters: [{ field: "pages", op: "gte", value: 256 }],
          sort: "title",
          order: "asc",
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune", "Dune Messiah"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          filters: [{ field: "finished_on", op: "lt", value: "2024-02-01" }],
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune Messiah"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          filters: [{ field: "read", op: "eq", value: true }],
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          filters: [{ field: "status", op: "eq", value: "reading" }],
          sort: "title",
          order: "asc",
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune Messiah", "Essays"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          filters: [{ field: "genres", op: "contains", value: "essay" }],
          sort: "title",
          order: "asc",
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune Messiah", "Essays"]);
  });

  test("combines search and filters with AND", () => {
    const result = store.queryNotes({
      search: "dune",
      shape: "book",
      filters: [{ field: "read", op: "eq", value: false }],
    });
    expect(result.items.map((n) => n.title)).toEqual(["Dune Messiah"]);
  });

  test("sorts by system fields and kind-aware custom fields with nulls last", () => {
    expect(
      store.queryNotes({ shape: "book", sort: "title", order: "asc" }).items.map((n) => n.title),
    ).toEqual(["Dune", "Dune Messiah", "Essays"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          sort: { field: "pages" },
          order: "asc",
        })
        .items.map((n) => n.title),
    ).toEqual(["Essays", "Dune Messiah", "Dune"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          sort: { field: "pages" },
          order: "desc",
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune", "Dune Messiah", "Essays"]);
    expect(
      store
        .queryNotes({
          shape: "book",
          sort: { field: "finished_on" },
          order: "asc",
        })
        .items.map((n) => n.title),
    ).toEqual(["Dune Messiah", "Dune", "Essays"]);
  });

  test("paginates with total count metadata", () => {
    const result = store.queryNotes({ sort: "title", order: "asc", limit: 2, offset: 1 });
    expect(result.total).toBe(4);
    expect(result.limit).toBe(2);
    expect(result.offset).toBe(1);
    expect(result.items.map((n) => n.title)).toEqual(["Dune Messiah", "Essays"]);
  });

  test("keeps FTS in sync on update and delete", () => {
    const dune = store.queryNotes({ search: "desert" }).items[0];
    if (dune === undefined) {
      throw new Error("expected Dune");
    }
    store.updateNote(dune.id, { body: "Now about forests" });
    expect(store.queryNotes({ search: "desert" }).items).toEqual([]);
    expect(store.queryNotes({ search: "forests" }).items.map((n) => n.title)).toEqual(["Dune"]);
    store.deleteNote(dune.id);
    expect(store.queryNotes({ search: "forests" }).items).toEqual([]);
  });

  test("validates query inputs", () => {
    expect(() => store.queryNotes({ shape: "missing" })).toThrow(ShapeNotFoundError);
    expect(() =>
      store.queryNotes({ shape: "book", filters: [{ field: "missing", op: "eq", value: "x" }] }),
    ).toThrow(ShapeValidationError);
    expect(() =>
      store.queryNotes({
        shape: "book",
        filters: [{ field: "pages", op: "contains", value: "4" }],
      }),
    ).toThrow(ShapeValidationError);
    expect(() => store.queryNotes({ limit: -1 })).toThrow(ShapeValidationError);
    expect(() => store.queryNotes({ sort: "bogus" as never })).toThrow(ShapeValidationError);
  });
});
