import type {
  DocumentValue,
  Editor,
  EditorChangeEvent,
  EditorErrorEvent,
  EditorModeChangeEvent,
  EditorSourceFormatChangeEvent,
  EditorStateSnapshot,
  Mode,
  SourceFormat,
} from "@ark/editor";
import type { RefObject } from "react";

import { createEditor } from "@ark/editor";
import { starterKit } from "@ark/editor/extensions";
import { useEffect, useRef, useState } from "react";

/** Options and callbacks accepted by {@link useEditor} and `EditorHost`. */
export interface UseEditorOptions {
  initial: DocumentValue;
  mode?: Mode;
  sourceFormat?: SourceFormat;
  theme?: "light" | "dark";
  ariaLabel?: string;
  onEditor?: (editor: Editor | null) => void;
  onSnapshot?: (snapshot: EditorStateSnapshot | null) => void;
  onError?: (event: EditorErrorEvent) => void;
  onChange?: (event: EditorChangeEvent) => void;
  onModeChange?: (event: EditorModeChangeEvent) => void;
  onSourceFormatChange?: (event: EditorSourceFormatChangeEvent) => void;
}

export interface UseEditorResult {
  containerRef: RefObject<HTMLDivElement | null>;
  editor: Editor | null;
}

/**
 * React hook that owns one editor instance for the lifetime of the component.
 *
 * Safe under React StrictMode double-invocation: the cleanup destroys the
 * previous instance before the replacement mounts.
 */
export function useEditor(options: UseEditorOptions): UseEditorResult {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const current = optionsRef.current;
    const instance = createEditor({
      element: container,
      extensions: starterKit(),
      initial: current.initial,
      mode: current.mode,
      sourceFormat: current.sourceFormat,
      theme: current.theme,
      ariaLabel: current.ariaLabel ?? "ARK editor",
    });

    let disposed = false;
    const unsubscribers = [
      instance.on("stateChange", (event) => {
        if (!disposed) {
          optionsRef.current.onSnapshot?.(event.snapshot);
        }
      }),
      instance.on("error", (event) => {
        if (!disposed) {
          optionsRef.current.onError?.(event);
        }
      }),
      instance.on("change", (event) => {
        if (!disposed) {
          optionsRef.current.onChange?.(event);
        }
      }),
      instance.on("modeChange", (event) => {
        if (!disposed) {
          optionsRef.current.onModeChange?.(event);
        }
      }),
      instance.on("sourceFormatChange", (event) => {
        if (!disposed) {
          optionsRef.current.onSourceFormatChange?.(event);
        }
      }),
    ];

    setEditor(instance);
    optionsRef.current.onEditor?.(instance);
    optionsRef.current.onSnapshot?.(instance.getStateSnapshot());

    return () => {
      disposed = true;
      for (const unsubscribe of unsubscribers) {
        unsubscribe();
      }
      optionsRef.current.onEditor?.(null);
      instance.destroy();
      setEditor(null);
    };
  }, []);

  return { containerRef, editor };
}
