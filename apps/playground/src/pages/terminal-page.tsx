import type { PlaygroundPage } from "../routes";
import type { TerminalLine, TerminalTone } from "../terminal/commands";
import type { Editor, EditorChangeEvent, EditorErrorEvent } from "@ark/editor";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from "react";

import { Editor as ArkEditor } from "@ark/ui/react/components/editor";
import { useCallback, useEffect, useRef, useState } from "react";

import { PageShell } from "../components/page-shell";
import { routeForPage } from "../routes";
import {
  completeInput,
  executeCommand,
  formatPromptCwd,
  HOME_DIR,
  HOST_NAME,
  USER_NAME,
} from "../terminal/commands";

interface TerminalEntry {
  id: number;
  command: string;
  cwd: string;
  lines: TerminalLine[];
  cancelled: boolean;
}

export interface TerminalPageProps {
  onNavigate: (page: PlaygroundPage) => void;
}

const toneClasses: Record<TerminalTone, string> = {
  default: "text-[#eeeeec]",
  muted: "text-[#c4b4c0]",
  green: "text-[#8ae234]",
  blue: "text-[#729fcf]",
  dir: "font-semibold text-[#8fb8f0]",
  orange: "text-[#f37329]",
  yellow: "text-[#fce94f]",
  error: "text-[#ff8a80]",
  cyan: "text-[#5fe3e3]",
  purple: "text-[#c397bf]",
  bold: "font-semibold text-white",
};

const terminalInputClassName = [
  "h-6 min-h-0! flex-none overflow-hidden",
  "[&_.ark-code-surface]:h-6! [&_.ark-code-surface]:min-h-0! [&_.ark-code-surface]:bg-transparent!",
  "[&_.ark-editor]:min-h-0! [&_.ark-editor]:bg-transparent!",
  "[&_.cm-editor]:h-6! [&_.cm-editor]:bg-transparent! [&_.cm-editor]:text-[#f6f5f4]!",
  "[&_.cm-editor.cm-focused]:outline-none!",
  "[&_.cm-scroller]:overflow-hidden! [&_.cm-scroller]:font-mono! [&_.cm-scroller]:leading-6!",
  "[&_.cm-gutters]:hidden!",
  "[&_.cm-content]:min-h-0! [&_.cm-content]:p-0! [&_.cm-content]:font-mono! [&_.cm-content]:leading-6! [&_.cm-content]:text-[#f6f5f4]! [&_.cm-content]:caret-[#f6f5f4]!",
  "[&_.cm-line]:px-0! [&_.cm-line]:py-0! [&_.cm-line]:leading-6!",
  "[&_.cm-line_*]:text-[#f6f5f4]!",
  "[&_.cm-activeLine]:bg-transparent!",
  "[&_.cm-cursor]:border-l-[#f6f5f4]!",
  "[&_.cm-selectionBackground]:bg-[#c9a7c166]!",
].join(" ");

function formatLoginTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).format(date);
}

function Prompt({ cwd }: { cwd: string }) {
  return (
    <span className="shrink-0 whitespace-pre">
      <span className="font-semibold text-[#8ae234]">
        {USER_NAME}@{HOST_NAME}
      </span>
      <span className="text-[#eeeeec]">:</span>
      <span className="font-semibold text-[#729fcf]">{formatPromptCwd(cwd)}</span>
      <span className="text-[#eeeeec]">$ </span>
    </span>
  );
}

function OutputLines({ lines }: { lines: TerminalLine[] }) {
  return (
    <>
      {lines.map((line, lineIndex) => (
        <div key={lineIndex} className="min-w-0 break-words whitespace-pre-wrap">
          {line.length === 0
            ? "\u00a0"
            : line.map((part, partIndex) => (
                <span key={partIndex} className={part.tone ? toneClasses[part.tone] : undefined}>
                  {part.text}
                </span>
              ))}
        </div>
      ))}
    </>
  );
}

