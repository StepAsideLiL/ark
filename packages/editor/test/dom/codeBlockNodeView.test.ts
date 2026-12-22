import type { EditorView as CmEditorView, KeyBinding } from "@codemirror/view";

import { language } from "@codemirror/language";
import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { history, undo } from "prosemirror-history";
import { Schema } from "prosemirror-model";
import { EditorState, TextSelection } from "prosemirror-state";
import { EditorView as PmEditorView } from "prosemirror-view";

import { CodeBlockNodeView, codeBlockNodeView } from "../../src/code/codeBlockNodeView.ts";
import { mdastToProseMirror, parseMarkdown } from "../../src/convert/index.ts";
import { resolveExtensions } from "../../src/core/extensionResolver.ts";
import { starterKit } from "../../src/extensions/index.ts";
import { createContainer, setupDom, waitFor } from "../helpers/dom.ts";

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

function createCodeView() {
  const resolved = resolveExtensions(starterKit());
  const schema = new Schema(resolved.schemaSpec);
  const root = parseMarkdown("Before\n\n```ts\nconst x = 1;\n```\n\nAfter");
  const doc = mdastToProseMirror(root, schema, resolved.converterTables);
  const container = makeContainer();
  let captured: CodeBlockNodeView | null = null;
  const state = EditorState.create({ schema, doc, plugins: [history()] });
  const view = new PmEditorView(container, {
    state,
    nodeViews: {
      code_block: (node, pmView, getPos) => {
        const nodeView = new CodeBlockNodeView(node, pmView, getPos);
        captured = nodeView;
        return nodeView;
      },
    },
  });
  return {
    container,
    view,
    schema,
    getNodeView: () => {
      if (!captured) {
        throw new Error("Node view was not created");
      }
      return captured;
    },
    getCmView: () =>
      (captured as unknown as { cmView: CmEditorView } | null)?.cmView as CmEditorView,
  };
}

describe("CodeBlockNodeView", () => {
  test("embeds CodeMirror, syncs edits and forwards undo to ProseMirror", async () => {
    const harness = createCodeView();
    const nodeView = harness.getNodeView();
    const cmView = harness.getCmView();
    expect(harness.container.querySelector(".ark-code-block .cm-editor")).not.toBeNull();
    expect(cmView.state.doc.toString()).toBe("const x = 1;");

    cmView.dispatch({
      changes: { from: cmView.state.doc.length, to: cmView.state.doc.length, insert: " // edited" },
    });
    const codeBlock = harness.view.state.doc.child(1);
    expect(codeBlock.textContent).toBe("const x = 1; // edited");

    expect(undo(harness.view.state, harness.view.dispatch, harness.view)).toBe(true);
    expect(harness.view.state.doc.child(1).textContent).toBe("const x = 1;");
    expect(cmView.state.doc.toString()).toBe("const x = 1;");

    expect(nodeView.stopEvent(new Event("keydown"))).toBe(false);
    harness.view.destroy();
    expect(harness.container.childElementCount).toBe(0);
  });

  test("updates language attribute through the selector and lazily loads language", async () => {
    const harness = createCodeView();
    const nodeView = harness.getNodeView();
    const cmView = harness.getCmView();
    const select = harness.container.querySelector<HTMLSelectElement>(".ark-code-language-select");
    expect(select).not.toBeNull();
    expect(select?.value).toBe("ts");

    const option = [...(select?.options ?? [])].find((item) => item.value === "Python");
    expect(option).toBeDefined();
    if (select && option) {
      select.value = option.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    expect(harness.view.state.doc.child(1).attrs.language).toBe("Python");
    await waitFor(() => (cmView.state.facet(language) ? true : null));
    expect(cmView.state.facet(language)?.name.toLowerCase()).toBe("python");

    expect(select?.value).toBe("Python");
    void nodeView;
    harness.view.destroy();
  });

  test("escapes the block with arrow keys and Enter twice", async () => {
    const harness = createCodeView();
    const nodeView = harness.getNodeView();
    const cmView = harness.getCmView();
    const codePos = harness.view.state.doc.child(0).nodeSize;
    const codeContentStart = codePos + 1;

    cmView.dispatch({ selection: { anchor: cmView.state.doc.length } });
    const keymap = (
      nodeView as unknown as {
        createCustomKeymap(): Array<KeyBinding & { run?: (view: CmEditorView) => boolean }>;
      }
    ).createCustomKeymap();
    const arrowDown = keymap.find((binding) => binding.key === "ArrowDown");
    expect(arrowDown?.run?.(cmView)).toBe(true);
    expect(harness.view.state.selection.$from.parent.type.name).not.toBe("code_block");

    // Move back inside, create an empty trailing line with Enter once, then exit with Enter again.
    harness.view.dispatch(
      harness.view.state.tr.setSelection(
        TextSelection.create(harness.view.state.doc, codeContentStart + 1),
      ),
    );
    cmView.dispatch({ selection: { anchor: cmView.state.doc.length } });
    const end = cmView.state.doc.length;
    cmView.dispatch({
      changes: { from: end, to: end, insert: "\n" },
      selection: { anchor: end + 1 },
    });
    const enter = keymap.find((binding) => binding.key === "Enter");
    expect(enter?.run?.(cmView)).toBe(true);
    expect(harness.view.state.selection.$from.parent.type.name).not.toBe("code_block");
    void codePos;
    void nodeView;
    harness.view.destroy();
  });

  test("syncs ProseMirror selection into the embedded editor", async () => {
    const harness = createCodeView();
    const nodeView = harness.getNodeView();
    const cmView = harness.getCmView();
    const codePos = harness.view.state.doc.child(0).nodeSize;
    const target = codePos + 1 + 2;
    harness.view.dispatch(
      harness.view.state.tr.setSelection(TextSelection.create(harness.view.state.doc, target)),
    );
    // jsdom does not always wire the focused DOM selection back into NodeView.setSelection,
    // so invoke the sync path used by updates directly as a best-effort DOM check.
    const sync = (
      nodeView as unknown as { syncSelectionFromPm(node: unknown): void }
    ).syncSelectionFromPm.bind(nodeView);
    sync(harness.view.state.doc.child(1));
    expect(cmView.state.selection.main.head).toBe(2);

    nodeView.setSelection(5, 5, document);
    expect(cmView.state.selection.main.head).toBe(5);
    harness.view.destroy();
  });

  test("exports a NodeView constructor compatible with ProseMirror", () => {
    expect(typeof codeBlockNodeView).toBe("function");
  });
});
