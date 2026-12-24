import type * as CodeModuleTypes from "../code/index.ts";
import type { CodeBlockModuleLoader } from "../rich/lazyCodeBlockNodeView.ts";
import type { Extension } from "./extension.ts";
import type { EditorSurface } from "./surface.ts";
import type {
  BlockSelection,
  ConversionWarning,
  DocumentFormat,
  DocumentValue,
  Mode,
  SelectionOffset,
  SourceFormat,
  Unsubscribe,
} from "./types.ts";
import type { Root } from "mdast";
import type { Command } from "prosemirror-state";

import { parse, serialize } from "../convert/index.ts";
import { RichSurface, type EditorStateSnapshot } from "../rich/RichSurface.ts";
import { EventEmitter, type EventListener } from "./events.ts";
import { resolveExtensions, type ResolvedExtensions } from "./extensionResolver.ts";

/** Error contexts emitted by {@link Editor}. */
export type EditorErrorContext = "parse" | "import" | "export" | "mount" | "code" | "unknown";

/** Payload emitted for document edits. */
export interface EditorChangeEvent {
  mode: Mode;
  sourceFormat: SourceFormat;
}

/** Payload emitted after a successful mode switch. */
export interface EditorModeChangeEvent {
  mode: Mode;
  previousMode: Mode;
  sourceFormat: SourceFormat;
}

/** Payload emitted after a source-format switch. */
export interface EditorSourceFormatChangeEvent {
  sourceFormat: SourceFormat;
  previousSourceFormat: SourceFormat;
  mode: Mode;
}

/** Payload emitted for errors. */
export interface EditorErrorEvent {
  error: Error;
  context: EditorErrorContext;
}

/** Payload emitted for toolbar state updates. */
export interface EditorStateChangeEvent {
  mode: Mode;
  snapshot: EditorStateSnapshot | null;
}

/** Typed editor events. */
export interface EditorEvents {
  change: EditorChangeEvent;
  modeChange: EditorModeChangeEvent;
  sourceFormatChange: EditorSourceFormatChangeEvent;
  stateChange: EditorStateChangeEvent;
  error: EditorErrorEvent;
  warn: ConversionWarning;
}

/**
 * Hook for a future shared undo history across rich and code modes.
 *
 * By default each surface keeps its own history, which resets whenever the
 * mode changes.
 */
export interface EditorHistoryHook {
  /** Called just before the old surface is destroyed on a mode switch. */
  onBeforeSurfaceDestroyed?(mode: Mode, surface: EditorSurface): void;
  /** Called just after the new surface is mounted on a mode switch. */
  onSurfaceMounted?(mode: Mode, surface: EditorSurface): void;
}

/** Options accepted by {@link createEditor}. */
export interface EditorOptions {
  /** Element that hosts the active surface. */
  element: HTMLElement;
  /** Extensions contributing schema, plugins, commands and converters. */
  extensions: readonly Extension[];
  /** Initial document value. */
  initial: DocumentValue;
  /** Initial editing mode. Defaults to `"rich"`. */
  mode?: Mode;
  /** Initial source format. Defaults to the initial value format or markdown. */
  sourceFormat?: SourceFormat;
  /** Accessible label for the editable area. */
  ariaLabel?: string;
  /** Initial light/dark theme. */
  theme?: "light" | "dark";
  /** Optional hook for future shared history. */
  history?: EditorHistoryHook;
  /** Debounce delay in milliseconds for code-surface parsing. */
  parseDebounceMs?: number;
  /** Override the lazy code-block node view loader. */
  loadCodeBlockNodeView?: CodeBlockModuleLoader;
  /** Override document parsing (primarily for tests and custom formats). */
  parseDocument?: (value: DocumentValue) => Root;
}

