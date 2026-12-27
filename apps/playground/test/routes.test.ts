import { describe, expect, test } from "bun:test";

import {
  canonicalPathname,
  isUiPage,
  NOT_FOUND_TITLE,
  pathForPage,
  playgroundRoutes,
  resolvePlaygroundPage,
  routeForPage,
  titleForPage,
  titleForPathname,
} from "../src/routes";

describe("playground routes", () => {
  test("maps the landing, terminal, editor and shape paths", () => {
    expect(resolvePlaygroundPage("/")).toBe("terminal");
    expect(resolvePlaygroundPage("/terminal")).toBe("terminal");
    expect(resolvePlaygroundPage("/terminal/")).toBe("terminal");
    expect(resolvePlaygroundPage("/editor")).toBe("editor");
    expect(resolvePlaygroundPage("/editor/")).toBe("editor");
    expect(resolvePlaygroundPage("/shape")).toBe("shape");
    expect(resolvePlaygroundPage("/shape/")).toBe("shape");
  });

  test("maps @ark/ui component pages", () => {
    expect(resolvePlaygroundPage("/ui/button")).toBe("ui/button");
    expect(resolvePlaygroundPage("/ui/segmented-control/")).toBe("ui/segmented-control");
    expect(resolvePlaygroundPage("/ui/select")).toBe("ui/select");
    expect(resolvePlaygroundPage("/ui/tabs")).toBe("ui/tabs");
    expect(resolvePlaygroundPage("/ui/toggle")).toBe("ui/toggle");
    expect(resolvePlaygroundPage("/ui/toolbar")).toBe("ui/toolbar");
  });

  test("returns null for unknown paths", () => {
    expect(resolvePlaygroundPage("/ternimal")).toBeNull();
    expect(resolvePlaygroundPage("/settings")).toBeNull();
    expect(resolvePlaygroundPage("/ui/unknown")).toBeNull();
  });

  test("builds canonical page paths", () => {
    expect(pathForPage("terminal")).toBe("/terminal");
    expect(pathForPage("editor")).toBe("/editor");
    expect(pathForPage("shape")).toBe("/shape");
    expect(pathForPage("ui/button")).toBe("/ui/button");
  });

  test("catalogues packages, labels and titles", () => {
    expect(playgroundRoutes.map((route) => route.id)).toEqual([
      "editor",
      "terminal",
      "shape",
      "ui/button",
      "ui/segmented-control",
      "ui/select",
      "ui/tabs",
      "ui/toggle",
      "ui/toolbar",
    ]);
    expect(routeForPage("editor").label).toBe("editor/");
    expect(routeForPage("shape").package).toBe("@ark/shape");
    expect(routeForPage("ui/toolbar").package).toBe("@ark/ui");
    expect(titleForPage("ui/button")).toBe("Button · @ark/ui · ARK Playground");
    expect(isUiPage("ui/tabs")).toBe(true);
    expect(isUiPage("editor")).toBe(false);
  });

  test("resolves titles and canonical paths for SSR", () => {
    expect(titleForPathname("/terminal")).toBe("Terminal · @ark/editor · ARK Playground");
    expect(titleForPathname("/")).toBe("Terminal · @ark/editor · ARK Playground");
    expect(titleForPathname("/ternimal")).toBe(NOT_FOUND_TITLE);
    expect(canonicalPathname("/")).toBe("/terminal");
    expect(canonicalPathname("/editor/")).toBe("/editor");
    expect(canonicalPathname("/ternimal")).toBe("/ternimal");
  });
});
