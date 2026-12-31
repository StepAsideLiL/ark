import { describe, expect, test } from "bun:test";

import {
  DEFAULT_LAYOUT,
  DEFAULT_WORKSPACE_UI,
  readLayout,
  readLastWorkspaceId,
  readTheme,
  readWorkspaceUi,
  reconcileTabs,
  tabId,
} from "../src/lib/persistence.ts";

describe("persistence", () => {
  test("defaults are returned when browser storage is unavailable", () => {
    expect(readLayout()).toEqual(DEFAULT_LAYOUT);
    expect(readLastWorkspaceId()).toBeNull();
    expect(readTheme()).toBeNull();
    expect(readWorkspaceUi("workspace-1")).toEqual({ ...DEFAULT_WORKSPACE_UI, tabs: [] });
  });

  test("tab ids distinguish Notes and Shapes", () => {
    expect(tabId({ kind: "note", id: "a" })).toBe("note:a");
    expect(tabId({ kind: "shape", key: "book" })).toBe("shape:book");
  });

  test("reconciles stale tabs and active selection", () => {
    const result = reconcileTabs(
      {
        activeView: "search",
        activeTabId: "note:missing",
        tabs: [
          { kind: "note", id: "missing" },
          { kind: "shape", key: "book" },
          { kind: "note", id: "kept" },
        ],
      },
      new Set(["kept"]),
      new Set(["book"]),
    );
    expect(result.activeView).toBe("search");
    expect(result.tabs).toEqual([
      { kind: "shape", key: "book" },
      { kind: "note", id: "kept" },
    ]);
    expect(result.activeTabId).toBe("shape:book");

    const empty = reconcileTabs(
      { activeView: "notes", activeTabId: "note:x", tabs: [{ kind: "note", id: "x" }] },
      new Set(),
      new Set(),
    );
    expect(empty.tabs).toEqual([]);
    expect(empty.activeTabId).toBeNull();
  });
});