/** Structural view of the lazily imported CodeSurface. */
interface CodeSurfaceInstance extends EditorSurface {
  mountSource(element: HTMLElement, source: string): void;
  getDocumentSync(): Root;
  getSource(): string;
  setSource(source: string): void;
  getSourceFormat(): SourceFormat;
  setSourceFormat(format: SourceFormat): void;
  getCurrentLanguageName(): string | null;
  setLineWrapping(enabled: boolean): void;
  getLineWrapping(): boolean;
  setTheme(theme: "light" | "dark"): void;
  getTheme(): "light" | "dark";
  undo(): boolean;
  redo(): boolean;
}

type CodeModule = typeof CodeModuleTypes;

const EMPTY_ROOT: Root = { type: "root", children: [] };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function canonicalDocument(root: Root): string {
  try {
    return serialize(root, "markdown");
  } catch {
    return JSON.stringify(root);
  }
}

function sameDocument(a: Root, b: Root): boolean {
  return canonicalDocument(a) === canonicalDocument(b);
}

function mapRichSelectionToCode(
  source: string,
  format: SourceFormat,
  selection: BlockSelection,
): number {
  try {
    const root = parse({ format, value: source });
    const block = root.children[selection.blockIndex];
    const start = block?.position?.start.offset ?? 0;
    const end = block?.position?.end.offset ?? source.length;
    return clamp(start + Math.max(0, selection.offsetInBlock), 0, Math.max(0, end));
  } catch {
    return 0;
  }
}

function mapCodeSelectionToRich(
  source: string,
  format: SourceFormat,
  offset: number,
): BlockSelection {
  try {
    const root = parse({ format, value: source });
    for (let index = 0; index < root.children.length; index += 1) {
      const block = root.children[index];
      const start = block?.position?.start.offset;
      const end = block?.position?.end.offset;
      if (start === undefined || end === undefined) {
        continue;
      }
      if (offset >= start && offset <= end) {
        return {
          blockIndex: index,
          offsetInBlock: clamp(offset - start, 0, end - start),
        };
      }
    }
  } catch {
    // Fall through to the start-of-document fallback.
  }
  return { blockIndex: 0, offsetInBlock: 0 };
}

interface CommandTarget {
  rich(): RichSurface | null;
  code(): CodeSurfaceInstance | null;
}

/**
 * Command facade exposed as `editor.commands`.
 *
 * Rich-only commands return `false` in code mode.
 */
export class EditorCommands {
  private readonly target: CommandTarget;

  constructor(target: CommandTarget) {
    this.target = target;
  }

  /** Toggle a mark by schema name. */
  toggleMark(name: string, attrs?: Record<string, unknown> | null): boolean {
    return this.target.rich()?.toggleMark(name, attrs ?? null) ?? false;
  }

  /** Change selected textblocks to a node type. */
  setBlockType(name: string, attrs?: Record<string, unknown> | null): boolean {
    return this.target.rich()?.setBlockType(name, attrs ?? null) ?? false;
  }

  /** Wrap the selection in a list node type. */
  wrapInList(name: string, attrs?: Record<string, unknown> | null): boolean {
    return this.target.rich()?.wrapInList(name, attrs ?? null) ?? false;
  }

  /** Insert a horizontal rule. */
  insertHorizontalRule(): boolean {
    return this.target.rich()?.insertHorizontalRule() ?? false;
  }

  /** Undo in the active surface. */
  undo(): boolean {
    const rich = this.target.rich();
    if (rich) {
      return rich.undo();
    }
    return this.target.code()?.undo() ?? false;
  }

  /** Redo in the active surface. */
  redo(): boolean {
    const rich = this.target.rich();
    if (rich) {
      return rich.redo();
    }
    return this.target.code()?.redo() ?? false;
  }

  /** Execute a named extension command in rich mode. */
  executeCommand(name: string): boolean {
    return this.target.rich()?.executeCommand(name) ?? false;
  }

