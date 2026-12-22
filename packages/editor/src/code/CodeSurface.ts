import type { EditorSurface, SurfaceChangeEvent } from "../core/surface.ts";
import type {
  ConversionWarning,
  SelectionOffset,
  SourceFormat,
  Unsubscribe,
} from "../core/types.ts";
import type { Extension } from "@codemirror/state";
import type { ViewUpdate } from "@codemirror/view";
import type { Root } from "mdast";

import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  redo as cmRedo,
  undo as cmUndo,
} from "@codemirror/commands";
import { html } from "@codemirror/lang-html";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import {
  bracketMatching,
  indentOnInput,
  language,
  syntaxHighlighting,
  defaultHighlightStyle,
} from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";

import { parse as parseDocument, serialize } from "../convert/index.ts";

/** Options for constructing a {@link CodeSurface}. */
export interface CodeSurfaceOptions {
  /** Source format edited by the surface. */
  sourceFormat: SourceFormat;
  /** Initial theme. */
  theme?: "light" | "dark";
  /** Accessible label for the editor content. */
  ariaLabel?: string;
  /** Debounce delay in milliseconds for background parsing. */
  debounceMs?: number;
  /** Dependency-injected parser, primarily for tests and custom formats. */
  parseSource?: (source: string, format: SourceFormat) => Root;
  /** Called when parsing fails; the last good mdast is retained. */
  onError?: (error: Error) => void;
  /** Called for non-fatal conversion warnings. */
  onWarn?: (warning: ConversionWarning) => void;
}

const EMPTY_ROOT: Root = { type: "root", children: [] };

function defaultParseSource(source: string, format: SourceFormat): Root {
  return parseDocument({ format, value: source });
}

function languageExtensionFor(format: SourceFormat): Extension {
  if (format === "markdown") {
    return markdown({ base: markdownLanguage, codeLanguages: languages });
  }
  return html();
}

function createCodeTheme(theme: "light" | "dark"): Extension {
  return EditorView.theme(
    {
      "&": {
        color: "var(--ark-editor-fg, #1f2328)",
        backgroundColor: "var(--ark-editor-bg, #ffffff)",
        height: "100%",
      },
      ".cm-content": {
        fontFamily: "var(--ark-editor-mono, ui-monospace, monospace)",
        caretColor: "var(--ark-editor-fg, currentColor)",
      },
      ".cm-gutters": {
        backgroundColor: "var(--ark-editor-code-bg, #f6f8fa)",
        color: "var(--ark-editor-muted, #59636e)",
        borderRight: "1px solid var(--ark-editor-border, #d0d7de)",
      },
      "&.cm-focused": {
        outline: "none",
      },
      "&.cm-focused .cm-cursor": {
        borderLeftColor: "var(--ark-editor-fg, currentColor)",
      },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": {
        backgroundColor: "var(--ark-editor-selection, #b6d7ff)",
      },
      ".cm-activeLine": {
        backgroundColor: "var(--ark-editor-code-bg, #f6f8fa)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "var(--ark-editor-code-bg, #f6f8fa)",
      },
      ".cm-panels": {
        backgroundColor: "var(--ark-editor-code-bg, #f6f8fa)",
        color: "var(--ark-editor-fg, #1f2328)",
      },
    },
    { dark: theme === "dark" },
  );
}

/**
 * CodeMirror-backed code editing surface that edits serialized source text
 * while exposing mdast through the common surface contract.
 */
export class CodeSurface implements EditorSurface {
  readonly mode = "code" as const;

  private readonly options: CodeSurfaceOptions;
  private readonly parseSource: (source: string, format: SourceFormat) => Root;
  private readonly debounceMs: number;
  private readonly languageCompartment = new Compartment();
  private readonly wrapCompartment = new Compartment();
  private readonly themeCompartment = new Compartment();
  private readonly changeListeners = new Set<(event: SurfaceChangeEvent) => void>();

  private format: SourceFormat;
  private theme: "light" | "dark";
  private lineWrapping = true;
  private view: EditorView | null = null;
  private wrapper: HTMLElement | null = null;
  private destroyed = false;
  private suppressChange = false;
  private parseTimer: ReturnType<typeof setTimeout> | null = null;

