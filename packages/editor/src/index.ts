/**
 * Core entry point for `@ark/editor`.
 *
 * Exposes the editor host, extension API, converters, rich surface and shared
 * types. CodeMirror lives behind the `@ark/editor/code` subpath and is loaded
 * lazily by the rich surface.
 *
 * @module @ark/editor
 */

export * from "./convert/index.ts";
export * from "./core/index.ts";
export * from "./rich/index.ts";