  /** Check whether a command can run without applying it. */
  canExecute(command: string | Command): boolean {
    if (typeof command === "string") {
      if (command === "undo") {
        const rich = this.target.rich();
        return rich ? rich.canExecuteUndo() : this.target.code() !== null;
      }
      if (command === "redo") {
        const rich = this.target.rich();
        return rich ? rich.canExecuteRedo() : this.target.code() !== null;
      }
      return this.target.rich()?.canExecute(command) ?? false;
    }
    return this.target.rich()?.canExecute(command) ?? false;
  }
}

/**
 * Host editor that coordinates rich and code surfaces over one mdast document.
 */
export class Editor {
  private readonly element: HTMLElement;
  private readonly resolved: ResolvedExtensions;
  private readonly options: EditorOptions;
  private readonly emitter = new EventEmitter<EditorEvents>();
  private readonly commands: EditorCommands;
  private readonly parseDocument: (value: DocumentValue) => Root;

  private currentSourceFormat: SourceFormat;
  private currentTheme: "light" | "dark";
  private requestedMode: Mode;
  private mountedMode: Mode | null = null;
  private surface: RichSurface | CodeSurfaceInstance | null = null;
  private unsubscribeSurface: Unsubscribe | null = null;
  private unsubscribeState: Unsubscribe | null = null;
  private runningTransition: Promise<void> | null = null;
  private codeModule: CodeModule | null = null;
  private destroyed = false;

  private pendingSource: string | null = null;
  private pendingRoot: Root | null = null;

  /** Promise resolving when the initial surface has been mounted. */
  readonly ready: Promise<void>;

  constructor(options: EditorOptions) {
    if (!options.element) {
      throw new Error("createEditor requires a host element.");
    }
    if (options.extensions.length === 0) {
      throw new Error("createEditor requires at least one extension.");
    }
    this.options = options;
    this.element = options.element;
    this.resolved = resolveExtensions(options.extensions);
    this.parseDocument = options.parseDocument ?? parse;
    this.currentSourceFormat =
      options.sourceFormat ??
      (options.initial.format === "markdown" || options.initial.format === "html"
        ? options.initial.format
        : "markdown");
    this.currentTheme = options.theme ?? "light";
    this.requestedMode = options.mode ?? "rich";
    this.commands = new EditorCommands({
      rich: () =>
        this.mountedMode === "rich" && this.surface ? (this.surface as RichSurface) : null,
      code: () =>
        this.mountedMode === "code" && this.surface ? (this.surface as CodeSurfaceInstance) : null,
    });

    this.prepareInitialValue(options.initial);

    if (this.requestedMode === "rich") {
      this.mountInitialRich();
      this.ready = Promise.resolve();
    } else {
      this.ready = this.ensureTransitionLoop();
    }
  }

  private prepareInitialValue(initial: DocumentValue): void {
    if (initial.format === "mdast") {
      this.pendingRoot = initial.value;
      return;
    }
    if (initial.format === this.currentSourceFormat) {
      this.pendingSource = initial.value;
      return;
    }
    try {
      const root = this.parseDocument({ format: initial.format, value: initial.value });
      this.pendingRoot = root;
      this.pendingSource = serialize(root, this.currentSourceFormat);
    } catch (error) {
      this.pendingRoot = EMPTY_ROOT;
      this.pendingSource = serialize(EMPTY_ROOT, this.currentSourceFormat);
      this.deferError(error, "parse");
    }
  }

  private deferError(error: unknown, context: EditorErrorContext): void {
    const normalized = normalizeError(error);
    queueMicrotask(() => {
      if (!this.destroyed) {
        this.emitter.emit("error", { error: normalized, context });
      }
    });
  }

  private mountInitialRich(): void {
    let root = this.pendingRoot;
    if (!root) {
      const source = this.pendingSource ?? "";
      try {
        root = this.parseDocument({ format: this.currentSourceFormat, value: source });
      } catch (error) {
        root = EMPTY_ROOT;
        this.deferError(error, "parse");
      }
    }
    try {
      const surface = this.createRichSurface();
      surface.mount(this.element, root);
      this.surface = surface;
      this.mountedMode = "rich";
      this.unsubscribeSurface = this.subscribeSurface(surface, "rich");
      this.unsubscribeState = surface.onStateChange((snapshot) => {
        this.emitter.emit("stateChange", { mode: "rich", snapshot });
      });
      this.pendingRoot = root;
    } catch (error) {
      this.emitError(error, "mount");
    }
  }

