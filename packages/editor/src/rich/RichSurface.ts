import type { ResolvedExtensions } from "../core/extensionResolver.ts";
import type { SurfaceChangeEvent } from "../core/surface.ts";
import type {
  BlockSelection,
  ConversionWarning,
  NodeAttrs,
  SelectionOffset,
  Unsubscribe,
} from "../core/types.ts";
import type { Root } from "mdast";
import type { Attrs, Mark, Node as PmNode } from "prosemirror-model";
import type { Command, Plugin } from "prosemirror-state";
import type { NodeViewConstructor } from "prosemirror-view";

import { baseKeymap, setBlockType, toggleMark } from "prosemirror-commands";
import { dropCursor } from "prosemirror-dropcursor";
import { gapCursor } from "prosemirror-gapcursor";
import { history, redo, undo, redoDepth, undoDepth } from "prosemirror-history";
import { inputRules } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import { Schema } from "prosemirror-model";
import { wrapInList as wrapInListCommand } from "prosemirror-schema-list";
import { EditorState, NodeSelection, Selection, TextSelection } from "prosemirror-state";
import { EditorView } from "prosemirror-view";

import { mdastToProseMirror, proseMirrorToMdast } from "../convert/index.ts";
import { createBaseKeymapBindings } from "./keymap.ts";
import {
  createLazyCodeBlockNodeView,
  defaultCodeBlockModuleLoader,
  type CodeBlockModuleLoader,
} from "./lazyCodeBlockNodeView.ts";

/** Toolbar-friendly editor state snapshot. */
export interface EditorStateSnapshot {
  /** Mark names active at the current selection. */
  activeMarks: readonly string[];
  /** Nearest textblock or selected block node, if any. */
  activeBlock: { name: string; attrs: NodeAttrs } | null;
  /** Ancestor node names and attributes from the top level down. */
  activeAncestors: readonly { name: string; attrs: NodeAttrs }[];
  /** Whether the rich surface has an undoable edit. */
  canUndo: boolean;
  /** Whether the rich surface has a redoable edit. */
  canRedo: boolean;
}

/** Options for constructing a rich surface. */
export interface RichSurfaceOptions {
  /** Accessible label for the editable region. */
  ariaLabel?: string;
  /** Theme marker stored on the editor wrapper. */
  theme?: "light" | "dark";
  /** Loader for the lazily imported CodeMirror code-block node view. */
  loadCodeBlockNodeView?: CodeBlockModuleLoader;
  /** Called for non-fatal conversion warnings. */
  onWarn?: (warning: ConversionWarning) => void;
  /** Called when the lazy code-block view or another non-fatal error occurs. */
  onError?: (error: unknown) => void;
}

function toAttrs(attrs: Attrs): NodeAttrs {
  return { ...attrs };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function marksAtSelection(state: EditorState): readonly Mark[] {
  if (state.selection.empty) {
    return state.storedMarks ?? state.selection.$from.marks();
  }
  let common: readonly Mark[] | null = null;
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node) => {
    if (!node.isInline) {
      return;
    }
    if (common === null) {
      common = node.marks;
      return;
    }
    common = common.filter((mark) => node.marks.some((candidate) => candidate.eq(mark)));
  });
  return common ?? state.selection.$from.marks();
}

function buildSnapshot(state: EditorState): EditorStateSnapshot {
  const activeBlockNode = state.selection.$from.parent;
  const blockNode =
    state.selection instanceof NodeSelection ? state.selection.node : activeBlockNode;
  const activeBlock =
    blockNode && blockNode.type.name !== "doc"
      ? { name: blockNode.type.name, attrs: toAttrs(blockNode.attrs) }
      : null;

  const ancestors: { name: string; attrs: NodeAttrs }[] = [];
  for (let depth = 1; depth <= state.selection.$from.depth; depth += 1) {
    const node = state.selection.$from.node(depth);
    ancestors.push({ name: node.type.name, attrs: toAttrs(node.attrs) });
  }

  return {
    activeMarks: marksAtSelection(state).map((mark) => mark.type.name),
    activeBlock,
    activeAncestors: ancestors,
    canUndo: undoDepth(state) > 0,
    canRedo: redoDepth(state) > 0,
  };
}

/**
 * ProseMirror-backed rich editing surface.
 */
export class RichSurface {
  readonly mode = "rich" as const;

