import type {
  Editor,
  EditorCommands,
  EditorErrorEvent,
  EditorStateSnapshot,
  Mode,
  SourceFormat,
} from "@ark/editor";

import { Editor as ArkEditor } from "@ark/ui/react/components/editor";
import { useTheme } from "@ark/ui/react/hooks/use-theme";
import { Button } from "@ark/ui/react/ui/button";
import { SegmentedControl } from "@ark/ui/react/ui/segmented-control";
import { Select } from "@ark/ui/react/ui/select";
import { Tabs } from "@ark/ui/react/ui/tabs";
import { Toggle } from "@ark/ui/react/ui/toggle";
import { Toolbar } from "@ark/ui/react/ui/toolbar";
import { useCallback, useRef, useState } from "react";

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

const sampleItems = samples.map((sample) => ({ value: sample.id, label: sample.label }));

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [editor, setEditor] = useState<Editor | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const [mode, setMode] = useState<Mode>("rich");
  const [sourceFormat, setSourceFormat] = useState<SourceFormat>("markdown");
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

  const handleModeSelection = (value: string | null) => {
    if (value === "rich" || value === "code") {
      void handleModeClick(value);
    }
  };

  const handleFormatSelection = (value: string | null) => {
    if (value === "markdown" || value === "html") {
      void handleFormatClick(value);
    }
  };

  const handleSampleSelection = (value: string | null) => {
    if (value) {
      handleSampleChange(value);
    }
  };

  const handleTabSelection = (value: string | null) => {
    if (value === "markdown" || value === "html" || value === "mdast") {
      setTab(value);
    }
  };

  const outputFor = (panel: PanelTab): string => {
    if (panel === "markdown") {
      return outputs.markdown;
    }
    if (panel === "html") {
      return outputs.html;
    }
    return outputs.mdast;
  };

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col gap-3 p-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="m-0 text-xl font-semibold">ARK Playground</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Rich text, markdown and HTML over one mdast document.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl.Root
            aria-label="Editing mode"
            value={mode}
            onValueChange={handleModeSelection}
          >
            <SegmentedControl.Indicator />
            <SegmentedControl.Item value="rich">Rich</SegmentedControl.Item>
            <SegmentedControl.Item value="code">Code</SegmentedControl.Item>
          </SegmentedControl.Root>
          {mode === "code" && (
            <SegmentedControl.Root
              aria-label="Source format"
              value={sourceFormat}
              onValueChange={handleFormatSelection}
            >
              <SegmentedControl.Indicator />
              <SegmentedControl.Item value="markdown">Markdown</SegmentedControl.Item>
              <SegmentedControl.Item value="html">HTML</SegmentedControl.Item>
            </SegmentedControl.Root>
          )}
          <Button variant="outline" onClick={toggleTheme}>
            {theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          </Button>
        </div>
      </header>

      {error && (
        <div
          className="border-destructive/40 bg-destructive/10 text-foreground flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => setError(null)}>
            Dismiss
          </Button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 gap-3.5 md:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <section
          className="border-border bg-card flex min-w-0 flex-col overflow-hidden rounded-xl border"
          aria-label="Editor"
        >
          <div className="border-border bg-muted/40 flex flex-wrap items-center gap-2 border-b p-1.5">
            <Toolbar.Root aria-label="Formatting toolbar">
              <Toggle
                pressed={activeMarks.has("strong")}
                disabled={commandsDisabled}
                onPressedChange={() => runRich((commands) => commands.toggleMark("strong"))}
              >
                Bold
              </Toggle>
              <Toggle
                pressed={activeMarks.has("em")}
                disabled={commandsDisabled}
                onPressedChange={() => runRich((commands) => commands.toggleMark("em"))}
              >
                Italic
              </Toggle>
              <Toggle
                pressed={activeMarks.has("code")}
                disabled={commandsDisabled}
                onPressedChange={() => runRich((commands) => commands.toggleMark("code"))}
              >
                Inline code
              </Toggle>
              <Toggle
                pressed={activeMarks.has("link")}
                disabled={commandsDisabled}
                onPressedChange={handleLink}
              >
                Link
              </Toggle>
              <Toolbar.Separator />
              <Toggle
                pressed={activeHeadingLevel === 1}
                disabled={commandsDisabled}
                onPressedChange={() =>
                  runRich((commands) => commands.setBlockType("heading", { level: 1 }))
                }
              >
                Heading 1
              </Toggle>
              <Toggle
                pressed={activeHeadingLevel === 2}
                disabled={commandsDisabled}
                onPressedChange={() =>
                  runRich((commands) => commands.setBlockType("heading", { level: 2 }))
                }
              >
                Heading 2
              </Toggle>
              <Toggle
                pressed={activeBlock?.name === "paragraph"}
                disabled={commandsDisabled}
                onPressedChange={() => runRich((commands) => commands.setBlockType("paragraph"))}
              >
                Paragraph
              </Toggle>
              <Toggle
                pressed={ancestorNames.has("bullet_list")}
                disabled={commandsDisabled}
                onPressedChange={() => runRich((commands) => commands.wrapInList("bullet_list"))}
              >
                Bullet list
              </Toggle>
              <Toggle
                pressed={ancestorNames.has("ordered_list")}
                disabled={commandsDisabled}
                onPressedChange={() => runRich((commands) => commands.wrapInList("ordered_list"))}
              >
                Ordered list
              </Toggle>
              <Toggle
                pressed={activeBlock?.name === "code_block"}
                disabled={commandsDisabled}
                onPressedChange={() => runRich((commands) => commands.setBlockType("code_block"))}
              >
                Code block
              </Toggle>
              <Toolbar.Separator />
              <Toolbar.Button
                disabled={!editor || (richMode ? !snapshot?.canUndo : false)}
                onClick={() => runCommand((commands) => commands.undo())}
              >
                Undo
              </Toolbar.Button>
              <Toolbar.Button
                disabled={!editor || (richMode ? !snapshot?.canRedo : false)}
                onClick={() => runCommand((commands) => commands.redo())}
              >
                Redo
              </Toolbar.Button>
            </Toolbar.Root>
            <div className="ml-auto flex items-center gap-2">
              <Select.Root
                items={sampleItems}
                value={sampleId}
                onValueChange={handleSampleSelection}
              >
                <Select.Label>Sample document</Select.Label>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {samples.map((sample) => (
                    <Select.Item key={sample.id} value={sample.id}>
                      {sample.label}
                      <Select.ItemIndicator />
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </div>
          </div>
          <ArkEditor
            initial={{ format: "markdown", value: defaultSample.markdown }}
            mode="rich"
            sourceFormat="markdown"
            theme={theme}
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
          className="border-border bg-card flex min-w-0 flex-col overflow-hidden rounded-xl border"
          aria-label="Document output"
        >
          <Tabs.Root value={tab} onValueChange={handleTabSelection}>
            <Tabs.List aria-label="Output format">
              {tabs.map((item) => (
                <Tabs.Tab key={item.id} value={item.id}>
                  {item.label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
            {tabs.map((item) => (
              <Tabs.Panel
                key={item.id}
                value={item.id}
                aria-label={`Output as ${item.id}`}
                data-testid={`output-${item.id}`}
              >
                <pre className="bg-muted/30 text-foreground m-0 max-h-[70vh] min-h-80 flex-1 overflow-auto p-3 font-mono text-xs wrap-break-word whitespace-pre-wrap">
                  {outputFor(item.id)}
                </pre>
              </Tabs.Panel>
            ))}
          </Tabs.Root>
        </aside>
      </main>

      <footer className="text-muted-foreground text-right text-xs" data-testid="status-bar">
        Mode: {mode} · Source: {sourceFormat} · Last event: {lastEvent}
      </footer>
    </div>
  );
}