  private createRichSurface(): RichSurface {
    return new RichSurface(this.resolved, {
      ariaLabel: this.options.ariaLabel,
      theme: this.currentTheme,
      loadCodeBlockNodeView: this.options.loadCodeBlockNodeView,
      onWarn: (warning) => {
        this.emitter.emit("warn", warning);
      },
      onError: (error) => {
        this.emitError(error, "code");
      },
    });
  }

  private subscribeSurface(surface: EditorSurface, mode: Mode): Unsubscribe {
    return surface.onChange(() => {
      this.emitter.emit("change", {
        mode,
        sourceFormat: this.currentSourceFormat,
      });
    });
  }

  private emitError(error: unknown, context: EditorErrorContext): void {
    this.emitter.emit("error", { error: normalizeError(error), context });
  }

  private clearSurfaceSubscriptions(): void {
    this.unsubscribeSurface?.();
    this.unsubscribeSurface = null;
    this.unsubscribeState?.();
    this.unsubscribeState = null;
  }

  private hasFocus(): boolean {
    if (typeof document === "undefined") {
      return false;
    }
    const active = document.activeElement;
    return active !== null && active !== document.body && this.element.contains(active);
  }

  private ensureTransitionLoop(): Promise<void> {
    if (this.runningTransition) {
      return this.runningTransition;
    }
    const run = async (): Promise<void> => {
      try {
        while (!this.destroyed && this.mountedMode !== this.requestedMode) {
          const target = this.requestedMode;
          // oxlint-disable-next-line eslint/no-await-in-loop
          await this.transitionTo(target);
        }
      } finally {
        this.runningTransition = null;
      }
      if (!this.destroyed && this.mountedMode !== this.requestedMode) {
        return this.ensureTransitionLoop();
      }
      return undefined;
    };
    this.runningTransition = run();
    return this.runningTransition;
  }

  private async transitionTo(target: Mode): Promise<void> {
    if (this.destroyed || this.requestedMode !== target) {
      return;
    }
    if (this.mountedMode === target && this.surface) {
      return;
    }
    if (target === "code") {
      await this.transitionToCode();
    } else {
      await this.transitionToRich();
    }
  }

  private async loadCodeModule(): Promise<CodeModule | null> {
    if (this.codeModule) {
      return this.codeModule;
    }
    try {
      const module = await import("../code/index.ts");
      this.codeModule = module;
      return module;
    } catch (error) {
      this.emitError(error, "import");
      return null;
    }
  }