  private resolved: ResolvedExtensions;
  private options: RichSurfaceOptions;
  private schema: Schema;
  private plugins: Plugin[];
  private nodeViews: Record<string, NodeViewConstructor>;
  private namedCommands: Record<string, Command> = {};
  private view: EditorView | null = null;
  private wrapper: HTMLElement | null = null;
  private aborted = false;
  private readonly changeListeners = new Set<(event: SurfaceChangeEvent) => void>();
  private readonly stateListeners = new Set<(snapshot: EditorStateSnapshot) => void>();

  constructor(resolved: ResolvedExtensions, options: RichSurfaceOptions = {}) {
    this.resolved = resolved;
    this.options = options;
    this.schema = new Schema(resolved.schemaSpec);
    const context = { schema: this.schema };
    this.plugins = this.createPlugins(context);
    this.namedCommands = resolved.createCommands(context);
    this.nodeViews = this.createNodeViews();
  }

  private createPlugins(context: { schema: Schema }): Plugin[] {
    const plugins: Plugin[] = [history(), dropCursor(), gapCursor()];

    const extensionPlugins = this.resolved.createPlugins(context);
    plugins.push(...extensionPlugins);

    const extensionKeymap = this.resolved.createKeymap(context);
    if (Object.keys(extensionKeymap).length > 0) {
      plugins.push(keymap(extensionKeymap));
    }
    plugins.push(keymap(createBaseKeymapBindings(this.schema)));
    plugins.push(keymap(baseKeymap));

    const rules = this.resolved.createInputRules(context);
    if (rules.length > 0) {
      plugins.push(inputRules({ rules }));
    }

    return plugins;
  }

  private createNodeViews(): Record<string, NodeViewConstructor> {
    const nodeViews: Record<string, NodeViewConstructor> = { ...this.resolved.nodeViews };
    if (this.schema.nodes.code_block && !nodeViews.code_block) {
      nodeViews.code_block = createLazyCodeBlockNodeView(
        this.options.loadCodeBlockNodeView ?? defaultCodeBlockModuleLoader,
        this.options.onError,
      );
    }
    return nodeViews;
  }

  /** ProseMirror schema built from the resolved extensions. */
  getSchema(): Schema {
    return this.schema;
  }

