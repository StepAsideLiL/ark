import type { Extension } from "@codemirror/state";
import type { ViewUpdate } from "@codemirror/view";
import type { Node as PmNode } from "prosemirror-model";
import type { EditorView as PmEditorView } from "prosemirror-view";
import type {
  Decoration,
  DecorationSource,
  NodeView,
  NodeViewConstructor,
  ViewMutationRecord,
} from "prosemirror-view";

import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap } from "@codemirror/commands";
import {
  defaultHighlightStyle,
  indentOnInput,
  syntaxHighlighting,
  LanguageDescription,
  language,
} from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { highlightSelectionMatches } from "@codemirror/search";
import { Compartment, Prec } from "@codemirror/state";
import { drawSelection, EditorView, keymap } from "@codemirror/view";
import { undo, redo } from "prosemirror-history";
import { TextSelection } from "prosemirror-state";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

interface TextChange {
  from: number;
  to: number;
  insert: string;
}

function computeMinimalChange(oldText: string, newText: string): TextChange {
  let start = 0;
  const minLength = Math.min(oldText.length, newText.length);
  while (start < minLength && oldText.charCodeAt(start) === newText.charCodeAt(start)) {
    start += 1;
  }
  let oldEnd = oldText.length;
  let newEnd = newText.length;
  while (
    oldEnd > start &&
    newEnd > start &&
    oldText.charCodeAt(oldEnd - 1) === newText.charCodeAt(newEnd - 1)
  ) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  return {
    from: start,
    to: oldEnd,
    insert: newText.slice(start, newEnd),
  };
}

/**
 * ProseMirror NodeView that embeds a CodeMirror editor inside a `code_block`
 * node.
 */
export class CodeBlockNodeView implements NodeView {
  readonly dom: HTMLElement;

  private node: PmNode;
  private readonly pmView: PmEditorView;
  private readonly getPos: () => number | undefined;
  private readonly cmView: EditorView;
  private readonly languageCompartment = new Compartment();
  private readonly languageSelect: HTMLSelectElement;
  private syncingFromPm = false;
  private syncingFromCm = false;
  private destroyed = false;
  private languageToken = 0;
  private currentLanguage: string | null;
  private readonly onLanguageSelect = (): void => {
    this.handleLanguageSelect();
  };

  constructor(node: PmNode, view: PmEditorView, getPos: () => number | undefined) {
    this.node = node;
    this.pmView = view;
    this.getPos = getPos;
    this.currentLanguage = typeof node.attrs.language === "string" ? node.attrs.language : null;

    this.dom = document.createElement("div");
    this.dom.className = "ark-code-block";

    const header = document.createElement("div");
    header.className = "ark-code-block-header";
    this.languageSelect = document.createElement("select");
    this.languageSelect.className = "ark-code-language-select";
    this.languageSelect.setAttribute("aria-label", "Code language");
    this.populateLanguageOptions();
    header.append(this.languageSelect);

    const body = document.createElement("div");
    body.className = "ark-code-block-body";

    this.dom.append(header, body);

    this.cmView = new EditorView({
      parent: body,
      doc: node.textContent,
      extensions: [
        drawSelection(),
        EditorView.lineWrapping,
        highlightSelectionMatches(),
        indentOnInput(),
        closeBrackets(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        Prec.highest(keymap.of(this.createCustomKeymap())),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap]),
        this.languageCompartment.of([]),
        EditorView.updateListener.of((update) => {
          this.handleCmUpdate(update);
        }),
        EditorView.contentAttributes.of({ "aria-label": "Code block editor" }),
      ],
    });

    this.languageSelect.addEventListener("change", this.onLanguageSelect);

