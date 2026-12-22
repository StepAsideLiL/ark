import type { Node as PmNode } from "prosemirror-model";
import type {
  Decoration,
  DecorationSource,
  EditorView,
  NodeView,
  NodeViewConstructor,
  ViewMutationRecord,
} from "prosemirror-view";

/** Module shape returned by the lazy CodeMirror integration. */
export interface CodeBlockModule {
  codeBlockNodeView: NodeViewConstructor;
}

/** Loader used to lazily import the CodeMirror code-block node view. */
export type CodeBlockModuleLoader = () => Promise<CodeBlockModule>;

/** Callback invoked when the lazy CodeMirror module fails to load or mount. */
export type LazyCodeBlockErrorHandler = (error: unknown) => void;

/**
 * Plain fallback NodeView shown until the CodeMirror module has loaded.
 */
export class LazyCodeBlockNodeView implements NodeView {
  dom: HTMLElement;

  private node: PmNode;
  private readonly view: EditorView;
  private readonly getPos: () => number | undefined;
  private readonly loader: () => Promise<CodeBlockModule>;
  private readonly onError?: LazyCodeBlockErrorHandler;
  private decorations: readonly Decoration[];
  private innerDecorations: DecorationSource;
  private inner: NodeView | null = null;
  private destroyed = false;
  private loading = false;

  constructor(
    node: PmNode,
    view: EditorView,
    getPos: () => number | undefined,
    decorations: readonly Decoration[],
    innerDecorations: DecorationSource,
    loader: () => Promise<CodeBlockModule>,
    onError?: LazyCodeBlockErrorHandler,
  ) {
    this.node = node;
    this.view = view;
    this.getPos = getPos;
    this.decorations = decorations;
    this.innerDecorations = innerDecorations;
    this.loader = loader;
    this.onError = onError;
    this.dom = document.createElement("div");
    this.dom.className = "ark-code-block ark-code-block--loading";
    this.renderFallback();
    this.load();
  }

  private renderFallback(): void {
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    const language = typeof this.node.attrs.language === "string" ? this.node.attrs.language : "";
    if (language.length > 0) {
      code.className = `language-${language}`;
    }
    code.textContent = this.node.textContent;
    pre.append(code);
    this.dom.replaceChildren(pre);
  }

  private load(): void {
    if (this.loading || this.inner || this.destroyed) {
      return;
    }
    this.loading = true;
    void this.loadInner();
  }

  private async loadInner(): Promise<void> {
    let module: CodeBlockModule;
    try {
      module = await this.loader();
    } catch (error) {
      this.loading = false;
      if (!this.destroyed) {
        this.onError?.(error);
        this.renderFallback();
      }
      return;
    }

    this.loading = false;
    if (this.destroyed || this.inner) {
      return;
    }
    try {
      const inner = module.codeBlockNodeView(
        this.node,
        this.view,
        this.getPos,
        this.decorations,
        this.innerDecorations,
      );
      this.inner = inner;
      this.dom.classList.remove("ark-code-block--loading");
      this.dom.replaceChildren(inner.dom);
    } catch (error) {
      this.onError?.(error);
      this.renderFallback();
    }
  }

  update(
    node: PmNode,
    decorations: readonly Decoration[],
    innerDecorations: DecorationSource,
  ): boolean {
    if (node.type !== this.node.type) {
      return false;
    }
    this.node = node;
    this.decorations = decorations;
    this.innerDecorations = innerDecorations;
    if (this.inner?.update) {
      return this.inner.update(node, decorations, innerDecorations);
    }
    this.renderFallback();
    return true;
  }

  stopEvent(event: Event): boolean {
    if (this.inner?.stopEvent) {
      return this.inner.stopEvent(event);
    }
    return false;
  }

  ignoreMutation(mutation: ViewMutationRecord): boolean {
    if (this.inner?.ignoreMutation) {
      return this.inner.ignoreMutation(mutation);
    }
    return false;
  }

  selectNode(): void {
    this.inner?.selectNode?.();
  }

  deselectNode(): void {
    this.inner?.deselectNode?.();
  }

  setSelection(anchor: number, head: number, root: Document | ShadowRoot): void {
    this.inner?.setSelection?.(anchor, head, root);
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.inner?.destroy?.();
    this.inner = null;
  }
}

/**
 * Default loader dynamically imports the `./code` subpath so the core entry
 * never statically depends on CodeMirror.
 */
export const defaultCodeBlockModuleLoader: CodeBlockModuleLoader = () =>
  import("../code/index.ts") as Promise<CodeBlockModule>;

/** Create a NodeView constructor that lazily delegates to the code module. */
export function createLazyCodeBlockNodeView(
  loader: CodeBlockModuleLoader = defaultCodeBlockModuleLoader,
  onError?: LazyCodeBlockErrorHandler,
): NodeViewConstructor {
  return (node, view, getPos, decorations, innerDecorations) =>
    new LazyCodeBlockNodeView(node, view, getPos, decorations, innerDecorations, loader, onError);
}