  private async transitionToCode(): Promise<void> {
    const module = await this.loadCodeModule();
    if (!module) {
      this.requestedMode = this.mountedMode ?? "rich";
      return;
    }
    if (this.destroyed || this.requestedMode !== "code") {
      return;
    }

    const oldSurface = this.surface;
    const oldMode = this.mountedMode;
    let oldRoot: Root;
    let source: string;
    let blockSelection: BlockSelection | null = null;

    if (oldSurface && oldMode === "rich") {
      try {
        oldRoot = (oldSurface as RichSurface).getDocumentSync();
        source = serialize(oldRoot, this.currentSourceFormat);
        blockSelection = (oldSurface as RichSurface).getBlockSelection();
      } catch (error) {
        this.emitError(error, "export");
        this.requestedMode = this.mountedMode ?? "rich";
        return;
      }
    } else if (!oldSurface) {
      if (this.pendingSource !== null) {
        source = this.pendingSource;
        try {
          oldRoot = this.parseDocument({ format: this.currentSourceFormat, value: source });
        } catch {
          oldRoot = this.pendingRoot ?? EMPTY_ROOT;
        }
      } else {
        oldRoot = this.pendingRoot ?? EMPTY_ROOT;
        source = serialize(oldRoot, this.currentSourceFormat);
      }
    } else {
      return;
    }

    const cursor = blockSelection
      ? mapRichSelectionToCode(source, this.currentSourceFormat, blockSelection)
      : 0;
    const hadFocus = this.hasFocus();

    if (oldSurface && oldMode) {
      this.options.history?.onBeforeSurfaceDestroyed?.(oldMode, oldSurface);
    }
    this.clearSurfaceSubscriptions();
    oldSurface?.destroy();
    this.surface = null;
    this.mountedMode = null;

    try {
      const codeSurface = new module.CodeSurface({
        sourceFormat: this.currentSourceFormat,
        theme: this.currentTheme,
        ariaLabel: this.options.ariaLabel,
        debounceMs: this.options.parseDebounceMs,
        onError: (error) => {
          this.emitError(error, "parse");
        },
        onWarn: (warning) => {
          this.emitter.emit("warn", warning);
        },
      }) as CodeSurfaceInstance;
      codeSurface.mountSource(this.element, source);
      if (cursor > 0) {
        codeSurface.setSelection({ from: cursor, to: cursor });
      }
      this.surface = codeSurface;
      this.mountedMode = "code";
      this.pendingSource = null;
      this.pendingRoot = oldRoot;
      this.unsubscribeSurface = this.subscribeSurface(codeSurface, "code");
      this.options.history?.onSurfaceMounted?.("code", codeSurface);
      if (hadFocus) {
        codeSurface.focus();
      }

      const newRoot = codeSurface.getDocumentSync();
      if (oldMode) {
        this.emitter.emit("modeChange", {
          mode: "code",
          previousMode: oldMode,
          sourceFormat: this.currentSourceFormat,
        });
        if (!sameDocument(oldRoot, newRoot)) {
          this.emitter.emit("change", {
            mode: "code",
            sourceFormat: this.currentSourceFormat,
          });
        }
      }
      this.emitter.emit("stateChange", { mode: "code", snapshot: null });
    } catch (error) {
      this.emitError(error, "mount");
      if (oldMode === "rich") {
        this.restoreRichSurface(oldRoot, hadFocus);
        this.requestedMode = "rich";
      } else {
        this.requestedMode = "rich";
      }
    }
  }

  private restoreRichSurface(root: Root, hadFocus: boolean): void {
    try {
      const surface = this.createRichSurface();
      surface.mount(this.element, root);
      this.surface = surface;
      this.mountedMode = "rich";
      this.unsubscribeSurface = this.subscribeSurface(surface, "rich");
      this.unsubscribeState = surface.onStateChange((snapshot) => {
        this.emitter.emit("stateChange", { mode: "rich", snapshot });
      });
      if (hadFocus) {
        surface.focus();
      }
    } catch (error) {
      this.emitError(error, "mount");
    }
  }

