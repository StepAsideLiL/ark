import type { Root } from "mdast";

import { afterEach, beforeAll, describe, expect, test } from "bun:test";

import { CodeSurface } from "../../src/code/index.ts";
import { parseMarkdown, stringifyMarkdown } from "../../src/convert/index.ts";
import { createContainer, setupDom } from "../helpers/dom.ts";

function testParser(source: string, format: "markdown" | "html"): Root {
  if (source.includes("INVALID")) {
    throw new Error("bad source");
  }
  if (format === "html") {
    return { type: "root", children: [] };
  }
  return parseMarkdown(source);
}

beforeAll(() => {
  setupDom();
});

const containers: HTMLElement[] = [];

function makeContainer(): HTMLElement {
  const container = createContainer();
  containers.push(container);
  return container;
}

afterEach(() => {
  for (const container of containers.splice(0)) {
    container.remove();
  }
});

describe("CodeSurface", () => {
  test("mounts, sets and gets source and selection", () => {
    const container = makeContainer();
    const surface = new CodeSurface({ sourceFormat: "markdown", debounceMs: 1000 });
    surface.mountSource(container, "# Hello\n\nWorld");
    expect(container.querySelector(".cm-editor")).not.toBeNull();
    expect(surface.getSource()).toBe("# Hello\n\nWorld");
    expect(surface.getSelection()).toEqual({ from: 0, to: 0 });

    surface.setSelection({ from: 2, to: 7 });
    expect(surface.getSelection()).toEqual({ from: 2, to: 7 });

    surface.setSelection({ from: 100, to: 200 });
    expect(surface.getSelection()).toEqual({ from: 14, to: 14 });

    surface.destroy();
    expect(container.childElementCount).toBe(0);
    surface.destroy();
  });

  test("emits change only for user edits, not programmatic replacement", async () => {
    const container = makeContainer();
    const surface = new CodeSurface({ sourceFormat: "markdown", debounceMs: 1000 });
    surface.mount(container, parseMarkdown("# Title"));
    let changes = 0;
    surface.onChange(() => {
      changes += 1;
    });

    surface.setSelection({ from: 0, to: 0 });
    surface.insertText("Before ");
    expect(changes).toBe(1);
    expect(surface.getSource()).toContain("Before # Title");

    const root = await surface.getDocument();
    expect(root.type).toBe("root");

    surface.setDocument(parseMarkdown("Replaced"));
    expect(changes).toBe(1);
    expect(surface.getSource()).toBe("Replaced\n");

    surface.setSource("Raw source");
    expect(changes).toBe(1);
    expect(surface.getSource()).toBe("Raw source");

    expect(surface.undo()).toBe(false);
    surface.destroy();
  });

  test("reconfigures the language compartment at runtime", () => {
    const container = makeContainer();
    const surface = new CodeSurface({ sourceFormat: "markdown", debounceMs: 1000 });
    surface.mountSource(container, "# Hello");
    expect(surface.getSourceFormat()).toBe("markdown");
    expect(surface.getCurrentLanguageName()).toBe("markdown");

    surface.setSourceFormat("html");
    expect(surface.getSourceFormat()).toBe("html");
    expect(surface.getCurrentLanguageName()).toBe("html");
    surface.destroy();
  });

  test("toggles line wrapping and theme compartments", () => {
    const container = makeContainer();
    const surface = new CodeSurface({ sourceFormat: "markdown", theme: "light", debounceMs: 1000 });
    surface.mountSource(container, "Text");
    expect(surface.getLineWrapping()).toBe(true);
    surface.setLineWrapping(false);
    expect(surface.getLineWrapping()).toBe(false);
    expect(surface.getTheme()).toBe("light");
    surface.setTheme("dark");
    expect(surface.getTheme()).toBe("dark");
    expect(container.querySelector<HTMLElement>(".ark-code-surface")?.dataset.theme).toBe("dark");
    surface.destroy();
  });

  test("invalid source emits an error and returns the last good mdast", async () => {
    const container = makeContainer();
    const errors: Error[] = [];
    const goodRoot = parseMarkdown("Good text");
    const surface = new CodeSurface({
      sourceFormat: "markdown",
      debounceMs: 1000,
      parseSource: testParser,
      onError: (error) => errors.push(error),
    });
    surface.mountSource(container, "Good text");
    const lastGood = await surface.getDocument();
    expect(stringifyMarkdown(lastGood)).toBe("Good text\n");

    surface.setSource("INVALID");
    const result = await surface.getDocument();
    expect(stringifyMarkdown(result)).toBe("Good text\n");
    expect(result).toBe(lastGood);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toBe("bad source");
    expect(goodRoot.type).toBe("root");
    surface.destroy();
  });
});
