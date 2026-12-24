import type {
  EditorErrorEvent,
  EditorModeChangeEvent,
  EditorSourceFormatChangeEvent,
} from "../../src/core/Editor.ts";
import type { DocumentValue } from "../../src/core/types.ts";
import type { RichSurface } from "../../src/rich/RichSurface.ts";
import type { Root } from "mdast";

import { afterEach, beforeAll, describe, expect, test } from "bun:test";

import { parse, parseMarkdown } from "../../src/convert/index.ts";
import { createEditor, type Editor } from "../../src/core/Editor.ts";
import { starterKit } from "../../src/extensions/index.ts";
import { loadMarkdownFixtures } from "../helpers/conversion.ts";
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

function cleanupEditor(editor: Editor, container: HTMLElement): void {
  editor.destroy();
  container.remove();
}

afterEach(() => {
  for (const container of containers.splice(0)) {
    container.remove();
  }
});

interface SurfaceHarness {
  getSelection(): { from: number; to: number };
  setSelection(selection: { from: number; to: number }): void;
  getBlockSelection?(): { blockIndex: number; offsetInBlock: number };
  getSource?(): string;
  getSourceFormat?(): string;
  getCurrentLanguageName?(): string | null;
}

function activeSurface(editor: Editor): SurfaceHarness {
  const surface = (editor as unknown as { surface: SurfaceHarness | null }).surface;
  if (!surface) {
    throw new Error("No active surface");
  }
  return surface;
}

function testParser(value: DocumentValue): Root {
  if (value.format === "markdown" && value.value.includes("BROKEN")) {
    throw new Error("invalid markdown source");
  }
  return parse(value);
}

async function verifyModeSwitches(
  editor: Editor,
  startMode: "rich" | "code",
  expected: string,
): Promise<void> {
  const step = async (index: number): Promise<void> => {
    if (index >= 10) {
      return;
    }
    const target = index % 2 === 0 ? (startMode === "rich" ? "code" : "rich") : startMode;
    await editor.setMode(target);
    expect(editor.getValue("markdown")).toBe(expected);
    await step(index + 1);
  };
  await step(0);
}

describe("fixture mode switching", () => {
  const fixtures = loadMarkdownFixtures();

  for (const fixture of fixtures) {
    test(`preserves value across 10 switches from rich: ${fixture.name}`, async () => {
      const container = makeContainer();
      const editor = createEditor({
        element: container,
        extensions: starterKit(),
        initial: { format: "markdown", value: fixture.source },
        mode: "rich",
      });
      await editor.ready;
      const first = editor.getValue("markdown");
      await verifyModeSwitches(editor, "rich", first);
      cleanupEditor(editor, container);
    });

    test(`preserves value across 10 switches from code: ${fixture.name}`, async () => {
      const container = makeContainer();
      const editor = createEditor({
        element: container,
        extensions: starterKit(),
        initial: { format: "markdown", value: fixture.source },
        mode: "code",
      });
      await editor.ready;
      await editor.setMode("rich");
      const first = editor.getValue("markdown");
      await editor.setMode("code");
      await verifyModeSwitches(editor, "code", first);
      cleanupEditor(editor, container);
    });
  }
});

