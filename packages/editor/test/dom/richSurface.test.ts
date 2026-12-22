import { afterEach, beforeAll, describe, expect, test } from "bun:test";

import { parseMarkdown, stringifyMarkdown } from "../../src/convert/index.ts";
import { resolveExtensions } from "../../src/core/extensionResolver.ts";
import { starterKit } from "../../src/extensions/index.ts";
import { RichSurface } from "../../src/rich/RichSurface.ts";
import { createContainer, setupDom } from "../helpers/dom.ts";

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

function createSurface(options: { onError?: (error: unknown) => void } = {}) {
  const resolved = resolveExtensions(starterKit());
  let loadCount = 0;
  let resolveLoader: (() => void) | null = null;
  const loader = () => {
    loadCount += 1;
    return new Promise<never>(() => {
      resolveLoader = () => {};
    });
  };
  void resolveLoader;
  const surface = new RichSurface(resolved, {
    ariaLabel: "Test rich editor",
    loadCodeBlockNodeView: loader,
    onError: options.onError,
  });
  return { surface, loadCount: () => loadCount };
}

describe("RichSurface", () => {
  test("mounts with accessibility attributes and destroys cleanly", () => {
    const container = makeContainer();
    const { surface } = createSurface();
    surface.mount(container, parseMarkdown("Hello"));

    const editable = container.querySelector<HTMLElement>(".ProseMirror");
    expect(editable).not.toBeNull();
    expect(editable?.getAttribute("role")).toBe("textbox");
    expect(editable?.getAttribute("aria-multiline")).toBe("true");
    expect(editable?.getAttribute("aria-label")).toBe("Test rich editor");

    let changes = 0;
    surface.onChange(() => {
      changes += 1;
    });
    surface.destroy();
    surface.destroy();
    expect(container.childElementCount).toBe(0);
    expect(changes).toBe(0);
  });

  test("emits change once per user edit, never for setDocument, and returns mdast", async () => {
    const container = makeContainer();
    const { surface } = createSurface();
    surface.mount(container, parseMarkdown("Hello"));

    let changes = 0;
    surface.onChange(() => {
      changes += 1;
    });

    surface.setSelection({ from: 6, to: 6 });
    surface.insertText(" world");
    expect(changes).toBe(1);
    let root = await surface.getDocument();
    expect(stringifyMarkdown(root)).toBe("Hello world\n");

    surface.setSelection({ from: 1, to: 6 });
    expect(surface.toggleMark("strong")).toBe(true);
    expect(changes).toBe(2);
    root = await surface.getDocument();
    expect(stringifyMarkdown(root)).toBe("**Hello** world\n");

    surface.setDocument(parseMarkdown("Reset"));
    expect(changes).toBe(2);
    root = await surface.getDocument();
    expect(stringifyMarkdown(root)).toBe("Reset\n");
    expect(surface.undo()).toBe(false);
  });

  test("supports block, list, horizontal rule, undo and redo commands", async () => {
    const container = makeContainer();
    const { surface } = createSurface();
    surface.mount(container, parseMarkdown("Toolbar text"));

    surface.setSelection({ from: 1, to: 1 });
    expect(surface.setBlockType("heading", { level: 2 })).toBe(true);
    let root = await surface.getDocument();
    expect(root.children[0]?.type).toBe("heading");
    if (root.children[0]?.type === "heading") {
      expect(root.children[0].depth).toBe(2);
    }

    expect(surface.setBlockType("paragraph")).toBe(true);
    expect(surface.wrapInList("bullet_list")).toBe(true);
    root = await surface.getDocument();
    expect(root.children[0]?.type).toBe("list");

    expect(surface.undo()).toBe(true);
    root = await surface.getDocument();
    expect(root.children[0]?.type).toBe("paragraph");
    expect(surface.redo()).toBe(true);
    root = await surface.getDocument();
    expect(root.children[0]?.type).toBe("list");

    surface.setDocument(parseMarkdown("Rule test"));
    const beforeRule = stringifyMarkdown(await surface.getDocument());
    expect(surface.insertHorizontalRule()).toBe(true);
    const withRule = stringifyMarkdown(await surface.getDocument());
    expect(withRule).toContain("---");
    expect(surface.undo()).toBe(true);
    expect(stringifyMarkdown(await surface.getDocument())).toBe(beforeRule);
  });

  test("input rules create headings, lists and code blocks", async () => {
    const container = makeContainer();
    const { surface, loadCount } = createSurface();
    surface.mount(container, parseMarkdown(""));
    surface.setSelection({ from: 1, to: 1 });
    surface.insertText("# ");
    let root = await surface.getDocument();
    expect(root.children[0]?.type).toBe("heading");
    if (root.children[0]?.type === "heading") {
      expect(root.children[0].depth).toBe(1);
    }

    surface.setDocument(parseMarkdown(""));
    surface.setSelection({ from: 1, to: 1 });
    surface.insertText("- ");
    root = await surface.getDocument();
    expect(root.children[0]?.type).toBe("list");

    expect(loadCount()).toBe(0);
    surface.setDocument(parseMarkdown(""));
    surface.setSelection({ from: 1, to: 1 });
    surface.insertText("```");
    root = await surface.getDocument();
    expect(root.children[0]?.type).toBe("code");
    expect(loadCount()).toBe(1);
  });

  test("does not load the code block view until a code block exists", async () => {
    const container = makeContainer();
    const { surface, loadCount } = createSurface();
    surface.mount(container, parseMarkdown("Plain text"));
    expect(loadCount()).toBe(0);
    surface.setSelection({ from: 1, to: 1 });
    expect(surface.setBlockType("code_block")).toBe(true);
    expect(loadCount()).toBe(1);
  });

  test("provides state snapshots for toolbars", async () => {
    const container = makeContainer();
    const { surface } = createSurface();
    surface.mount(container, parseMarkdown("Hello **bold**"));
    const snapshots: string[][] = [];
    surface.onStateChange((snapshot) => {
      snapshots.push([...snapshot.activeMarks]);
    });
    surface.setSelection({ from: 9, to: 9 });
    let snapshot = surface.getStateSnapshot();
    expect(snapshot.activeBlock?.name).toBe("paragraph");
    expect(snapshot.activeMarks).toContain("strong");

    surface.setSelection({ from: 1, to: 1 });
    snapshot = surface.getStateSnapshot();
    expect(snapshot.activeMarks).toEqual([]);
    expect(snapshots.length).toBeGreaterThan(0);
  });
});