    void this.configureLanguage(this.currentLanguage);
  }

  private populateLanguageOptions(): void {
    const plain = document.createElement("option");
    plain.value = "";
    plain.textContent = "Plain text";
    this.languageSelect.append(plain);

    for (const description of languages) {
      const option = document.createElement("option");
      option.value = description.name;
      option.textContent = description.name;
      this.languageSelect.append(option);
    }

    if (
      this.currentLanguage &&
      ![...this.languageSelect.options].some((option) => option.value === this.currentLanguage)
    ) {
      const custom = document.createElement("option");
      custom.value = this.currentLanguage;
      custom.textContent = this.currentLanguage;
      this.languageSelect.append(custom);
    }
    this.languageSelect.value = this.currentLanguage ?? "";
  }

  private handleLanguageSelect(): void {
    const value = this.languageSelect.value;
    const languageValue = value.length > 0 ? value : null;
    const pos = this.getPos();
    if (typeof pos !== "number" || this.destroyed) {
      return;
    }
    this.pmView.dispatch(
      this.pmView.state.tr.setNodeMarkup(pos, undefined, {
        ...this.node.attrs,
        language: languageValue,
      }),
    );
  }

  private async configureLanguage(languageName: string | null): Promise<void> {
    const token = ++this.languageToken;
    if (!languageName) {
      this.cmView.dispatch({
        effects: this.languageCompartment.reconfigure([]),
      });
      return;
    }
    const description = LanguageDescription.matchLanguageName(languages, languageName, true);
    if (!description) {
      this.cmView.dispatch({
        effects: this.languageCompartment.reconfigure([]),
      });
      return;
    }
    try {
      const support = await description.load();
      if (this.destroyed || token !== this.languageToken) {
        return;
      }
      this.cmView.dispatch({
        effects: this.languageCompartment.reconfigure(support),
      });
    } catch {
      if (!this.destroyed && token === this.languageToken) {
        this.cmView.dispatch({
          effects: this.languageCompartment.reconfigure([]),
        });
      }
    }
  }

  private createCustomKeymap() {
    const runUndo = (): boolean => {
      const handled = undo(this.pmView.state, this.pmView.dispatch, this.pmView);
      return handled;
    };
    const runRedo = (): boolean => {
      const handled = redo(this.pmView.state, this.pmView.dispatch, this.pmView);
      return handled;
    };
    return [
      { key: "Mod-z", run: runUndo },
      { key: "Shift-Mod-z", run: runRedo },
      { key: "Mod-y", run: runRedo },
      { key: "ArrowUp", run: () => this.maybeEscape("line", -1) },
      { key: "ArrowLeft", run: () => this.maybeEscape("char", -1) },
      { key: "ArrowDown", run: () => this.maybeEscape("line", 1) },
      { key: "ArrowRight", run: () => this.maybeEscape("char", 1) },
      {
        key: "Enter",
        run: () => {
          const { state } = this.cmView;
          const main = state.selection.main;
          if (!main.empty) {
            return false;
          }
          const line = state.doc.lineAt(main.head);
          if (line.number === state.doc.lines && line.text.length === 0) {
            return this.exitBlock(1);
          }
          return false;
        },
      },
    ];
  }

  private maybeEscape(unit: "line" | "char", direction: -1 | 1): boolean {
    const { state } = this.cmView;
    let main = state.selection.main;
    if (!main.empty) {
      return false;
    }
    if (unit === "line") {
      const line = state.doc.lineAt(main.head);
      main = { ...main, from: line.from, to: line.to } as typeof main;
    }
    if (direction < 0 ? main.from > 0 : main.to < state.doc.length) {
      return false;
    }
    return this.exitBlock(direction);
  }

  private exitBlock(direction: -1 | 1): boolean {
    const pos = this.getPos();
    if (typeof pos !== "number") {
      return false;
    }
    const pmState = this.pmView.state;
    const tr = pmState.tr;
    if (direction > 0) {
      const after = pos + this.node.nodeSize;
      if (after < pmState.doc.content.size) {
        tr.setSelection(TextSelection.near(pmState.doc.resolve(after), 1)).scrollIntoView();
      } else {
        const paragraphType = pmState.schema.nodes.paragraph;
        if (paragraphType) {
          tr.insert(after, paragraphType.create());
          tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView();
        } else {
          tr.setSelection(
            TextSelection.near(pmState.doc.resolve(pmState.doc.content.size), 1),
          ).scrollIntoView();
        }
      }
    } else if (pos > 0) {
      tr.setSelection(TextSelection.near(pmState.doc.resolve(pos), -1)).scrollIntoView();
    } else {
      const paragraphType = pmState.schema.nodes.paragraph;
      if (paragraphType) {
        tr.insert(0, paragraphType.create());
        tr.setSelection(TextSelection.create(tr.doc, 1)).scrollIntoView();
      }
    }
    this.pmView.dispatch(tr);
    this.pmView.focus();
    return true;
  }

  private handleCmUpdate(update: ViewUpdate): void {
    if (this.destroyed || this.syncingFromPm) {
      return;
    }
    const pos = this.getPos();
    if (typeof pos !== "number") {
      return;
    }

    if (!update.docChanged && !update.selectionSet) {
      return;
    }

    if (update.docChanged) {
      const offset = pos + 1;
      const schema = this.pmView.state.schema;
      const tr = this.pmView.state.tr;
      let runningOffset = offset;
      update.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
        const text = inserted.toString();
        const from = runningOffset + fromA;
        const to = runningOffset + toA;
        if (text.length > 0) {
          tr.replaceWith(from, to, schema.text(text));
        } else {
          tr.delete(from, to);
        }
        runningOffset += toB - fromB - (toA - fromA);
      });

      const main = update.state.selection.main;
      const from = clamp(offset + main.from, 0, tr.doc.content.size);
      const to = clamp(offset + main.to, 0, tr.doc.content.size);
      tr.setSelection(TextSelection.create(tr.doc, from, to));

      this.syncingFromCm = true;
      try {
        this.pmView.dispatch(tr);
      } finally {
        this.syncingFromCm = false;
      }
      return;
    }

    if (update.selectionSet && this.cmView.hasFocus) {
      const main = update.state.selection.main;
      const start = pos + 1;
      const max = this.pmView.state.doc.content.size;
      const from = clamp(start + main.from, 0, max);
      const to = clamp(start + main.to, 0, max);
      const current = this.pmView.state.selection;
      if (current.from === from && current.to === to) {
        return;
      }
      const tr = this.pmView.state.tr.setSelection(
        TextSelection.create(this.pmView.state.doc, from, to),
      );
      this.syncingFromCm = true;
      try {
        this.pmView.dispatch(tr);
      } finally {
        this.syncingFromCm = false;
      }
    }
  }

  update(
    node: PmNode,
    _decorations: readonly Decoration[],
    _innerDecorations: DecorationSource,
  ): boolean {
    if (node.type !== this.node.type) {
      return false;
    }
    const nextLanguage = typeof node.attrs.language === "string" ? node.attrs.language : null;
    const languageChanged = nextLanguage !== this.currentLanguage;
    this.node = node;
    this.currentLanguage = nextLanguage;

    if (languageChanged) {
      if (
        nextLanguage &&
        ![...this.languageSelect.options].some((option) => option.value === nextLanguage)
      ) {
        const custom = document.createElement("option");
        custom.value = nextLanguage;
        custom.textContent = nextLanguage;
        this.languageSelect.append(custom);
      }
      this.languageSelect.value = nextLanguage ?? "";
      void this.configureLanguage(nextLanguage);
    }

    if (this.syncingFromCm) {
      return true;
    }

    const currentText = this.cmView.state.doc.toString();
    const nextText = node.textContent;
    if (currentText !== nextText) {
      const change = computeMinimalChange(currentText, nextText);
      this.syncingFromPm = true;
      try {
        this.cmView.dispatch({ changes: change });
      } finally {
        this.syncingFromPm = false;
      }
    }

    this.syncSelectionFromPm(node);
    return true;
  }

  private syncSelectionFromPm(node: PmNode): void {
    if (this.syncingFromCm) {
      return;
    }
    const pos = this.getPos();
    if (typeof pos !== "number") {
      return;
    }
    const start = pos + 1;
    const end = start + node.content.size;
    const selection = this.pmView.state.selection;
    if (selection.from < start || selection.to > end) {
      return;
    }
    const anchor = clamp(selection.anchor - start, 0, node.content.size);
    const head = clamp(selection.head - start, 0, node.content.size);
    const main = this.cmView.state.selection.main;
    if (main.anchor === anchor && main.head === head) {
      return;
    }
    this.syncingFromPm = true;
    try {
      this.cmView.dispatch({ selection: { anchor, head } });
    } finally {
      this.syncingFromPm = false;
    }
  }

  stopEvent(event: Event): boolean {
    const target = event.target;
    return target instanceof Node && this.dom.contains(target);
  }

  ignoreMutation(_mutation: ViewMutationRecord): boolean {
    return true;
  }

  selectNode(): void {
    this.cmView.focus();
  }

  setSelection(anchor: number, head: number, _root: Document | ShadowRoot): void {
    const length = this.cmView.state.doc.length;
    this.syncingFromPm = true;
    try {
      this.cmView.dispatch({
        selection: {
          anchor: clamp(anchor, 0, length),
          head: clamp(head, 0, length),
        },
      });
    } finally {
      this.syncingFromPm = false;
    }
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.languageToken += 1;
    this.cmView.destroy();
    this.languageSelect.removeEventListener("change", this.onLanguageSelect);
  }

  /** Name of the active language in the embedded CodeMirror view. */
  getCurrentLanguageName(): string | null {
    return this.cmView.state.facet(language)?.name ?? null;
  }
}

/** NodeView constructor for the rich-mode `code_block` node. */
export const codeBlockNodeView: NodeViewConstructor = (node, view, getPos) =>
  new CodeBlockNodeView(node, view, getPos);

// Keep the Extension type referenced for consumers that type custom settings.
export type { Extension };
