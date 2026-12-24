/**
 * Core entry point for `@ark/editor`.
 *
 * Exposes only the host API and shared types consumed by applications.
 * Internal modules (converter engines, format IO, extension resolution and
 * the rich surface) are not re-exported from the root entry point.
 *
 * @module @ark/editor
 */

export {
  createEditor,
  Editor,
  EditorCommands,
  type EditorChangeEvent,
  type EditorErrorEvent,
  type EditorModeChangeEvent,
  type EditorSourceFormatChangeEvent,
} from "./core/Editor.ts";
export type { Root } from "./core/converters.ts";
export type { DocumentValue, Mode, SelectionOffset, SourceFormat } from "./core/types.ts";
export type { EditorStateSnapshot } from "./rich/RichSurface.ts";
