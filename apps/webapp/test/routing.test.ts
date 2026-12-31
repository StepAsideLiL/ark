import { describe, expect, test } from "bun:test";

import { parsePathname, titleForPathname, workspacePath } from "../src/lib/routing.ts";

describe("routing", () => {
  test("parses chooser, workspace and not-found routes", () => {
    expect(parsePathname("/")).toEqual({ kind: "chooser" });
    expect(parsePathname("")).toEqual({ kind: "chooser" });
    expect(parsePathname("/w/abc-123")).toEqual({ kind: "workspace", workspaceId: "abc-123" });
    expect(parsePathname("/w/abc-123/")).toEqual({ kind: "workspace", workspaceId: "abc-123" });
    expect(parsePathname("/w/a%20b")).toEqual({ kind: "workspace", workspaceId: "a b" });
    expect(parsePathname("/other")).toEqual({ kind: "not-found" });
    expect(parsePathname("/w/a/b")).toEqual({ kind: "not-found" });
  });

  test("builds encoded workspace paths and titles", () => {
    expect(workspacePath("a b")).toBe("/w/a%20b");
    expect(titleForPathname("/")).toBe("ARK");
    expect(titleForPathname("/w/abc")).toBe("Workspace · ARK");
    expect(titleForPathname("/missing")).toBe("Not found · ARK");
  });
});