function WelcomeBanner({ loginTime }: { loginTime: string }) {
  return (
    <div className="mb-5 text-[#eeeeec]">
      <p className="m-0">
        Welcome to <span className="font-semibold text-[#f37329]">Ubuntu 24.04 LTS</span> (GNU/Linux
        6.8.0-ark x86_64)
      </p>
      <p className="m-0 mt-3">
        <span className="text-[#f37329]"> * </span>
        Documentation:{" "}
        <a
          href="https://help.ubuntu.com"
          target="_blank"
          rel="noreferrer"
          className="text-[#8fb8f0] underline decoration-[#8fb8f0]/50 underline-offset-2 hover:text-[#b7d2f6]"
        >
          help.ubuntu.com
        </a>
      </p>
      <p className="m-0">
        <span className="text-[#f37329]"> * </span>
        ARK Playground: type <span className="text-[#8ae234]">help</span> to explore this terminal
      </p>

      <div className="mt-3 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        <p className="m-0">
          <span className="text-[#c4b4c0]">System load:</span> 0.00
        </p>
        <p className="m-0">
          <span className="text-[#c4b4c0]">Processes:</span> 42
        </p>
        <p className="m-0">
          <span className="text-[#c4b4c0]">Usage of /:</span> 12.4% of 100GB
        </p>
        <p className="m-0">
          <span className="text-[#c4b4c0]">Users logged in:</span> 1
        </p>
        <p className="m-0">
          <span className="text-[#c4b4c0]">Memory usage:</span> 18%
        </p>
        <p className="m-0">
          <span className="text-[#c4b4c0]">IPv4 address:</span> 127.0.0.1
        </p>
        <p className="m-0">
          <span className="text-[#c4b4c0]">Swap usage:</span> 0%
        </p>
        <p className="m-0">
          <span className="text-[#c4b4c0]">Editor engine:</span> @ark/editor
        </p>
      </div>

      <p className="mt-3 mb-0 text-[#c4b4c0]">Last login: {loginTime} from 127.0.0.1</p>
      <p className="mt-3 mb-0 text-[#d8c8d5]">
        Type <span className="text-[#8ae234]">help</span> for commands,{" "}
        <span className="text-[#8ae234]">open editor</span> for the rich editor, or{" "}
        <span className="text-[#8ae234]">neofetch</span> for system info.
      </p>
    </div>
  );
}

function WindowControls() {
  return (
    <div aria-hidden="true" className="flex items-center gap-2">
      <span className="flex size-5 items-center justify-center rounded-full bg-[#6f6876] text-[#211c27]">
        <span className="block h-[2px] w-2 rounded-full bg-current" />
      </span>
      <span className="flex size-5 items-center justify-center rounded-full bg-[#6f6876] text-[#211c27]">
        <span className="block size-2 rounded-[1px] border-[1.5px] border-current" />
      </span>
      <span className="flex size-5 items-center justify-center rounded-full bg-[#f37329] text-[#2a0f05]">
        <span className="mb-0.5 block text-sm leading-none font-bold">×</span>
      </span>
    </div>
  );
}