  private async transitionToRich(): Promise<void> {
    if (this.destroyed || this.requestedMode !== "rich") {
      return;
    }
    const oldSurface = this.surface;
    const oldMode = this.mountedMode;
    let source: string;
    let oldRoot: Root;
    let blockSelection: BlockSelection = { blockIndex: 0, offsetInBlock: 0 };

    if (oldSurface && oldMode === "code") {
      const code = oldSurface as CodeSurfaceInstance;
      source = code.getSource();
      try {
        oldRoot = this.parseDocument({ format: this.currentSourceFormat, value: source });
      } catch (error) {
        this.emitError(error, "parse");
        this.requestedMode = "code";
        return;
      }
      blockSelection = mapCodeSelectionToRich(
        source,
        this.currentSourceFormat,
        code.getSelection().from,
      );
    } else if (!oldSurface) {
      source =
        this.pendingSource ?? serialize(this.pendingRoot ?? EMPTY_ROOT, this.currentSourceFormat);
      try {
        oldRoot = this.parseDocument({ format: this.currentSourceFormat, value: source });
      } catch (error) {
        this.emitError(error, "parse");
        this.requestedMode = "code";
        return;
      }
    } else {
      return;
    }

    const hadFocus = this.hasFocus();
    if (oldSurface && oldMode) {
      this.options.history?.onBeforeSurfaceDestroyed?.(oldMode, oldSurface);
    }
    this.clearSurfaceSubscriptions();
    oldSurface?.destroy();
    this.surface = null;
    this.mountedMode = null;

    try {
      const rich = this.createRichSurface();
      rich.mount(this.element, oldRoot);
      rich.setBlockSelection(blockSelection);
      this.surface = rich;
      this.mountedMode = "rich";
      this.pendingSource = null;
      this.pendingRoot = oldRoot;
      this.unsubscribeSurface = this.subscribeSurface(rich, "rich");
      this.unsubscribeState = rich.onStateChange((snapshot) => {
        this.emitter.emit("stateChange", { mode: "rich", snapshot });
      });
      this.options.history?.onSurfaceMounted?.("rich", rich);
      if (hadFocus) {
        rich.focus();
      }

      const newRoot = rich.getDocumentSync();
      if (oldMode) {
        this.emitter.emit("modeChange", {
          mode: "rich",
          previousMode: oldMode,
          sourceFormat: this.currentSourceFormat,
        });
        if (!sameDocument(oldRoot, newRoot)) {
          this.emitter.emit("change", {
            mode: "rich",
            sourceFormat: this.currentSourceFormat,
          });
        }
      }
      this.emitter.emit("stateChange", {
        mode: "rich",
        snapshot: rich.getStateSnapshot(),
      });
    } catch (error) {
      this.emitError(error, "mount");
      this.requestedMode = oldMode ?? "code";
      if (oldMode === "code" && this.codeModule) {
        try {
          const code = new this.codeModule.CodeSurface({
            sourceFormat: this.currentSourceFormat,
            theme: this.currentTheme,
            ariaLabel: this.options.ariaLabel,
            debounceMs: this.options.parseDebounceMs,
            onError: (parseError) => this.emitError(parseError, "parse"),
            onWarn: (warning) => this.emitter.emit("warn", warning),
          }) as CodeSurfaceInstance;
          code.mountSource(this.element, source);
          this.surface = code;
          this.mountedMode = "code";
          this.unsubscribeSurface = this.subscribeSurface(code, "code");
        } catch (restoreError) {
          this.emitError(restoreError, "mount");
        }
      }
    }
  }

  /** Current requested/active mode. */
  get mode(): Mode {
    return this.requestedMode;
  }

  /** Current source serialization format. */
  get sourceFormat(): SourceFormat {
    return this.currentSourceFormat;
  }

  /** Command facade for toolbars and host code. */
  getCommands(): EditorCommands {
    return this.commands;
  }

  /** Switch editing mode. The last concurrent call wins. */
  async setMode(mode: Mode): Promise<void> {
    if (this.destroyed) {
      return;
    }
    if (mode === this.requestedMode && this.mountedMode === mode) {
      return;
    }
    if (mode === this.requestedMode && this.runningTransition) {
      return this.runningTransition;
    }
    this.requestedMode = mode;
    return this.ensureTransitionLoop();
  }

