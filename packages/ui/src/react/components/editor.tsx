"use client";

import type { UseEditorOptions } from "../hooks/use-editor.ts";

import { useEditor } from "../hooks/use-editor.ts";
import { cva } from "../libs/cn.ts";

const editorHost = cva({
  base: "editor-host min-h-90 flex-1 overflow-auto [&_.ark-code-surface]:min-h-90 [&_.ark-editor]:min-h-full [&_.ark-editor_.ProseMirror]:min-h-90",
});

export interface EditorProps extends UseEditorOptions {
  className?: string;
  testId?: string;
}

export function Editor({ className, testId = "editor-host", ...options }: EditorProps) {
  const { containerRef } = useEditor(options);

  return <div ref={containerRef} className={editorHost({ className })} data-testid={testId} />;
}

export default Editor;