  /** Mount the rich surface into `element`. */
  mount(element: HTMLElement, doc: Root): void {
    if (this.view) {
      throw new Error("RichSurface is already mounted.");
    }
    const pmDoc = mdastToProseMirror(doc, this.schema, this.resolved.converterTables, {
      onWarn: this.options.onWarn,
    });
    const state = EditorState.create({
      schema: this.schema,
      doc: pmDoc,
      plugins: this.plugins,
    });

    const wrapper = document.createElement("div");
    wrapper.className = "ark-editor";
    wrapper.dataset.theme = this.options.theme ?? "light";
    element.append(wrapper);
    this.wrapper = wrapper;

    this.view = new EditorView(wrapper, {
      state,
      nodeViews: this.nodeViews,
      dispatchTransaction: (transaction) => {
        this.handleTransaction(transaction);
      },
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": this.options.ariaLabel ?? "Rich text editor",
      },
    });
  }

  private requireView(): EditorView {
    if (!this.view) {
      throw new Error("RichSurface is not mounted.");
    }
    return this.view;
  }

  private handleTransaction(transaction: Parameters<EditorView["dispatch"]>[0]): void {
    const view = this.view;
    if (!view) {
      return;
    }
    const nextState = view.state.apply(transaction);
    const docChanged = transaction.docChanged;
    view.updateState(nextState);
    if (docChanged) {
      const event: SurfaceChangeEvent = {
        docChanged: true,
        selection: this.getSelection(),
      };
      for (const listener of Array.from(this.changeListeners)) {
        listener(event);
      }
    }
    this.notifyState();
  }

  private notifyState(): void {
    if (!this.view || this.stateListeners.size === 0) {
      return;
    }
    const snapshot = buildSnapshot(this.view.state);
    for (const listener of Array.from(this.stateListeners)) {
      listener(snapshot);
    }
  }

  /** Return the current document as mdast. */
  async getDocument(): Promise<Root> {
    return this.getDocumentSync();
  }

  /** Synchronously convert the current ProseMirror document to mdast. */
  getDocumentSync(): Root {
    const view = this.requireView();
    return proseMirrorToMdast(view.state.doc, this.schema, this.resolved.converterTables, {
      onWarn: this.options.onWarn,
    });
  }

  /** Replace the document without emitting `change` and reset history. */
  setDocument(doc: Root): void {
    const view = this.requireView();
    const pmDoc = mdastToProseMirror(doc, this.schema, this.resolved.converterTables, {
      onWarn: this.options.onWarn,
    });
    const nextState = EditorState.create({
      schema: this.schema,
      doc: pmDoc,
      plugins: this.plugins,
    });
    view.updateState(nextState);
    this.notifyState();
  }

  /** Return ProseMirror positions for the current selection. */
  getSelection(): SelectionOffset {
    const state = this.requireView().state;
    return { from: state.selection.from, to: state.selection.to };
  }

  /** Set a ProseMirror selection, clamped to valid positions. */
  setSelection(selection: SelectionOffset): void {
    const view = this.requireView();
    const max = view.state.doc.content.size;
    const from = clamp(selection.from, 0, max);
    const to = clamp(selection.to, from, max);
    const next = TextSelection.between(view.state.doc.resolve(from), view.state.doc.resolve(to));
    view.dispatch(view.state.tr.setSelection(next));
  }

  /**
   * Approximate top-level block selection for cross-mode mapping.
   */
  getBlockSelection(): BlockSelection {
    const view = this.requireView();
    const { doc, selection } = view.state;
    const pos = clamp(selection.from, 0, doc.content.size);

    let blockIndex = 0;
    let blockStart = 0;
    let blockEnd = doc.content.size;
    for (let index = 0; index < doc.childCount; index += 1) {
      const child = doc.child(index);
      const start = blockStart;
      const end = start + child.nodeSize;
      if (pos >= start && (pos <= end || index === doc.childCount - 1)) {
        blockIndex = index;
        blockEnd = end;
        if (pos <= end || index === doc.childCount - 1) {
          break;
        }
      }
      blockStart = end;
    }

    const block = doc.child(blockIndex);
    const contentStart = blockStart + 1;
    const localPos = clamp(pos - contentStart, 0, block.content.size);
    const offsetInBlock = block.textBetween(0, localPos).length;
    if (blockEnd < blockStart) {
      return { blockIndex, offsetInBlock: 0 };
    }
    return { blockIndex, offsetInBlock };
  }

  /** Set selection from an approximate top-level block location. */
  setBlockSelection(selection: BlockSelection): void {
    const view = this.requireView();
    const { doc } = view.state;
    if (doc.childCount === 0) {
      return;
    }
    const blockIndex = clamp(selection.blockIndex, 0, doc.childCount - 1);
    let blockStart = 0;
    let block: PmNode | null = null;
    for (let index = 0; index < doc.childCount; index += 1) {
      const child = doc.child(index);
      if (index === blockIndex) {
        block = child;
        break;
      }
      blockStart += child.nodeSize;
    }
    if (!block) {
      return;
    }
    const contentLength = block.textContent.length;
    const offset = clamp(selection.offsetInBlock, 0, contentLength);
    const position = block.isLeaf
      ? clamp(blockStart, 0, doc.content.size)
      : clamp(blockStart + 1 + offset, 0, doc.content.size);
    const next = Selection.near(doc.resolve(position));
    view.dispatch(view.state.tr.setSelection(next));
  }

  /** Subscribe to user document changes. */
  onChange(callback: (event: SurfaceChangeEvent) => void): Unsubscribe {
    this.changeListeners.add(callback);
    return () => {
      this.changeListeners.delete(callback);
    };
  }

  /** Subscribe to state snapshot updates for toolbars. */
  onStateChange(listener: (snapshot: EditorStateSnapshot) => void): Unsubscribe {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  /** Current toolbar snapshot. */
  getStateSnapshot(): EditorStateSnapshot {
    return buildSnapshot(this.requireView().state);
  }

  /** Toggle a mark by schema name. */
  toggleMark(name: string, attrs?: Attrs | null): boolean {
    const markType = this.schema.marks[name];
    if (!markType) {
      return false;
    }
    return this.execute(toggleMark(markType, attrs ?? null));
  }

  /** Change the selected textblocks to a node type. */
  setBlockType(name: string, attrs?: Attrs | null): boolean {
    const nodeType = this.schema.nodes[name];
    if (!nodeType) {
      return false;
    }
    return this.execute(setBlockType(nodeType, attrs ?? null));
  }

  /** Wrap the selection in a list node type. */
  wrapInList(name: string, attrs?: Attrs | null): boolean {
    const nodeType = this.schema.nodes[name];
    if (!nodeType) {
      return false;
    }
    return this.execute(wrapInListCommand(nodeType, attrs ?? null));
  }

  /** Insert a horizontal rule after the current block (or at the cursor). */
  insertHorizontalRule(): boolean {
    const hrType = this.schema.nodes.horizontal_rule;
    if (!hrType) {
      return false;
    }
    const command: Command = (state, dispatch) => {
      const { $from } = state.selection;
      let depth = $from.depth;
      while (depth > 0) {
        const node = $from.node(depth);
        const index = $from.indexAfter(depth);
        if (node.canReplaceWith(index, index, hrType)) {
          if (dispatch) {
            const pos = $from.after(depth);
            const tr = state.tr.insert(pos, hrType.create());
            const paragraphType = state.schema.nodes.paragraph;
            if (paragraphType) {
              tr.insert(pos + hrType.create().nodeSize, paragraphType.create());
            }
            dispatch(tr.scrollIntoView());
          }
          return true;
        }
        depth -= 1;
      }
      const root = state.doc;
      if (root.canReplaceWith(root.childCount, root.childCount, hrType)) {
        if (dispatch) {
          const pos = root.content.size;
          const tr = state.tr.insert(pos, hrType.create());
          const paragraphType = state.schema.nodes.paragraph;
          if (paragraphType) {
            tr.insert(pos + hrType.create().nodeSize, paragraphType.create());
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      }
      return false;
    };
    return this.execute(command);
  }

  /** Undo the last rich-mode edit. */
  undo(): boolean {
    return this.execute(undo);
  }

  /** Redo the last undone rich-mode edit. */
  redo(): boolean {
    return this.execute(redo);
  }

  /** Execute a named command contributed by an extension. */
  executeCommand(name: string): boolean {
    const command = this.namedCommands[name];
    if (!command) {
      return false;
    }
    return this.execute(command);
  }

  /** Check whether a command or named command can run without applying it. */
  canExecute(command: string | Command): boolean {
    const resolved = typeof command === "string" ? this.namedCommands[command] : command;
    if (!resolved) {
      return false;
    }
    return resolved(this.requireView().state);
  }

  /** Check whether undo is currently possible. */
  canExecuteUndo(): boolean {
    return undo(this.requireView().state);
  }

  /** Check whether redo is currently possible. */
  canExecuteRedo(): boolean {
    return redo(this.requireView().state);
  }

  /**
   * Execute a ProseMirror command against the current state.
   *
   * Public as a low-level escape hatch for hosts and tests; prefer the typed
   * helpers (`toggleMark`, `setBlockType`, etc.) where possible.
   */
  execute(command: Command): boolean {
    const view = this.requireView();
    return command(view.state, view.dispatch, view);
  }

  /**
   * Insert text at the current selection, running ProseMirror input handlers
   * first so input rules and custom handlers behave like typed input.
   */
  insertText(text: string): boolean {
    const view = this.requireView();
    const { from, to } = view.state.selection;
    let handled = false;
    view.someProp("handleTextInput", (handler) => {
      if (handled) {
        return true;
      }
      const result = handler(view, from, to, text, () => view.state.tr.insertText(text, from, to));
      if (result) {
        handled = true;
      }
      return result;
    });
    if (!handled) {
      view.dispatch(view.state.tr.insertText(text, from, to));
    }
    return true;
  }

  /** Update the theme marker on the wrapper. */
  setTheme(theme: "light" | "dark"): void {
    if (this.wrapper) {
      this.wrapper.dataset.theme = theme;
    }
  }

  /** Focus the rich surface. */
  focus(): void {
    this.requireView().focus();
  }

  /** Destroy the ProseMirror view and remove all DOM and listeners. */
  destroy(): void {
    if (this.aborted) {
      return;
    }
    this.aborted = true;
    this.changeListeners.clear();
    this.stateListeners.clear();
    this.view?.destroy();
    this.view = null;
    this.wrapper?.remove();
    this.wrapper = null;
  }
}