  private lastGoodRoot: Root = EMPTY_ROOT;
  private lastParsedSource: string | null = null;
  private lastFailedSource: string | null = null;

  constructor(options: CodeSurfaceOptions) {
    this.options = options;
    this.format = options.sourceFormat;
    this.theme = options.theme ?? "light";
    this.debounceMs = options.debounceMs ?? 150;
    this.parseSource = options.parseSource ?? defaultParseSource;
  }

  private createExtensions(): Extension[] {
    return [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      drawSelection(),
      dropCursor(),
      history(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      highlightSelectionMatches(),
      search({ top: true }),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap]),
      this.wrapCompartment.of(this.lineWrapping ? EditorView.lineWrapping : []),
      this.languageCompartment.of(languageExtensionFor(this.format)),
      this.themeCompartment.of(createCodeTheme(this.theme)),
      EditorView.contentAttributes.of({
        "aria-label": this.options.ariaLabel ?? "Code editor",
        "aria-multiline": "true",
      }),
      EditorView.updateListener.of((update) => {
        this.handleUpdate(update);
      }),
    ];
  }

  private createState(source: string): EditorState {
    return EditorState.create({
      doc: source,
      extensions: this.createExtensions(),
    });
  }

  /** Mount the surface from canonical mdast by serializing it to source. */
  mount(element: HTMLElement, doc: Root): void {
    const source = serialize(doc, this.format);
    this.mountSource(element, source);
    this.lastGoodRoot = doc;
    this.lastParsedSource = source;
  }

  /**
   * Mount the surface with a raw source string.
   *
   * Used by the editor when entering code mode so invalid source is never
   * lost to a parse/serialize roundtrip.
   */
  mountSource(element: HTMLElement, source: string): void {
    if (this.view) {
      throw new Error("CodeSurface is already mounted.");
    }
    const wrapper = document.createElement("div");
    wrapper.className = "ark-code-surface ark-editor";
    wrapper.dataset.theme = this.theme;
    element.append(wrapper);
    this.wrapper = wrapper;

    const state = this.createState(source);
    this.view = new EditorView({ state, parent: wrapper });
    this.scheduleParse();
  }

  private requireView(): EditorView {
    if (!this.view) {
      throw new Error("CodeSurface is not mounted.");
    }
    return this.view;
  }

  private handleUpdate(update: ViewUpdate): void {
    if (this.destroyed || this.suppressChange) {
      return;
    }
    if (update.docChanged) {
      const event: SurfaceChangeEvent = {
        docChanged: true,
        selection: this.getSelection(),
      };
      for (const listener of Array.from(this.changeListeners)) {
        listener(event);
      }
      this.scheduleParse();
    }
  }

  private replaceSourceProgrammatically(source: string): void {
    const view = this.requireView();
    this.suppressChange = true;
    try {
      view.setState(this.createState(source));
    } finally {
      this.suppressChange = false;
    }
    this.clearParseTimer();
    this.lastParsedSource = null;
    this.lastFailedSource = null;
    this.scheduleParse();
  }

  private scheduleParse(): void {
    if (this.debounceMs <= 0) {
      this.reparseNow();
      return;
    }
    this.clearParseTimer();
    this.parseTimer = setTimeout(() => {
      this.parseTimer = null;
      this.reparseNow();
    }, this.debounceMs);
  }

  private clearParseTimer(): void {
    if (this.parseTimer !== null) {
      clearTimeout(this.parseTimer);
      this.parseTimer = null;
    }
  }

  private reparseNow(): void {
    if (this.destroyed || !this.view) {
      return;
    }
    this.ensureParsed();
  }

  private ensureParsed(): Root {
    const source = this.view?.state.doc.toString() ?? "";
    if (this.lastParsedSource === source) {
      return this.lastGoodRoot;
    }
    if (this.lastFailedSource === source) {
      return this.lastGoodRoot;
    }
    try {
      const root = this.parseSource(source, this.format);
      this.lastGoodRoot = root;
      this.lastParsedSource = source;
      this.lastFailedSource = null;
      return root;
    } catch (error) {
      const normalized = error instanceof Error ? error : new Error(String(error));
      this.lastFailedSource = source;
      this.options.onError?.(normalized);
      return this.lastGoodRoot;
    }
  }

  /** Parse the current source into mdast, falling back to the last good root. */
  async getDocument(): Promise<Root> {
    return this.ensureParsed();
  }

  /** Synchronous variant of {@link getDocument}. */
  getDocumentSync(): Root {
    return this.ensureParsed();
  }

  /** Replace the source from mdast without emitting `change`. */
  setDocument(doc: Root): void {
    const source = serialize(doc, this.format);
    this.replaceSourceProgrammatically(source);
    this.lastGoodRoot = doc;
    this.lastParsedSource = source;
  }

  /** Current source text. */
  getSource(): string {
    return this.requireView().state.doc.toString();
  }

  /** Replace the source text programmatically without emitting `change`. */
  setSource(source: string): void {
    this.replaceSourceProgrammatically(source);
  }

  /** Current source format. */
  getSourceFormat(): SourceFormat {
    return this.format;
  }

  /** Reconfigure the language compartment for a new source format. */
  setSourceFormat(format: SourceFormat): void {
    if (format === this.format) {
      return;
    }
    this.format = format;
    this.lastParsedSource = null;
    this.lastFailedSource = null;
    if (this.view) {
      this.view.dispatch({
        effects: this.languageCompartment.reconfigure(languageExtensionFor(format)),
      });
    }
    this.scheduleParse();
  }

  /** Name of the active CodeMirror language, when one is installed. */
  getCurrentLanguageName(): string | null {
    return this.requireView().state.facet(language)?.name ?? null;
  }

  /** Toggle line wrapping at runtime. */
  setLineWrapping(enabled: boolean): void {
    this.lineWrapping = enabled;
    this.view?.dispatch({
      effects: this.wrapCompartment.reconfigure(enabled ? EditorView.lineWrapping : []),
    });
  }

  /** Whether line wrapping is currently enabled. */
  getLineWrapping(): boolean {
    return this.lineWrapping;
  }

  /** Switch light/dark theme through a compartment. */
  setTheme(theme: "light" | "dark"): void {
    this.theme = theme;
    if (this.wrapper) {
      this.wrapper.dataset.theme = theme;
    }
    this.view?.dispatch({
      effects: this.themeCompartment.reconfigure(createCodeTheme(theme)),
    });
  }

  /** Current theme. */
  getTheme(): "light" | "dark" {
    return this.theme;
  }

  /** Undo the last code edit. */
  undo(): boolean {
    return cmUndo(this.requireView());
  }

  /** Redo the last undone code edit. */
  redo(): boolean {
    return cmRedo(this.requireView());
  }

  /** Return text offsets for the current selection. */
  getSelection(): SelectionOffset {
    const main = this.requireView().state.selection.main;
    return { from: main.from, to: main.to };
  }

  /**
   * Insert text at the current selection as a user edit.
   *
   * This dispatches a CodeMirror transaction that emits `change`; programmatic
   * replacements should use {@link setSource} instead.
   */
  insertText(text: string): boolean {
    const view = this.requireView();
    const main = view.state.selection.main;
    view.dispatch({
      changes: { from: main.from, to: main.to, insert: text },
      selection: { anchor: main.from + text.length },
    });
    return true;
  }

  /** Set the code selection using text offsets. */
  setSelection(selection: SelectionOffset): void {
    const view = this.requireView();
    const length = view.state.doc.length;
    const from = Math.max(0, Math.min(selection.from, length));
    const to = Math.max(from, Math.min(selection.to, length));
    view.dispatch({ selection: { anchor: from, head: to } });
  }

  /** Subscribe to user edits. */
  onChange(callback: (event: SurfaceChangeEvent) => void): Unsubscribe {
    this.changeListeners.add(callback);
    return () => {
      this.changeListeners.delete(callback);
    };
  }

  /** Focus the code editor. */
  focus(): void {
    this.requireView().focus();
  }

  /** Destroy the CodeMirror view, timers, listeners and wrapper DOM. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.clearParseTimer();
    this.changeListeners.clear();
    this.view?.destroy();
    this.view = null;
    this.wrapper?.remove();
    this.wrapper = null;
  }
}