  /** Change the serialization format, converting code-mode text through mdast. */
  async setSourceFormat(format: SourceFormat): Promise<void> {
    if (this.destroyed || format === this.currentSourceFormat) {
      return;
    }
    if (!this.surface && this.runningTransition) {
      await this.runningTransition;
    }
    if (this.destroyed || format === this.currentSourceFormat) {
      return;
    }

    const previousFormat = this.currentSourceFormat;
    if (this.mountedMode === "code" && this.surface) {
      const code = this.surface as CodeSurfaceInstance;
      const source = code.getSource();
      let root: Root;
      try {
        root = this.parseDocument({ format: previousFormat, value: source });
      } catch (error) {
        this.emitError(error, "parse");
        return;
      }
      let converted: string;
      try {
        converted = serialize(root, format);
      } catch (error) {
        this.emitError(error, "export");
        return;
      }
      this.currentSourceFormat = format;
      code.setSource(converted);
      code.setSourceFormat(format);
      this.pendingRoot = root;
      this.emitter.emit("sourceFormatChange", {
        sourceFormat: format,
        previousSourceFormat: previousFormat,
        mode: "code",
      });
      return;
    }

    if (this.mountedMode === "rich" && this.surface) {
      this.currentSourceFormat = format;
      this.emitter.emit("sourceFormatChange", {
        sourceFormat: format,
        previousSourceFormat: previousFormat,
        mode: "rich",
      });
      return;
    }

    // Pending initial surface.
    if (this.pendingRoot) {
      try {
        this.pendingSource = serialize(this.pendingRoot, format);
      } catch (error) {
        this.emitError(error, "export");
        return;
      }
    } else if (this.pendingSource !== null) {
      try {
        const root = this.parseDocument({ format: previousFormat, value: this.pendingSource });
        this.pendingRoot = root;
        this.pendingSource = serialize(root, format);
      } catch (error) {
        this.emitError(error, "parse");
        return;
      }
    }
    this.currentSourceFormat = format;
    this.emitter.emit("sourceFormatChange", {
      sourceFormat: format,
      previousSourceFormat: previousFormat,
      mode: this.requestedMode,
    });
  }

  /** Get the current content as markdown, HTML, or mdast. */
  getValue(format: "markdown" | "html"): string;
  getValue(format: "mdast"): Root;
  getValue(format?: DocumentFormat): string | Root;
  getValue(format?: DocumentFormat): string | Root {
    const targetFormat = format ?? this.currentSourceFormat;

    if (this.mountedMode === "rich" && this.surface) {
      const root = (this.surface as RichSurface).getDocumentSync();
      if (targetFormat === "mdast") {
        return root;
      }
      return serialize(root, targetFormat);
    }

    if (this.mountedMode === "code" && this.surface) {
      const code = this.surface as CodeSurfaceInstance;
      const source = code.getSource();
      if (targetFormat === "mdast") {
        return code.getDocumentSync();
      }
      if (targetFormat === this.currentSourceFormat) {
        return source;
      }
      const root = code.getDocumentSync();
      try {
        return serialize(root, targetFormat);
      } catch (error) {
        this.emitError(error, "export");
        return "";
      }
    }

    // Surface has not mounted yet (initial code import pending).
    if (targetFormat === "mdast") {
      if (this.pendingRoot) {
        return this.pendingRoot;
      }
      if (this.pendingSource !== null) {
        try {
          return this.parseDocument({
            format: this.currentSourceFormat,
            value: this.pendingSource,
          });
        } catch (error) {
          this.emitError(error, "parse");
          return EMPTY_ROOT;
        }
      }
      return EMPTY_ROOT;
    }

    if (
      this.pendingSource !== null &&
      (this.requestedMode === "code" || this.currentSourceFormat === targetFormat)
    ) {
      if (targetFormat === this.currentSourceFormat) {
        return this.pendingSource;
      }
    }

    let root = this.pendingRoot;
    if (!root && this.pendingSource !== null) {
      try {
        root = this.parseDocument({ format: this.currentSourceFormat, value: this.pendingSource });
      } catch (error) {
        this.emitError(error, "parse");
        root = EMPTY_ROOT;
      }
    }
    try {
      return serialize(root ?? EMPTY_ROOT, targetFormat);
    } catch (error) {
      this.emitError(error, "export");
      return "";
    }
  }

