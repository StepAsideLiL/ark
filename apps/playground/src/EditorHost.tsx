import type { UseEditorOptions } from "./useEditor";

import { useEditor } from "./useEditor";

/**
 * Thin React wrapper that mounts the framework-agnostic editor package.
 *
 * Keep all React/UI concerns here rather than in `@ark/editor`.
 */
export function EditorHost(props: UseEditorOptions) {
  const { containerRef } = useEditor(props);
  return (
    <div
      ref={containerRef}
      className="editor-host min-h-90 flex-1 overflow-auto [&_.ark-code-surface]:min-h-90 [&_.ark-editor]:min-h-full [&_.ark-editor_.ProseMirror]:min-h-90"
      data-testid="editor-host"
    />
  );
}
