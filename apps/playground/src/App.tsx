import type {
  Editor,
  EditorCommands,
  EditorErrorEvent,
  EditorStateSnapshot,
  Mode,
  SourceFormat,
} from "@ark/editor";
import type { ReactNode } from "react";

import { useCallback, useEffect, useRef, useState } from "react";

import { EditorHost } from "./EditorHost";
import { formatMdast } from "./output";
import { defaultSample, samples } from "./samples";

type PanelTab = "markdown" | "html" | "mdast";

interface Outputs {
  markdown: string;
  html: string;
  mdast: string;
}

const tabs: Array<{ id: PanelTab; label: string }> = [
  { id: "markdown", label: "Markdown" },
  { id: "html", label: "HTML" },
  { id: "mdast", label: "mdast JSON" },
];

interface ToolbarButtonProps {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

function ToolbarButton({
  label,
  onClick,
  active = false,
  disabled = false,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        active
          ? "border-accent bg-accent-soft text-page-fg"
          : "hover:border-card-border hover:bg-card border-transparent"
      }`}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      title={label}
      onClick={onClick}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

function segmentClass(isActive: boolean): string {
  return `cursor-pointer px-3 py-1.5 text-sm transition-colors ${
    isActive ? "bg-accent text-white" : "hover:bg-accent-soft"
  }`;
}

export function App() {
  const [editor, setEditor] = useState<Editor | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const [mode, setMode] = useState<Mode>("rich");
  const [sourceFormat, setSourceFormat] = useState<SourceFormat>("markdown");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [snapshot, setSnapshot] = useState<EditorStateSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<PanelTab>("markdown");
  const [outputs, setOutputs] = useState<Outputs>({ markdown: "", html: "", mdast: "" });
  const [sampleId, setSampleId] = useState(defaultSample.id);
  const [lastEvent, setLastEvent] = useState("initial");

  const refreshOutputs = useCallback((instance: Editor | null = editorRef.current) => {
    if (!instance) {
      return;
    }
    setOutputs({
      markdown: instance.getValue("markdown"),
      html: instance.getValue("html"),
      mdast: formatMdast(instance.getValue("mdast")),
    });
  }, []);

  const syncEditorState = useCallback((instance: Editor | null) => {
    if (!instance) {
      return;
    }
    setMode(instance.mode);
    setSourceFormat(instance.sourceFormat);
  }, []);

  const handleEditor = useCallback(
    (instance: Editor | null) => {
      editorRef.current = instance;
      setEditor(instance);
      if (instance) {
        setLastEvent("editor ready");
        syncEditorState(instance);
        setSnapshot(instance.getStateSnapshot());
        refreshOutputs(instance);
      } else {
        setSnapshot(null);
      }
    },
    [refreshOutputs, syncEditorState],
  );

  const handleSnapshot = useCallback((snapshotUpdate: EditorStateSnapshot | null) => {
    setSnapshot(snapshotUpdate);
  }, []);

  const handleError = useCallback((event: EditorErrorEvent) => {
    setError(`${event.context}: ${event.error.message}`);
    setLastEvent(`error (${event.context})`);
  }, []);

  const handleChange = useCallback(
    (event: { mode: Mode }) => {
      setLastEvent(`change (${event.mode})`);
      refreshOutputs();
    },
    [refreshOutputs],
  );

  const handleModeChange = useCallback(
    (event: { mode: Mode; sourceFormat: SourceFormat }) => {
      setMode(event.mode);
      setSourceFormat(event.sourceFormat);
      setLastEvent(`mode -> ${event.mode}`);
      refreshOutputs();
    },
    [refreshOutputs],
  );

  const handleSourceFormatChange = useCallback(
    (event: { sourceFormat: SourceFormat }) => {
      setSourceFormat(event.sourceFormat);
      setLastEvent(`source -> ${event.sourceFormat}`);
      refreshOutputs();
    },
    [refreshOutputs],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    editorRef.current?.setTheme(theme);
  }, [theme, editor]);

  const handleModeClick = async (target: Mode) => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }
    try {
      await instance.setMode(target);
    } catch (unknownError) {
      setError(unknownError instanceof Error ? unknownError.message : String(unknownError));
    }
    syncEditorState(instance);
    refreshOutputs(instance);
  };

  const handleFormatClick = async (target: SourceFormat) => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }
    try {
      await instance.setSourceFormat(target);
    } catch (unknownError) {
      setError(unknownError instanceof Error ? unknownError.message : String(unknownError));
    }
    syncEditorState(instance);
    refreshOutputs(instance);
  };

  const handleSampleChange = (nextId: string) => {
    setSampleId(nextId);
    const sample = samples.find((item) => item.id === nextId);
    const instance = editorRef.current;
    if (!sample || !instance) {
      return;
    }
    instance.setValue({ format: "markdown", value: sample.markdown });
    refreshOutputs(instance);
    setLastEvent(`sample -> ${sample.id}`);
  };

  const runCommand = (action: (commands: EditorCommands) => boolean) => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }
    action(instance.getCommands());
    refreshOutputs(instance);
  };

  const runRich = (action: (commands: EditorCommands) => boolean) => {
    if (mode !== "rich") {
      return;
    }
    runCommand(action);
  };

  const richMode = mode === "rich";
  const commandsDisabled = !editor || !richMode;
  const activeMarks = new Set(snapshot?.activeMarks ?? []);
  const activeBlock = snapshot?.activeBlock ?? null;
  const ancestorNames = new Set(snapshot?.activeAncestors.map((ancestor) => ancestor.name) ?? []);
  const activeHeadingLevel =
    activeBlock?.name === "heading" ? Number(activeBlock.attrs.level) : null;

  const handleLink = () => {
    if (!editor || !richMode) {
      return;
    }
    const url = window.prompt("Link URL", "https://example.com");
    if (!url) {
      return;
    }
    runCommand((instanceCommands) =>
      instanceCommands.toggleMark("link", { href: url, title: null }),
    );
  };

  return (
    <div className="flex min-h-screen flex-col gap-3 p-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="m-0 text-xl font-semibold">ARK Playground</h1>
          <p className="text-muted mt-1 text-sm">
            Rich text, markdown and HTML over one mdast document.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="border-card-border bg-card inline-flex overflow-hidden rounded-lg border"
            role="group"
            aria-label="Editing mode"
          >
            <button
              type="button"
              aria-pressed={mode === "rich"}
              className={segmentClass(mode === "rich")}
              onClick={() => void handleModeClick("rich")}
            >
              Rich
            </button>
            <button
              type="button"
              aria-pressed={mode === "code"}
              className={segmentClass(mode === "code")}
              onClick={() => void handleModeClick("code")}
            >
              Code
            </button>
          </div>
          {mode === "code" && (
            <div
              className="border-card-border bg-card inline-flex overflow-hidden rounded-lg border"
              role="group"
              aria-label="Source format"
            >
              <button
                type="button"
                aria-pressed={sourceFormat === "markdown"}
                className={segmentClass(sourceFormat === "markdown")}
                onClick={() => void handleFormatClick("markdown")}
              >
                Markdown
              </button>
              <button
                type="button"
                aria-pressed={sourceFormat === "html"}
                className={segmentClass(sourceFormat === "html")}
                onClick={() => void handleFormatClick("html")}
              >
                HTML
              </button>
            </div>
          )}
          <button
            type="button"
            className="border-card-border bg-card hover:bg-code cursor-pointer rounded-lg border px-3 py-1.5 text-sm"
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
            onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
          >
            {theme === "light" ? "Dark" : "Light"}
          </button>
        </div>
      </header>

      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="cursor-pointer rounded-md border border-red-400 px-2 py-1 text-xs dark:border-red-700"
            onClick={() => setError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 gap-3.5 md:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <section
          className="border-card-border bg-card flex min-w-0 flex-col overflow-hidden rounded-xl border"
          aria-label="Editor"
        >
          <div
            className="border-card-border bg-code flex flex-wrap items-center gap-1 border-b p-1.5"
            role="toolbar"
            aria-label="Formatting toolbar"
          >
            <ToolbarButton
              label="Bold"
              active={activeMarks.has("strong")}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.toggleMark("strong"))}
            >
              B
            </ToolbarButton>
            <ToolbarButton
              label="Italic"
              active={activeMarks.has("em")}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.toggleMark("em"))}
            >
              I
            </ToolbarButton>
            <ToolbarButton
              label="Inline code"
              active={activeMarks.has("code")}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.toggleMark("code"))}
            >
              {"</>"}
            </ToolbarButton>
            <ToolbarButton
              label="Link"
              active={activeMarks.has("link")}
              disabled={commandsDisabled}
              onClick={handleLink}
            >
              Link
            </ToolbarButton>
            <span className="bg-card-border mx-1 h-5 w-px" />
            <ToolbarButton
              label="Heading 1"
              active={activeHeadingLevel === 1}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.setBlockType("heading", { level: 1 }))}
            >
              H1
            </ToolbarButton>
            <ToolbarButton
              label="Heading 2"
              active={activeHeadingLevel === 2}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.setBlockType("heading", { level: 2 }))}
            >
              H2
            </ToolbarButton>
            <ToolbarButton
              label="Paragraph"
              active={activeBlock?.name === "paragraph"}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.setBlockType("paragraph"))}
            >
              P
            </ToolbarButton>
            <ToolbarButton
              label="Bullet list"
              active={ancestorNames.has("bullet_list")}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.wrapInList("bullet_list"))}
            >
              List
            </ToolbarButton>
            <ToolbarButton
              label="Ordered list"
              active={ancestorNames.has("ordered_list")}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.wrapInList("ordered_list"))}
            >
              1.
            </ToolbarButton>
            <ToolbarButton
              label="Code block"
              active={activeBlock?.name === "code_block"}
              disabled={commandsDisabled}
              onClick={() => runRich((commands) => commands.setBlockType("code_block"))}
            >
              Code block
            </ToolbarButton>
            <span className="bg-card-border mx-1 h-5 w-px" />
            <ToolbarButton
              label="Undo"
              disabled={!editor || (richMode ? !snapshot?.canUndo : false)}
              onClick={() => runCommand((commands) => commands.undo())}
            >
              Undo
            </ToolbarButton>
            <ToolbarButton
              label="Redo"
              disabled={!editor || (richMode ? !snapshot?.canRedo : false)}
              onClick={() => runCommand((commands) => commands.redo())}
            >
              Redo
            </ToolbarButton>
            <span className="flex-1" />
            <label className="text-muted flex items-center gap-2 text-xs">
              Sample
              <select
                className="border-card-border bg-card text-page-fg max-w-45 rounded-md border px-3 py-1.5 text-xs"
                aria-label="Sample document"
                value={sampleId}
                onChange={(event) => handleSampleChange(event.target.value)}
              >
                {samples.map((sample) => (
                  <option key={sample.id} value={sample.id}>
                    {sample.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <EditorHost
            initial={{ format: "markdown", value: defaultSample.markdown }}
            mode="rich"
            sourceFormat="markdown"
            theme="light"
            ariaLabel="Playground editor"
            onEditor={handleEditor}
            onSnapshot={handleSnapshot}
            onError={handleError}
            onChange={handleChange}
            onModeChange={handleModeChange}
            onSourceFormatChange={handleSourceFormatChange}
          />
        </section>

        <aside
          className="border-card-border bg-card flex min-w-0 flex-col overflow-hidden rounded-xl border"
          aria-label="Document output"
        >
          <div
            className="border-card-border bg-code flex border-b"
            role="tablist"
            aria-label="Output format"
          >
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={`flex-1 cursor-pointer border-b-2 px-3 py-2 text-xs transition-colors ${
                  tab === item.id
                    ? "border-accent text-page-fg font-semibold"
                    : "text-muted hover:text-page-fg border-transparent"
                }`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <pre
            className="bg-code text-page-fg m-0 max-h-[70vh] min-h-80 flex-1 overflow-auto p-3 font-mono text-xs wrap-break-word whitespace-pre-wrap"
            role="tabpanel"
            aria-label={`Output as ${tab}`}
            data-testid={`output-${tab}`}
          >
            {tab === "markdown" ? outputs.markdown : tab === "html" ? outputs.html : outputs.mdast}
          </pre>
        </aside>
      </main>

      <footer className="text-muted text-right text-xs" data-testid="status-bar">
        Mode: {mode} · Source: {sourceFormat} · Last event: {lastEvent}
      </footer>
    </div>
  );
}
