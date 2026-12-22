import type { BlockSelection, SelectionOffset, Unsubscribe } from "./types.ts";
import type { Root } from "mdast";

/** Payload passed to {@link EditorSurface.onChange} listeners. */
export interface SurfaceChangeEvent {
  /** Whether the document content was changed by a user edit. */
  docChanged: boolean;
  /** Selection at the time of the change. */
  selection: SelectionOffset;
}

/**
 * Common contract implemented by every editing surface.
 *
 * The host (`Editor`) interacts with ProseMirror and CodeMirror exclusively
 * through this interface.
 */
export interface EditorSurface {
  /**
   * Mount the surface into `element` with the given canonical document.
   *
   * Implementations must render inside their own wrapper element and must not
   * leave stale DOM or listeners behind after {@link destroy}.
   */
  mount(element: HTMLElement, doc: Root): void;

  /**
   * Return the current document as mdast.
   *
   * Code surfaces debounce parsing; implementations must never reject because
   * of invalid source text in the editor.
   */
  getDocument(): Promise<Root>;

  /**
   * Replace the document programmatically.
   *
   * Must not emit a `change` event and must reset surface-local history.
   */
  setDocument(doc: Root): void;

  /**
   * Return the current selection.
   *
   * Rich surfaces return ProseMirror positions; code surfaces return text
   * offsets into the source string.
   */
  getSelection(): SelectionOffset;

  /** Set the selection using the same coordinate space as {@link getSelection}. */
  setSelection(selection: SelectionOffset): void;

  /**
   * Subscribe to user edits.
   *
   * Programmatic changes via {@link setDocument} never invoke the callback.
   */
  onChange(callback: (event: SurfaceChangeEvent) => void): Unsubscribe;

  /** Move keyboard focus into the surface. */
  focus(): void;

  /** Tear down the view, listeners, timers and DOM owned by the surface. */
  destroy(): void;
}

/** Optional extra surface capabilities used by mode switching. */
export interface SurfaceExtras {
  /**
   * Approximate top-level block selection for cross-mode mapping.
   *
   * Only meaningful for rich surfaces.
   */
  getBlockSelection?(): BlockSelection;
}
