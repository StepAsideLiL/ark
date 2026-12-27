import { describe, expect, test } from "bun:test";

import {
  pageForTreeNode,
  pageTreeItems,
  pageTreePackageValues,
  pageTreePackages,
} from "../src/page-tree";

describe("page tree", () => {
  test("groups pages under their monorepo packages", () => {
    expect(pageTreePackages).toEqual(["@ark/editor", "@ark/shape", "@ark/ui"]);
    expect(pageTreePackageValues).toEqual([
      "package:@ark/editor",
      "package:@ark/shape",
      "package:@ark/ui",
    ]);
    expect(pageTreeItems.map((item) => item.label)).toEqual([
      "@ark/editor",
      "@ark/shape",
      "@ark/ui",
    ]);
    expect(pageTreeItems[0]?.children?.map((item) => item.label)).toEqual(["editor/", "terminal"]);
    expect(pageTreeItems[1]?.children?.map((item) => item.label)).toEqual(["shape"]);
    expect(pageTreeItems[2]?.children?.map((item) => item.label)).toEqual([
      "button",
      "segmented-control",
      "select",
      "tabs",
      "toggle",
      "toolbar",
    ]);
  });

  test("links each leaf to its route", () => {
    expect(pageTreeItems[0]?.children?.[0]?.href).toBe("/editor");
    expect(pageTreeItems[0]?.children?.[1]?.href).toBe("/terminal");
    expect(pageTreeItems[1]?.children?.[0]?.href).toBe("/shape");
    expect(pageTreeItems[2]?.children?.at(-1)?.href).toBe("/ui/toolbar");
  });

  test("resolves page values and ignores package branches", () => {
    expect(pageForTreeNode("ui/toolbar")).toBe("ui/toolbar");
    expect(pageForTreeNode("shape")).toBe("shape");
    expect(pageForTreeNode("editor")).toBe("editor");
    expect(pageForTreeNode("package:@ark/ui")).toBeNull();
    expect(pageForTreeNode("package:@ark/shape")).toBeNull();
    expect(pageForTreeNode("missing")).toBeNull();
  });
});