export function TerminalPage({ onNavigate }: TerminalPageProps) {
  const route = routeForPage("terminal");
  const [cwd, setCwd] = useState(HOME_DIR);
  const [previousCwd, setPreviousCwd] = useState(HOME_DIR);
  const [entries, setEntries] = useState<TerminalEntry[]>([]);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [cleared, setCleared] = useState(false);
  const [completionHint, setCompletionHint] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [loginTime, setLoginTime] = useState("");

  const editorRef = useRef<Editor | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const entryIdRef = useRef(0);
  const historyIndexRef = useRef<number | null>(null);
  const draftRef = useRef("");
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLoginTime(formatLoginTime(new Date()));
  }, []);

  useEffect(
    () => () => {
      if (navigateTimerRef.current !== null) {
        clearTimeout(navigateTimerRef.current);
        navigateTimerRef.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    const element = scrollRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [entries, completionHint, cwd, cleared, editorError]);

  const handleEditor = useCallback((instance: Editor | null) => {
    editorRef.current = instance;
    if (!instance) {
      return;
    }
    void instance.ready.then(() => {
      if (editorRef.current === instance) {
        instance.focus();
      }
      return undefined;
    });
  }, []);

  const setInput = useCallback((value: string) => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }
    instance.setValue({ format: "markdown", value });
    instance.setSelection({ from: value.length, to: value.length });
  }, []);

  const pushEntry = useCallback((entry: Omit<TerminalEntry, "id">) => {
    entryIdRef.current += 1;
    const id = entryIdRef.current;
    setEntries((current) => [...current, { ...entry, id }]);
  }, []);

  const clearScrollback = useCallback(() => {
    setEntries([]);
    setCleared(true);
    setCompletionHint(null);
    setEditorError(null);
  }, []);

  const handleChange = useCallback((_event: EditorChangeEvent) => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }
    const value = instance.getValue("markdown");
    if (/[\r\n]/.test(value)) {
      const singleLine = value.replace(/[\r\n]+/g, " ");
      instance.setValue({ format: "markdown", value: singleLine });
      instance.setSelection({ from: singleLine.length, to: singleLine.length });
      instance.focus();
    }
    historyIndexRef.current = null;
    setCompletionHint(null);
    setEditorError(null);
  }, []);

  const handleEditorError = useCallback((event: EditorErrorEvent) => {
    setEditorError(`${event.context}: ${event.error.message}`);
  }, []);

  const focusEditor = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
      return;
    }
    editorRef.current?.focus();
  };

  const submit = () => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }

    const command = instance
      .getValue("markdown")
      .replace(/[\r\n]+/g, " ")
      .trim();

    setCompletionHint(null);
    setEditorError(null);
    historyIndexRef.current = null;
    draftRef.current = "";
    setInput("");
    instance.focus();

    if (!command) {
      pushEntry({ command: "", cwd, lines: [], cancelled: false });
      return;
    }

    const nextHistory = [...commandHistory, command];
    const outcome = executeCommand(command, {
      cwd,
      previousCwd,
      history: nextHistory,
      now: new Date(),
    });

    setCommandHistory(nextHistory);
    setPreviousCwd(outcome.previousCwd ?? previousCwd);
    setCwd(outcome.cwd ?? cwd);

    if (outcome.clear) {
      clearScrollback();
    } else {
      pushEntry({ command, cwd, lines: outcome.lines, cancelled: false });
    }

    if (outcome.navigateTo === "editor") {
      if (navigateTimerRef.current !== null) {
        clearTimeout(navigateTimerRef.current);
      }
      navigateTimerRef.current = setTimeout(() => {
        navigateTimerRef.current = null;
        onNavigate(outcome.navigateTo ?? "editor");
      }, 450);
    }
  };

  const cancelInput = () => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }
    const command = instance.getValue("markdown").replace(/[\r\n]+/g, " ");
    setInput("");
    setCompletionHint(null);
    setEditorError(null);
    historyIndexRef.current = null;
    draftRef.current = "";
    pushEntry({ command, cwd, lines: [], cancelled: true });
    instance.focus();
  };

  const complete = () => {
    const instance = editorRef.current;
    if (!instance) {
      return;
    }
    const value = instance.getValue("markdown").replace(/[\r\n]+/g, " ");
    const result = completeInput(value, cwd);
    if (result.matches.length === 0) {
      setCompletionHint(null);
      return;
    }
    if (result.value !== value) {
      setInput(result.value);
    }
    setCompletionHint(result.matches.length > 1 ? result.matches.join("  ") : null);
  };

  const navigateHistory = (direction: -1 | 1) => {
    const instance = editorRef.current;
    if (!instance || commandHistory.length === 0) {
      return;
    }

    const currentIndex = historyIndexRef.current;
    if (direction === -1) {
      if (currentIndex === null) {
        draftRef.current = instance.getValue("markdown").replace(/[\r\n]+/g, " ");
      }
      const nextIndex =
        currentIndex === null ? commandHistory.length - 1 : Math.max(0, currentIndex - 1);
      historyIndexRef.current = nextIndex;
      setInput(commandHistory[nextIndex] ?? "");
      setCompletionHint(null);
      return;
    }

    if (currentIndex === null) {
      return;
    }
    if (currentIndex >= commandHistory.length - 1) {
      historyIndexRef.current = null;
      setInput(draftRef.current);
      setCompletionHint(null);
      return;
    }
    const nextIndex = currentIndex + 1;
    historyIndexRef.current = nextIndex;
    setInput(commandHistory[nextIndex] ?? "");
    setCompletionHint(null);
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!editorRef.current || event.nativeEvent.isComposing) {
      return;
    }

    if (event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
      switch (event.key.toLowerCase()) {
        case "c":
          event.preventDefault();
          event.stopPropagation();
          cancelInput();
          return;
        case "l":
          event.preventDefault();
          event.stopPropagation();
          clearScrollback();
          return;
        case "u":
          event.preventDefault();
          event.stopPropagation();
          setInput("");
          setCompletionHint(null);
          historyIndexRef.current = null;
          return;
        default:
          return;
      }
    }

    if (event.altKey || event.metaKey) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      submit();
      return;
    }

    if ((event.key === "ArrowUp" || event.key === "ArrowDown") && !event.shiftKey) {
      event.preventDefault();
      event.stopPropagation();
      navigateHistory(event.key === "ArrowUp" ? -1 : 1);
      return;
    }

    if (event.key === "Tab" && !event.shiftKey) {
      event.preventDefault();
      event.stopPropagation();
      complete();
    }
  };

  const handleSurfaceClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    if (target.closest("a, button, input, [data-testid='terminal-input-shell']")) {
      return;
    }
    focusEditor();
  };

  const promptCwd = formatPromptCwd(cwd);

  return (
    <PageShell
      breadcrumb={`${route.package} / ${route.label}`}
      title={route.title}
      description="An Ubuntu-inspired shell whose command line is an @ark/editor code surface."
    >
      <section
        aria-label="Ubuntu terminal"
        className="border-border flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border bg-[#300a24] shadow-sm"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-black/35 bg-[#3d3846] pr-3 select-none">
          <div className="flex h-full min-w-0 items-center">
            <div className="flex h-full min-w-0 items-center gap-2 border-r border-black/25 bg-[#4c4654] px-3 sm:px-4">
              <span className="font-mono text-[11px] font-bold text-[#f37329]">&gt;_</span>
              <span className="max-w-36 truncate text-[13px] font-medium text-[#f6f5f4] sm:max-w-56">
                {USER_NAME}@{HOST_NAME}: {promptCwd}
              </span>
            </div>
            <span
              aria-hidden="true"
              className="ml-1 flex h-full items-center px-2 text-xl leading-none font-light text-[#cfc7d5]"
            >
              +
            </span>
          </div>
          <WindowControls />
        </div>

        <div
          ref={scrollRef}
          data-testid="terminal-scrollback"
          onClick={handleSurfaceClick}
          className="min-h-72 flex-1 scrollbar-thin [scrollbar-color:#7c6576_#300a24] overflow-auto bg-[#300a24] p-4 font-mono text-[12px] leading-6 text-[#eeeeec] selection:bg-[#c9a7c180] selection:text-white sm:p-5 sm:text-[13px] md:text-sm"
        >
          {!cleared && <WelcomeBanner loginTime={loginTime} />}

          <div aria-live="polite">
            {entries.map((entry) => (
              <div key={entry.id} className="min-w-0">
                <div className="min-w-0 break-words whitespace-pre-wrap">
                  <Prompt cwd={entry.cwd} />
                  <span>{entry.command}</span>
                  {entry.cancelled && <span className="text-[#f6a821]">^C</span>}
                </div>
                <OutputLines lines={entry.lines} />
              </div>
            ))}
          </div>

          {completionHint && (
            <div className="break-words whitespace-pre-wrap text-[#8fb8f0]">{completionHint}</div>
          )}
          {editorError && (
            <div className="break-words whitespace-pre-wrap text-[#ff8a80]">{editorError}</div>
          )}

          <div className="flex items-start">
            <Prompt cwd={cwd} />
            <div
              data-testid="terminal-input-shell"
              onKeyDownCapture={handleInputKeyDown}
              className="min-w-0 flex-1"
            >
              <ArkEditor
                initial={{ format: "markdown", value: "" }}
                mode="code"
                sourceFormat="markdown"
                theme="dark"
                ariaLabel="Terminal command input"
                onEditor={handleEditor}
                onChange={handleChange}
                onError={handleEditorError}
                testId="terminal-input-host"
                className={terminalInputClassName}
              />
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}

export default TerminalPage;
