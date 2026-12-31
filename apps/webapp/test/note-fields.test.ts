import type { Shape } from "@ark/core";

import { describe, expect, test } from "bun:test";

import {
  basename,
  booleanTriState,
  buildFieldsPayload,
  draftsFromNote,
  extractIssues,
  isFilesystemSafeName,
  joinPath,
  makeSnippet,
  triStateToBoolean,
} from "../src/lib/note-fields.ts";

const shape: Shape = {
  key: "book",
  label: "Book",
  builtIn: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  fields: [
    { key: "pages", label: "Pages", kind: "number", required: false },
    { key: "read", label: "Read", kind: "boolean", required: false },
    { key: "status", label: "Status", kind: "select", required: false, options: [] },
  ],
};

describe("note fields", () => {
  test("omits unset optional Fields from the payload", () => {
    expect(buildFieldsPayload(shape, { pages: 10 })).toEqual({ pages: 10 });
    expect(buildFieldsPayload(shape, { pages: undefined, read: false })).toEqual({ read: false });
    expect(buildFieldsPayload(shape, { read: undefined, status: "read" })).toEqual({
      status: "read",
    });
  });

  test("tri-state Boolean conversion distinguishes unset, false and true", () => {
    expect(booleanTriState(undefined)).toBe("unset");
    expect(booleanTriState(false)).toBe("no");
    expect(booleanTriState(true)).toBe("yes");
    expect(triStateToBoolean("unset")).toBeUndefined();
    expect(triStateToBoolean("no")).toBe(false);
    expect(triStateToBoolean("yes")).toBe(true);
  });

  test("drafts from a Note preserve missing values as undefined", () => {
    const note = {
      id: "n1",
      shapeKey: "book",
      title: "Dune",
      body: "",
      fields: { pages: 412 },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    expect(draftsFromNote(note, shape)).toEqual({
      pages: 412,
      read: undefined,
      status: undefined,
    });
  });

  test("extracts validation issues from oRPC-like errors", () => {
    expect(extractIssues({ data: { issues: [{ path: "title", message: "Required" }] } })).toEqual([
      { path: "title", message: "Required" },
    ]);
    expect(extractIssues(new Error("boom"))).toEqual([{ path: "", message: "boom" }]);
  });

  test("snippets and path/name helpers", () => {
    expect(makeSnippet("hello world", "world")).toBe("hello world");
    const longBody = `${"a".repeat(100)} needle ${"b".repeat(200)}`;
    const snippet = makeSnippet(longBody, "needle", 60);
    expect(snippet).toContain("needle");
    expect(snippet.startsWith("…")).toBe(true);
    expect(basename("C:\\Users\\me\\notes")).toBe("notes");
    expect(basename("/home/me/notes/")).toBe("notes");
    expect(joinPath("C:\\workspaces", "my-workspace")).toBe("C:\\workspaces\\my-workspace");
    expect(joinPath("/home/me/workspaces/", "alpha")).toBe("/home/me/workspaces/alpha");
    expect(isFilesystemSafeName("my-workspace")).toBe(true);
    expect(isFilesystemSafeName("../bad")).toBe(false);
    expect(isFilesystemSafeName("con")).toBe(false);
    expect(isFilesystemSafeName("")).toBe(false);
  });
});