describe("Editor", () => {
  test("switches modes without emitting change for unchanged markdown", async () => {
    const container = makeContainer();
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: "# Hello\n\nWorld" },
      mode: "rich",
    });
    await editor.ready;
    const modeChanges: EditorModeChangeEvent[] = [];
    let changes = 0;
    editor.on("modeChange", (event) => modeChanges.push(event));
    editor.on("change", () => {
      changes += 1;
    });

    expect(editor.mode).toBe("rich");
    await editor.setMode("code");
    expect(editor.mode).toBe("code");
    expect(container.querySelectorAll(".ark-editor").length).toBe(1);
    expect(container.querySelectorAll(".cm-editor").length).toBe(1);
    expect(container.querySelectorAll(".ProseMirror").length).toBe(0);
    expect(editor.getValue("markdown")).toBe("# Hello\n\nWorld\n");

    await editor.setMode("rich");
    expect(editor.mode).toBe("rich");
    expect(container.querySelectorAll(".ark-editor").length).toBe(1);
    expect(container.querySelectorAll(".ProseMirror").length).toBe(1);
    expect(container.querySelectorAll(".cm-editor").length).toBe(0);
    expect(changes).toBe(0);
    expect(modeChanges.map((event) => event.mode)).toEqual(["code", "rich"]);

    editor.destroy();
    editor.destroy();
    expect(container.childElementCount).toBe(0);
    container.remove();
  });

  test("keeps code mode and user text when switching with invalid source", async () => {
    const container = makeContainer();
    const errors: EditorErrorEvent[] = [];
    const modes: EditorModeChangeEvent[] = [];
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: "# Good" },
      mode: "code",
      parseDocument: testParser,
      parseDebounceMs: 100000,
    });
    await editor.ready;
    editor.on("error", (event) => errors.push(event));
    editor.on("modeChange", (event) => modes.push(event));

    editor.setValue({ format: "markdown", value: "# BROKEN source" });
    expect(editor.getValue("markdown")).toBe("# BROKEN source");

    await editor.setMode("rich");
    expect(editor.mode).toBe("code");
    expect(editor.getValue("markdown")).toBe("# BROKEN source");
    expect(errors.some((event) => event.context === "parse")).toBe(true);
    expect(modes).toHaveLength(0);
    expect(container.querySelectorAll(".cm-editor").length).toBe(1);

    cleanupEditor(editor, container);
  });

  test("rapid setMode calls leave exactly one surface mounted", async () => {
    const container = makeContainer();
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: "Race test" },
      mode: "rich",
    });
    await editor.ready;

    const promises = [
      editor.setMode("code"),
      editor.setMode("rich"),
      editor.setMode("code"),
      editor.setMode("rich"),
      editor.setMode("code"),
    ];
    await Promise.all(promises);

    expect(editor.mode).toBe("code");
    expect(container.querySelectorAll(".ark-editor").length).toBe(1);
    expect(container.querySelectorAll(".cm-editor").length).toBe(1);
    expect(container.querySelectorAll(".ProseMirror").length).toBe(0);

    await editor.setMode("rich");
    expect(container.querySelectorAll(".ark-editor").length).toBe(1);
    expect(container.querySelectorAll(".ProseMirror").length).toBe(1);
    expect(container.querySelectorAll(".cm-editor").length).toBe(0);

    cleanupEditor(editor, container);
  });

  test("maps selections across rich and code modes", async () => {
    const container = makeContainer();
    const source = "aa\n\nbbbb";
    const parsed = parseMarkdown(source);
    const secondStart = parsed.children[1]?.position?.start.offset ?? 4;
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: source },
      mode: "rich",
    });
    await editor.ready;

    const rich = activeSurface(editor) as unknown as RichSurface;
    // Paragraph "aa" occupies [0,4); second paragraph starts at 4, content at 5.
    rich.setSelection({ from: 7, to: 7 });
    expect(rich.getBlockSelection()).toEqual({ blockIndex: 1, offsetInBlock: 2 });

    await editor.setMode("code");
    const code = activeSurface(editor);
    expect(code.getSelection()).toEqual({ from: secondStart + 2, to: secondStart + 2 });

    code.setSelection({ from: secondStart + 3, to: secondStart + 3 });
    await editor.setMode("rich");
    const richAgain = activeSurface(editor) as unknown as RichSurface;
    expect(richAgain.getBlockSelection()).toEqual({ blockIndex: 1, offsetInBlock: 3 });
    expect(richAgain.getSelection()).toEqual({ from: 8, to: 8 });

    richAgain.setSelection({ from: 1, to: 1 });
    await editor.setMode("code");
    const codeAgain = activeSurface(editor);
    expect(codeAgain.getSelection()).toEqual({ from: 0, to: 0 });

    cleanupEditor(editor, container);
  });

  test("converts code text and language when changing source format", async () => {
    const container = makeContainer();
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: "# Title\n\nBody" },
      mode: "code",
    });
    await editor.ready;
    const formatEvents: EditorSourceFormatChangeEvent[] = [];
    let changes = 0;
    editor.on("sourceFormatChange", (event) => formatEvents.push(event));
    editor.on("change", () => {
      changes += 1;
    });

    await editor.setSourceFormat("html");
    expect(editor.sourceFormat).toBe("html");
    expect(editor.getValue("html")).toContain("<h1>Title</h1>");
    expect(editor.getValue("markdown")).toBe("# Title\n\nBody\n");
    const code = activeSurface(editor);
    expect(code.getSourceFormat?.()).toBe("html");
    expect(code.getCurrentLanguageName?.()).toBe("html");
    const source = code.getSource?.();
    expect(source).toBe(editor.getValue("html"));
    expect(changes).toBe(0);
    expect(formatEvents.map((event) => event.sourceFormat)).toEqual(["html"]);

    await editor.setSourceFormat("markdown");
    expect(editor.sourceFormat).toBe("markdown");
    expect(editor.getValue("markdown")).toBe("# Title\n\nBody\n");
    expect(code.getCurrentLanguageName?.()).toBe("markdown");

    cleanupEditor(editor, container);
  });

  test("calls the shared history hook around surface swaps and switches themes", async () => {
    const container = makeContainer();
    const order: string[] = [];
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: "Hook test" },
      mode: "rich",
      theme: "light",
      history: {
        onBeforeSurfaceDestroyed: (mode) => order.push(`before:${mode}`),
        onSurfaceMounted: (mode) => order.push(`after:${mode}`),
      },
    });
    await editor.ready;
    editor.setTheme("dark");
    expect(container.querySelector<HTMLElement>(".ark-editor")?.dataset.theme).toBe("dark");

    await editor.setMode("code");
    expect(container.querySelector<HTMLElement>(".ark-editor")?.dataset.theme).toBe("dark");
    editor.setTheme("light");
    expect(container.querySelector<HTMLElement>(".ark-editor")?.dataset.theme).toBe("light");
    await editor.setMode("rich");
    expect(order).toEqual(["before:rich", "after:code", "before:code", "after:rich"]);

    cleanupEditor(editor, container);
  });

  test("initial code mode becomes ready and preserves raw source until edited", async () => {
    const container = makeContainer();
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: "unparsed *raw* source" },
      mode: "code",
    });
    await editor.ready;
    expect(editor.mode).toBe("code");
    expect(editor.getValue("markdown")).toBe("unparsed *raw* source");
    expect(container.querySelectorAll(".cm-editor").length).toBe(1);

    await editor.setMode("rich");
    expect(editor.getValue("markdown")).toBe("unparsed *raw* source\n");
    cleanupEditor(editor, container);
  });

  test("reads and sets the active selection through the host API", async () => {
    const container = makeContainer();
    const editor = createEditor({
      element: container,
      extensions: starterKit(),
      initial: { format: "markdown", value: "echo hello" },
      mode: "code",
    });
    await editor.ready;

    expect(editor.getSelection()).toEqual({ from: 0, to: 0 });
    expect(editor.setSelection({ from: 5, to: 10 })).toBe(true);
    expect(editor.getSelection()).toEqual({ from: 5, to: 10 });

    expect(editor.setSelection({ from: 99, to: 120 })).toBe(true);
    expect(editor.getSelection()).toEqual({ from: 10, to: 10 });

    editor.setValue({ format: "markdown", value: "ls" });
    expect(editor.getSelection()).toEqual({ from: 0, to: 0 });
    editor.setSelection({ from: 2, to: 2 });
    expect(editor.getSelection()).toEqual({ from: 2, to: 2 });

    cleanupEditor(editor, container);
  });
});