  /** Replace the document programmatically without emitting `change`. */
  setValue(value: DocumentValue): void {
    if (this.destroyed) {
      return;
    }

    if (this.mountedMode === "rich" && this.surface) {
      let root: Root;
      try {
        root = this.parseDocument(value);
      } catch (error) {
        this.emitError(error, "parse");
        return;
      }
      (this.surface as RichSurface).setDocument(root);
      this.pendingRoot = root;
      return;
    }

    if (this.mountedMode === "code" && this.surface) {
      const code = this.surface as CodeSurfaceInstance;
      if (value.format === this.currentSourceFormat) {
        code.setSource(value.value);
        this.pendingSource = value.value;
        return;
      }
      if (value.format === "mdast") {
        let converted: string;
        try {
          converted = serialize(value.value, this.currentSourceFormat);
        } catch (error) {
          this.emitError(error, "export");
          return;
        }
        code.setSource(converted);
        this.pendingSource = converted;
        this.pendingRoot = value.value;
        return;
      }
      try {
        const root = this.parseDocument({ format: value.format, value: value.value });
        const converted = serialize(root, this.currentSourceFormat);
        code.setSource(converted);
        this.pendingSource = converted;
        this.pendingRoot = root;
      } catch (error) {
        this.emitError(error, "parse");
      }
      return;
    }

    // Pending initial surface.
    if (value.format === "mdast") {
      this.pendingRoot = value.value;
      try {
        this.pendingSource = serialize(value.value, this.currentSourceFormat);
      } catch (error) {
        this.emitError(error, "export");
      }
      return;
    }
    if (value.format === this.currentSourceFormat) {
      this.pendingSource = value.value;
      this.pendingRoot = null;
      return;
    }
    try {
      const root = this.parseDocument({ format: value.format, value: value.value });
      this.pendingRoot = root;
      this.pendingSource = serialize(root, this.currentSourceFormat);
    } catch (error) {
      this.emitError(error, "parse");
    }
  }

  /** Convert the current document to mdast. */
  async getDocument(): Promise<Root> {
    if (this.surface) {
      return this.surface.getDocument();
    }
    const value = this.getValue("mdast");
    return value;
  }

  /** Current toolbar snapshot, or `null` in code mode. */
  getStateSnapshot(): EditorStateSnapshot | null {
    if (this.mountedMode === "rich" && this.surface) {
      return (this.surface as RichSurface).getStateSnapshot();
    }
    return null;
  }

  /**
   * Selection in the active surface's coordinate space, or `null` when no
   * surface is mounted. Code offsets are source characters; rich positions
   * are ProseMirror document positions.
   */
  getSelection(): SelectionOffset | null {
    return this.surface?.getSelection() ?? null;
  }

  /**
   * Set the active surface's selection using the same coordinate space as
   * {@link getSelection}. Returns `false` when no surface is mounted.
   */
  setSelection(selection: SelectionOffset): boolean {
    if (!this.surface) {
      return false;
    }
    this.surface.setSelection(selection);
    return true;
  }

  /** Switch theme on the active surface. */
  setTheme(theme: "light" | "dark"): void {
    this.currentTheme = theme;
    if (this.mountedMode === "rich" && this.surface) {
      (this.surface as RichSurface).setTheme(theme);
    } else if (this.mountedMode === "code" && this.surface) {
      (this.surface as CodeSurfaceInstance).setTheme(theme);
    }
  }

  /** Subscribe to a typed editor event. */
  on<K extends keyof EditorEvents>(
    event: K,
    listener: EventListener<EditorEvents[K]>,
  ): Unsubscribe {
    return this.emitter.on(event, listener);
  }

  /** Focus the active surface. */
  focus(): void {
    this.surface?.focus();
  }

  /** Destroy the active surface and all listeners. Idempotent. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.clearSurfaceSubscriptions();
    this.surface?.destroy();
    this.surface = null;
    this.mountedMode = null;
    this.emitter.clear();
    this.pendingSource = null;
    this.pendingRoot = null;
  }
}

/**
 * Create and mount an editor.
 *
 * Initial code-mode mounting is asynchronous because the CodeMirror surface is
 * loaded lazily; await `editor.ready` if you need to know when it is mounted.
 */
export function createEditor(options: EditorOptions): Editor {
  return new Editor(options);
}
