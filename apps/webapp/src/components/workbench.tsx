"use client";

import type { NoteDraft, ShapeDraft } from "../lib/drafts.ts";
import type { OutputLogState } from "../lib/output-log.ts";
import type {
  ActivityView,
  EditorTabRef,
  LayoutState,
  WorkspaceUiState,
} from "../lib/persistence.ts";
import type {
  ArkClient,
  Note,
  Shape,
  ShapeInput,
  ValidationIssue,
  WorkspaceEntry,
  WorkspaceRegistry,
} from "@ark/core";

import { Button } from "@ark/ui/react/ui/button";
import { Input } from "@ark/ui/react/ui/input";
import { Resizable } from "@ark/ui/react/ui/resizable";
import { Select } from "@ark/ui/react/ui/select";
import { Tabs } from "@ark/ui/react/ui/tabs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { shapeDraftFromShape } from "../lib/drafts.ts";
import {
  buildFieldsPayload,
  countWords,
  errorCode,
  errorMessage,
  extractIssues,
  makeSnippet,
} from "../lib/note-fields.ts";
import { OUTPUT_LOG_LIMIT } from "../lib/output-log.ts";
import {
  DEFAULT_LAYOUT,
  DEFAULT_WORKSPACE_UI,
  readLayout,
  readWorkspaceUi,
  reconcileTabs,
  tabId,
  writeLayout,
  writeWorkspaceUi,
} from "../lib/persistence.ts";
import { workspacePath } from "../lib/routing.ts";
import {
  ConfirmDialog,
  CreateNoteDialog,
  CreateShapeDialog,
  CreateWorkspaceDialog,
  UnsavedChangesDialog,
  WorkspaceManagerDialog,
} from "./dialogs.tsx";
import { NoteEditor, ShapeEditor } from "./editors.tsx";
import {
  CloseIcon,
  MoonIcon,
  NotesIcon,
  PanelIcon,
  PlusIcon,
  SearchIcon,
  ShapesIcon,
  SidebarRightIcon,
  SunIcon,
  TrashIcon,
} from "./icons.tsx";

type PendingDirtyAction =
  | { kind: "close-tab"; tabId: string }
  | { kind: "switch-workspace"; workspaceId: string };

export type ConnectionState = "connecting" | "connected" | "error";

interface WorkbenchProps {
  workspace: WorkspaceEntry;
  registry: WorkspaceRegistry;
  client: ArkClient;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  output: OutputLogState;
  connection: ConnectionState;
  reportOutput: (kind: "info" | "error", message: string) => void;
  clearOutput: () => void;
  onNavigate: (pathname: string) => void;
  onRegistryUpdated: (registry: WorkspaceRegistry) => void;
}

function sortNotes(notes: Note[]): Note[] {
  return notes.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function errorText(error: unknown): string {
  return (
    extractIssues(error)
      .map((issue) => issue.message)
      .join("; ") || errorMessage(error)
  );
}

function viewTitle(view: ActivityView): string {
  if (view === "shapes") {
    return "Shapes";
  }
  if (view === "search") {
    return "Search";
  }
  return "Notes";
}

export function Workbench({
  workspace,
  registry,
  client,
  theme,
  onToggleTheme,
  output,
  connection,
  reportOutput,
  clearOutput,
  onNavigate,
  onRegistryUpdated,
}: WorkbenchProps) {
  const workspaceId = workspace.id;

  const [shapes, setShapes] = useState<Shape[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [layout, setLayout] = useState<LayoutState>(DEFAULT_LAYOUT);
  const [layoutReady, setLayoutReady] = useState(false);
  const [uiState, setUiState] = useState<WorkspaceUiState>(() => ({
    ...DEFAULT_WORKSPACE_UI,
    tabs: [],
  }));
  const [uiReady, setUiReady] = useState(false);

  const [noteDrafts, setNoteDrafts] = useState<Record<string, NoteDraft>>({});
  const [shapeDrafts, setShapeDrafts] = useState<Record<string, ShapeDraft>>({});
  const [tabIssues, setTabIssues] = useState<Record<string, ValidationIssue[]>>({});
  const [inspectorError, setInspectorError] = useState<string | null>(null);

  const [shapeFilter, setShapeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Note[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [panelTab, setPanelTab] = useState<"problems" | "output">("problems");
  const [createNoteOpen, setCreateNoteOpen] = useState(false);
  const [createShapeOpen, setCreateShapeOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "note"; id: string; label: string }
    | { kind: "shape"; key: string; label: string }
    | null
  >(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [destructivePending, setDestructivePending] = useState<{
    key: string;
    input: ShapeInput;
  } | null>(null);
  const [destructiveBusy, setDestructiveBusy] = useState(false);
  const [unsavedAction, setUnsavedAction] = useState<PendingDirtyAction | null>(null);
  const [unsavedBusy, setUnsavedBusy] = useState(false);
  const [unsavedError, setUnsavedError] = useState<string | null>(null);

  const loadSequence = useRef(0);

  useEffect(() => {
    const stored = readLayout();
    setLayout(stored);
    setLayoutReady(true);
  }, []);

  useEffect(() => {
    if (layoutReady) {
      writeLayout(layout);
    }
  }, [layout, layoutReady]);

  const loadData = useCallback(async () => {
    const sequence = loadSequence.current + 1;
    loadSequence.current = sequence;
    setLoading(true);
    setLoadError(null);
    try {
      const [shapeResult, noteResult] = await Promise.all([
        client.shape.list({ workspaceId }),
        client.note.query({ workspaceId, sort: "updatedAt", order: "desc", limit: 100_000 }),
      ]);
      if (sequence !== loadSequence.current) {
        return;
      }
      setShapes(shapeResult.shapes);
      setNotes(sortNotes(noteResult.items));
      const noteIds = new Set(noteResult.items.map((note) => note.id));
      const shapeKeys = new Set(shapeResult.shapes.map((shape) => shape.key));
      setUiState((previous) => reconcileTabs(previous, noteIds, shapeKeys));
    } catch (caught) {
      if (sequence === loadSequence.current) {
        const message = errorText(caught);
        setLoadError(message);
        reportOutput("error", `Load Workspace failed: ${message}`);
      }
    } finally {
      if (sequence === loadSequence.current) {
        setLoading(false);
      }
    }
  }, [client, workspaceId, reportOutput]);

  useEffect(() => {
    setShapes([]);
    setNotes([]);
    setNoteDrafts({});
    setShapeDrafts({});
    setTabIssues({});
    setInspectorError(null);
    setShapeFilter("all");
    setSearchQuery("");
    setSearchResults([]);
    setSearchTotal(0);
    setSearchError(null);
    setUiState(readWorkspaceUi(workspaceId));
    setUiReady(true);
    void loadData();
  }, [workspaceId, loadData]);

  useEffect(() => {
    if (uiReady) {
      writeWorkspaceUi(workspaceId, uiState);
    }
  }, [uiState, workspaceId, uiReady]);

  const shapeByKey = useCallback(
    (key: string) => shapes.find((shape) => shape.key === key),
    [shapes],
  );

  useEffect(() => {
    const activeTab = uiState.tabs.find((tab) => tabId(tab) === uiState.activeTabId);
    if (!activeTab) {
      return;
    }
    if (activeTab.kind === "note") {
      if (noteDrafts[activeTab.id]) {
        return;
      }
      const note = notes.find((item) => item.id === activeTab.id);
      if (note) {
        const draft = {
          title: note.title,
          body: note.body,
          fields: {},
          dirty: false,
          saveState: "saved" as const,
        };
        const shape = shapes.find((item) => item.key === note.shapeKey);
        setNoteDrafts((previous) => ({
          ...previous,
          [activeTab.id]: {
            ...draft,
            fields: shape
              ? Object.fromEntries(shape.fields.map((field) => [field.key, note.fields[field.key]]))
              : {},
          },
        }));
      }
    } else if (!shapeDrafts[activeTab.key]) {
      const shape = shapes.find((item) => item.key === activeTab.key);
      if (shape) {
        setShapeDrafts((previous) => ({
          ...previous,
          [activeTab.key]: shapeDraftFromShape(shape),
        }));
      }
    }
  }, [uiState.activeTabId, uiState.tabs, notes, shapes, noteDrafts, shapeDrafts]);

  const openTab = useCallback((tab: EditorTabRef) => {
    const id = tabId(tab);
    setUiState((previous) => {
      const exists = previous.tabs.some((item) => tabId(item) === id);
      return {
        ...previous,
        tabs: exists ? previous.tabs : [...previous.tabs, tab],
        activeTabId: id,
      };
    });
  }, []);

  const removeTabNow = useCallback((targetTabId: string) => {
    setUiState((previous) => {
      const index = previous.tabs.findIndex((tab) => tabId(tab) === targetTabId);
      const tabs = previous.tabs.filter((tab) => tabId(tab) !== targetTabId);
      let activeTabId = previous.activeTabId;
      if (activeTabId === targetTabId) {
        const next = tabs[Math.min(index, tabs.length - 1)] ?? tabs[0];
        activeTabId = next ? tabId(next) : null;
      }
      return { ...previous, tabs, activeTabId };
    });
    setTabIssues((previous) => {
      const next = { ...previous };
      delete next[targetTabId];
      return next;
    });
    setNoteDrafts((previous) => {
      if (!targetTabId.startsWith("note:")) {
        return previous;
      }
      const next = { ...previous };
      delete next[targetTabId.slice("note:".length)];
      return next;
    });
    setShapeDrafts((previous) => {
      if (!targetTabId.startsWith("shape:")) {
        return previous;
      }
      const next = { ...previous };
      delete next[targetTabId.slice("shape:".length)];
      return next;
    });
  }, []);

  const openNote = useCallback(
    (note: Note) => {
      setNotes((previous) =>
        previous.some((item) => item.id === note.id) ? previous : sortNotes([note, ...previous]),
      );
      openTab({ kind: "note", id: note.id });
    },
    [openTab],
  );

  const isDirtyTab = useCallback(
    (targetTabId: string): boolean => {
      if (targetTabId.startsWith("note:")) {
        return noteDrafts[targetTabId.slice("note:".length)]?.dirty ?? false;
      }
      if (targetTabId.startsWith("shape:")) {
        return shapeDrafts[targetTabId.slice("shape:".length)]?.dirty ?? false;
      }
      return false;
    },
    [noteDrafts, shapeDrafts],
  );

  const saveNote = useCallback(
    async (noteId: string): Promise<boolean> => {
      const note = notes.find((item) => item.id === noteId);
      const draft = noteDrafts[noteId];
      if (!note || !draft) {
        return false;
      }
      const shape = shapeByKey(note.shapeKey);
      if (!shape) {
        return false;
      }
      setNoteDrafts((previous) =>
        previous[noteId]
          ? { ...previous, [noteId]: { ...previous[noteId], saveState: "saving" } }
          : previous,
      );
      try {
        const result = await client.note.update({
          workspaceId,
          id: noteId,
          patch: {
            title: draft.title,
            body: draft.body,
            fields: buildFieldsPayload(shape, draft.fields),
          },
        });
        setNotes((previous) =>
          sortNotes(previous.map((item) => (item.id === noteId ? result.note : item))),
        );
        setNoteDrafts((previous) => ({
          ...previous,
          [noteId]: {
            title: result.note.title,
            body: result.note.body,
            fields: Object.fromEntries(
              shape.fields.map((field) => [field.key, result.note.fields[field.key]]),
            ),
            dirty: false,
            saveState: "saved",
          },
        }));
        setTabIssues((previous) => ({ ...previous, [`note:${noteId}`]: [] }));
        reportOutput("info", `Saved Note "${result.note.title}"`);
        return true;
      } catch (caught) {
        const issues = extractIssues(caught);
        setTabIssues((previous) => ({ ...previous, [`note:${noteId}`]: issues }));
        setNoteDrafts((previous) =>
          previous[noteId]
            ? {
                ...previous,
                [noteId]: { ...previous[noteId], saveState: "error", dirty: true },
              }
            : previous,
        );
        const message = issues.map((issue) => issue.message).join("; ") || errorMessage(caught);
        reportOutput("error", `Save Note failed: ${message}`);
        return false;
      }
    },
    [client, notes, noteDrafts, shapeByKey, workspaceId, reportOutput],
  );

  const saveShape = useCallback(
    async (key: string, destructive = false): Promise<boolean> => {
      const shape = shapeByKey(key);
      const draft = shapeDrafts[key];
      if (!shape || !draft || shape.builtIn) {
        return false;
      }
      const input = {
        key,
        label: draft.label,
        fields: draft.fields.map((field) => {
          const fieldInput: ShapeInput["fields"][number] = {
            key: field.key,
            label: field.label,
            kind: field.kind,
            required: field.required,
          };
          if (field.defaultValue !== undefined) {
            fieldInput.defaultValue = field.defaultValue;
          }
          if (field.kind === "select" || field.kind === "multiSelect") {
            fieldInput.options = field.options;
          }
          return fieldInput;
        }),
      };
      setShapeDrafts((previous) =>
        previous[key]
          ? { ...previous, [key]: { ...previous[key], saveState: "saving" } }
          : previous,
      );
      try {
        const result = await client.shape.update({
          workspaceId,
          key,
          input,
          destructive,
        });
        setShapes((previous) => previous.map((item) => (item.key === key ? result.shape : item)));
        setShapeDrafts((previous) => ({
          ...previous,
          [key]: {
            label: result.shape.label,
            fields: result.shape.fields.map((field) => ({
              key: field.key,
              label: field.label,
              kind: field.kind,
              required: field.required,
              ...(field.defaultValue !== undefined ? { defaultValue: field.defaultValue } : {}),
              options: field.options ? field.options.map((option) => ({ ...option })) : [],
            })),
            dirty: false,
            saveState: "saved",
          },
        }));
        setTabIssues((previous) => ({ ...previous, [`shape:${key}`]: [] }));
        reportOutput("info", `Saved Shape "${result.shape.label}"`);
        return true;
      } catch (caught) {
        const code = errorCode(caught);
        if (code === "destructive-change-required" && !destructive) {
          setShapeDrafts((previous) =>
            previous[key]
              ? {
                  ...previous,
                  [key]: { ...previous[key], dirty: true, saveState: "unsaved" },
                }
              : previous,
          );
          setDestructivePending({ key, input });
          return false;
        }
        const issues = extractIssues(caught);
        setTabIssues((previous) => ({ ...previous, [`shape:${key}`]: issues }));
        setShapeDrafts((previous) =>
          previous[key]
            ? {
                ...previous,
                [key]: { ...previous[key], dirty: true, saveState: "error" },
              }
            : previous,
        );
        const message = issues.map((issue) => issue.message).join("; ") || errorMessage(caught);
        reportOutput("error", `Save Shape failed: ${message}`);
        return false;
      }
    },
    [client, shapeByKey, shapeDrafts, workspaceId, reportOutput],
  );

  const saveTab = useCallback(
    async (targetTabId: string): Promise<boolean> => {
      if (targetTabId.startsWith("note:")) {
        return saveNote(targetTabId.slice("note:".length));
      }
      if (targetTabId.startsWith("shape:")) {
        return saveShape(targetTabId.slice("shape:".length), false);
      }
      return true;
    },
    [saveNote, saveShape],
  );

  const dirtyTabIds = useMemo(
    () => uiState.tabs.filter((tab) => isDirtyTab(tabId(tab))).map((tab) => tabId(tab)),
    [uiState.tabs, isDirtyTab],
  );

  const saveAllDirty = useCallback(async (): Promise<boolean> => {
    const saved = await Promise.all(dirtyTabIds.map((id) => saveTab(id)));
    return saved.every(Boolean);
  }, [dirtyTabIds, saveTab]);

  const requestCloseTab = useCallback(
    (targetTabId: string) => {
      if (isDirtyTab(targetTabId)) {
        setUnsavedError(null);
        setUnsavedAction({ kind: "close-tab", tabId: targetTabId });
      } else {
        removeTabNow(targetTabId);
      }
    },
    [isDirtyTab, removeTabNow],
  );

  const navigateToWorkspace = useCallback(
    (targetId: string) => {
      onNavigate(workspacePath(targetId));
    },
    [onNavigate],
  );

  const requestSwitchWorkspace = useCallback(
    (targetId: string) => {
      if (targetId === workspaceId) {
        return;
      }
      if (dirtyTabIds.length > 0) {
        setUnsavedError(null);
        setUnsavedAction({ kind: "switch-workspace", workspaceId: targetId });
      } else {
        navigateToWorkspace(targetId);
      }
    },
    [dirtyTabIds.length, navigateToWorkspace, workspaceId],
  );

  const confirmUnsavedSave = useCallback(async () => {
    if (!unsavedAction) {
      return;
    }
    setUnsavedBusy(true);
    setUnsavedError(null);
    const ok =
      unsavedAction.kind === "close-tab"
        ? await saveTab(unsavedAction.tabId)
        : await saveAllDirty();
    if (ok) {
      if (unsavedAction.kind === "close-tab") {
        removeTabNow(unsavedAction.tabId);
      } else {
        navigateToWorkspace(unsavedAction.workspaceId);
      }
      setUnsavedAction(null);
    } else {
      setUnsavedError(
        "The editor could not be saved. Check Problems and Output, or resolve any confirmation dialog.",
      );
    }
    setUnsavedBusy(false);
  }, [navigateToWorkspace, removeTabNow, saveAllDirty, saveTab, unsavedAction]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        if (uiState.activeTabId) {
          event.preventDefault();
          void saveTab(uiState.activeTabId);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saveTab, uiState.activeTabId]);

  useEffect(() => {
    if (dirtyTabIds.length === 0) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirtyTabIds.length]);

  useEffect(() => {
    if (uiState.activeView !== "search") {
      return;
    }
    const query = searchQuery.trim();
    if (!query) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchError(null);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const result = await client.note.query({ workspaceId, search: query, limit: 50 });
          if (!cancelled) {
            setSearchResults(result.items);
            setSearchTotal(result.total);
            setSearchError(null);
          }
        } catch (caught) {
          if (!cancelled) {
            const message = errorText(caught);
            setSearchError(message);
            reportOutput("error", `Search failed: ${message}`);
          }
        } finally {
          if (!cancelled) {
            setSearching(false);
          }
        }
      })();
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, uiState.activeView, workspaceId, client, reportOutput]);

  const deleteNote = useCallback(
    async (noteId: string) => {
      setDeleteBusy(true);
      setDeleteError(null);
      try {
        await client.note.delete({ workspaceId, id: noteId });
        setNotes((previous) => previous.filter((note) => note.id !== noteId));
        setUiState((previous) => {
          const tabs = previous.tabs.filter((tab) => !(tab.kind === "note" && tab.id === noteId));
          const activeTabId =
            previous.activeTabId && tabs.some((tab) => tabId(tab) === previous.activeTabId)
              ? previous.activeTabId
              : tabs[0]
                ? tabId(tabs[0])
                : null;
          return { ...previous, tabs, activeTabId };
        });
        setNoteDrafts((previous) => {
          const next = { ...previous };
          delete next[noteId];
          return next;
        });
        setTabIssues((previous) => {
          const next = { ...previous };
          delete next[`note:${noteId}`];
          return next;
        });
        reportOutput("info", "Deleted Note");
        setDeleteTarget(null);
      } catch (caught) {
        const message = errorText(caught);
        setDeleteError(message);
        setInspectorError(message);
        reportOutput("error", `Delete Note failed: ${message}`);
      } finally {
        setDeleteBusy(false);
      }
    },
    [client, workspaceId, reportOutput],
  );

  const deleteShape = useCallback(
    async (key: string) => {
      setDeleteBusy(true);
      setDeleteError(null);
      try {
        await client.shape.delete({ workspaceId, key });
        setShapes((previous) => previous.filter((shape) => shape.key !== key));
        setUiState((previous) => {
          const tabs = previous.tabs.filter((tab) => !(tab.kind === "shape" && tab.key === key));
          const activeTabId =
            previous.activeTabId && tabs.some((tab) => tabId(tab) === previous.activeTabId)
              ? previous.activeTabId
              : tabs[0]
                ? tabId(tabs[0])
                : null;
          return { ...previous, tabs, activeTabId };
        });
        setShapeDrafts((previous) => {
          const next = { ...previous };
          delete next[key];
          return next;
        });
        setTabIssues((previous) => {
          const next = { ...previous };
          delete next[`shape:${key}`];
          return next;
        });
        reportOutput("info", "Deleted Shape");
        setDeleteTarget(null);
      } catch (caught) {
        const message =
          errorCode(caught) === "conflict"
            ? `Cannot delete Shape "${key}": Notes still use it.`
            : errorText(caught);
        setDeleteError(message);
        setInspectorError(message);
        reportOutput("error", `Delete Shape failed: ${message}`);
      } finally {
        setDeleteBusy(false);
      }
    },
    [client, workspaceId, reportOutput],
  );

  const activeTab = uiState.tabs.find((tab) => tabId(tab) === uiState.activeTabId) ?? null;
  const activeTabKey = activeTab ? tabId(activeTab) : null;
  const activeIssues = activeTabKey ? (tabIssues[activeTabKey] ?? []) : [];
  const activeNote =
    activeTab?.kind === "note" ? (notes.find((note) => note.id === activeTab.id) ?? null) : null;
  const activeShape =
    activeTab?.kind === "shape"
      ? (shapes.find((shape) => shape.key === activeTab.key) ?? null)
      : null;
  const activeNoteDraft = activeNote ? noteDrafts[activeNote.id] : undefined;
  const activeShapeDraft = activeShape ? shapeDrafts[activeShape.key] : undefined;
  const activeNoteShape = activeNote ? shapeByKey(activeNote.shapeKey) : undefined;

  let activeSaveLabel = "No editor";
  if (activeTab) {
    const draft = activeNoteDraft ?? activeShapeDraft;
    if (draft) {
      if (draft.saveState === "saving") {
        activeSaveLabel = "Saving…";
      } else if (draft.saveState === "error") {
        activeSaveLabel = "Save failed";
      } else if (draft.dirty) {
        activeSaveLabel = "Unsaved";
      } else {
        activeSaveLabel = "Saved";
      }
    }
  }

  const filteredNotes = useMemo(
    () => (shapeFilter === "all" ? notes : notes.filter((note) => note.shapeKey === shapeFilter)),
    [notes, shapeFilter],
  );

  const shapeFilterItems = useMemo(
    () => [
      { value: "all", label: "All Shapes" },
      ...shapes.map((shape) => ({ value: shape.key, label: shape.label })),
    ],
    [shapes],
  );

  const activeView = uiState.activeView;
  const setActiveView = (view: ActivityView) => {
    setUiState((previous) => ({ ...previous, activeView: view }));
  };

  const tabLabel = (tab: EditorTabRef): string => {
    if (tab.kind === "note") {
      const draft = noteDrafts[tab.id];
      const note = notes.find((item) => item.id === tab.id);
      return draft?.title || note?.title || "Untitled Note";
    }
    const draft = shapeDrafts[tab.key];
    const shape = shapes.find((item) => item.key === tab.key);
    return draft?.label || shape?.label || tab.key;
  };

  const handleActivityClick = (view: ActivityView) => {
    if (activeView === view) {
      setLayout((previous) => ({ ...previous, primaryVisible: !previous.primaryVisible }));
      return;
    }
    setActiveView(view);
    setLayout((previous) => ({ ...previous, primaryVisible: true }));
  };

  const submitDestructive = async () => {
    if (!destructivePending) {
      return;
    }
    setDestructiveBusy(true);
    const ok = await saveShape(destructivePending.key, true);
    setDestructiveBusy(false);
    if (ok) {
      setDestructivePending(null);
    }
  };

  const noteQueryResultForSearch = (note: Note) => openNote(note);

  return (
    <>
      <div className="bg-background text-foreground flex h-dvh flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1">
          <nav
            aria-label="Activity Bar"
            className="bg-sidebar border-sidebar-border flex w-12 shrink-0 flex-col items-center justify-between border-r py-2"
          >
            <div className="flex flex-col items-center gap-1">
              <Button
                variant={activeView === "notes" && layout.primaryVisible ? "default" : "ghost"}
                size="icon"
                aria-label="Notes"
                title="Notes"
                aria-pressed={activeView === "notes"}
                onClick={() => handleActivityClick("notes")}
              >
                <NotesIcon />
              </Button>
              <Button
                variant={activeView === "shapes" && layout.primaryVisible ? "default" : "ghost"}
                size="icon"
                aria-label="Shapes"
                title="Shapes"
                aria-pressed={activeView === "shapes"}
                onClick={() => handleActivityClick("shapes")}
              >
                <ShapesIcon />
              </Button>
              <Button
                variant={activeView === "search" && layout.primaryVisible ? "default" : "ghost"}
                size="icon"
                aria-label="Search"
                title="Search"
                aria-pressed={activeView === "search"}
                onClick={() => handleActivityClick("search")}
              >
                <SearchIcon />
              </Button>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </Button>
          </nav>

          <Resizable.Root autoSaveId="ark-workbench" className="flex-1">
            {layout.primaryVisible ? (
              <>
                <Resizable.Panel
                  id="primary-sidebar"
                  defaultSize="260px"
                  minSize="180px"
                  maxSize="420px"
                  className="bg-sidebar text-sidebar-foreground border-sidebar-border flex flex-col border-r"
                >
                  <div className="border-sidebar-border flex shrink-0 items-center justify-between border-b px-3 py-2">
                    <h2 className="m-0 text-xs font-semibold tracking-wide uppercase">
                      {viewTitle(activeView)}
                    </h2>
                    <div className="flex items-center gap-1">
                      {activeView === "notes" ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="New Note"
                          title="New Note"
                          onClick={() => setCreateNoteOpen(true)}
                        >
                          <PlusIcon />
                        </Button>
                      ) : null}
                      {activeView === "shapes" ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="New Shape"
                          title="New Shape"
                          onClick={() => setCreateShapeOpen(true)}
                        >
                          <PlusIcon />
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Collapse Primary Side Bar"
                        title="Collapse Primary Side Bar"
                        onClick={() =>
                          setLayout((previous) => ({ ...previous, primaryVisible: false }))
                        }
                      >
                        <CloseIcon className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto p-2">
                    {loadError ? (
                      <div className="flex flex-col gap-2">
                        <p role="alert" className="text-destructive m-0 text-xs">
                          {loadError}
                        </p>
                        <Button size="sm" variant="outline" onClick={() => void loadData()}>
                          Retry
                        </Button>
                      </div>
                    ) : loading ? (
                      <p className="text-muted-foreground m-0 p-2 text-xs">Loading…</p>
                    ) : activeView === "notes" ? (
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-col gap-1">
                          <span className="text-muted-foreground text-[11px] font-medium">
                            Filter by Shape
                          </span>
                          <Select.Root
                            items={shapeFilterItems}
                            value={shapeFilter}
                            onValueChange={(value) => {
                              if (typeof value === "string") {
                                setShapeFilter(value);
                              }
                            }}
                          >
                            <Select.Trigger aria-label="Filter Notes by Shape">
                              <Select.Value />
                            </Select.Trigger>
                            <Select.Content>
                              {shapeFilterItems.map((item) => (
                                <Select.Item key={item.value} value={item.value}>
                                  {item.label}
                                  <Select.ItemIndicator>✓</Select.ItemIndicator>
                                </Select.Item>
                              ))}
                            </Select.Content>
                          </Select.Root>
                        </div>
                        {filteredNotes.length === 0 ? (
                          <p className="text-muted-foreground m-0 p-2 text-xs">
                            No Notes yet. Use New Note to create one.
                          </p>
                        ) : (
                          <div className="flex flex-col gap-0.5">
                            {filteredNotes.map((note) => {
                              const shape = shapeByKey(note.shapeKey);
                              const active = activeTab?.kind === "note" && activeTab.id === note.id;
                              return (
                                <button
                                  key={note.id}
                                  type="button"
                                  className={`focus-visible:outline-ring flex w-full cursor-pointer flex-col gap-0.5 rounded-sm px-2 py-1.5 text-left focus-visible:outline-2 ${
                                    active
                                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                                      : "hover:bg-sidebar-accent/60"
                                  }`}
                                  onClick={() => openNote(note)}
                                >
                                  <span className="truncate text-xs font-medium">
                                    {noteDrafts[note.id]?.title || note.title}
                                  </span>
                                  <span className="text-muted-foreground truncate text-[11px]">
                                    {shape?.label ?? note.shapeKey} ·{" "}
                                    {new Date(note.updatedAt).toLocaleDateString()}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : activeView === "shapes" ? (
                      <div className="flex flex-col gap-0.5">
                        {shapes.length === 0 ? (
                          <p className="text-muted-foreground m-0 p-2 text-xs">No Shapes.</p>
                        ) : (
                          shapes.map((shape) => {
                            const active =
                              activeTab?.kind === "shape" && activeTab.key === shape.key;
                            return (
                              <button
                                key={shape.key}
                                type="button"
                                className={`focus-visible:outline-ring flex w-full cursor-pointer flex-col gap-0.5 rounded-sm px-2 py-1.5 text-left focus-visible:outline-2 ${
                                  active
                                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                                    : "hover:bg-sidebar-accent/60"
                                }`}
                                onClick={() => openTab({ kind: "shape", key: shape.key })}
                              >
                                <span className="truncate text-xs font-medium">{shape.label}</span>
                                <span className="text-muted-foreground flex items-center gap-1.5 truncate font-mono text-[11px]">
                                  {shape.key} · {shape.fields.length} Fields
                                  {shape.builtIn ? " · built-in" : ""}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                          <label
                            className="text-muted-foreground text-[11px] font-medium"
                            htmlFor="ark-search-input"
                          >
                            Search Notes
                          </label>
                          <Input
                            id="ark-search-input"
                            type="search"
                            aria-label="Search Notes"
                            value={searchQuery}
                            onValueChange={setSearchQuery}
                            placeholder="Search all Notes…"
                          />
                        </div>
                        {searchError ? (
                          <p role="alert" className="text-destructive m-0 text-xs">
                            {searchError}
                          </p>
                        ) : searching ? (
                          <p className="text-muted-foreground m-0 text-xs">Searching…</p>
                        ) : searchQuery.trim() && searchResults.length === 0 ? (
                          <p className="text-muted-foreground m-0 text-xs">No matches.</p>
                        ) : searchResults.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            <p className="text-muted-foreground m-0 text-[11px]">
                              Showing {searchResults.length} of {searchTotal}
                            </p>
                            {searchResults.map((note) => {
                              const shape = shapeByKey(note.shapeKey);
                              const snippet = makeSnippet(note.body, searchQuery);
                              return (
                                <button
                                  key={note.id}
                                  type="button"
                                  className="hover:bg-sidebar-accent/60 focus-visible:outline-ring flex w-full cursor-pointer flex-col gap-0.5 rounded-sm px-2 py-1.5 text-left focus-visible:outline-2"
                                  onClick={() => noteQueryResultForSearch(note)}
                                >
                                  <span className="truncate text-xs font-medium">{note.title}</span>
                                  <span className="text-muted-foreground truncate text-[11px]">
                                    {shape?.label ?? note.shapeKey}
                                  </span>
                                  {snippet ? (
                                    <span className="text-muted-foreground line-clamp-2 text-[11px]">
                                      {snippet}
                                    </span>
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                </Resizable.Panel>
                <Resizable.Handle aria-label="Resize Primary Side Bar" />
              </>
            ) : null}

            <Resizable.Panel id="center-column" minSize="360px">
              {layout.panelVisible ? (
                <Resizable.Root
                  orientation="vertical"
                  autoSaveId="ark-center"
                  className="h-full min-h-0"
                >
                  <Resizable.Panel
                    id="editor-area"
                    defaultSize={78}
                    minSize={35}
                    className="flex min-h-0 flex-col"
                  >
                    <section aria-label="Editor area" className="flex min-h-0 flex-1 flex-col">
                      <div className="border-border bg-muted/30 flex shrink-0 items-center gap-0.5 overflow-x-auto border-b px-1">
                        {uiState.tabs.length === 0 ? (
                          <span className="text-muted-foreground px-2 py-2 text-xs">
                            No open editors
                          </span>
                        ) : (
                          uiState.tabs.map((tab) => {
                            const id = tabId(tab);
                            const active = id === uiState.activeTabId;
                            const dirty = isDirtyTab(id);
                            return (
                              <div
                                key={id}
                                className={`flex shrink-0 items-center border-b-2 ${
                                  active ? "border-primary bg-background" : "border-transparent"
                                }`}
                              >
                                <button
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  className={`focus-visible:outline-ring max-w-48 cursor-pointer truncate px-2 py-1.5 text-xs focus-visible:outline-2 ${
                                    active
                                      ? "text-foreground font-medium"
                                      : "text-muted-foreground hover:text-foreground"
                                  }`}
                                  onClick={() =>
                                    setUiState((previous) => ({ ...previous, activeTabId: id }))
                                  }
                                >
                                  {tabLabel(tab)}
                                  {dirty ? " •" : ""}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Close ${tabLabel(tab)}`}
                                  className="text-muted-foreground hover:text-foreground focus-visible:outline-ring me-1 cursor-pointer rounded-sm p-0.5 focus-visible:outline-2"
                                  onClick={() => requestCloseTab(id)}
                                >
                                  <CloseIcon className="size-3" />
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                      <div className="flex min-h-0 flex-1 flex-col">
                        {!activeTab ? (
                          <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-xs">
                            <p className="m-0">Select a Note or Shape to open an editor.</p>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setCreateNoteOpen(true)}
                              >
                                New Note
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setCreateShapeOpen(true)}
                              >
                                New Shape
                              </Button>
                            </div>
                          </div>
                        ) : activeTab.kind === "note" && activeNote && activeNoteDraft ? (
                          <NoteEditor
                            note={activeNote}
                            shape={activeNoteShape}
                            draft={activeNoteDraft}
                            issues={activeIssues}
                            theme={theme}
                            onChange={(next) =>
                              setNoteDrafts((previous) => ({
                                ...previous,
                                [activeNote.id]: next,
                              }))
                            }
                            onSave={() => void saveNote(activeNote.id)}
                          />
                        ) : activeTab.kind === "shape" && activeShape && activeShapeDraft ? (
                          <ShapeEditor
                            shape={activeShape}
                            draft={activeShapeDraft}
                            issues={activeIssues}
                            onChange={(next) =>
                              setShapeDrafts((previous) => ({
                                ...previous,
                                [activeShape.key]: next,
                              }))
                            }
                            onSave={() => void saveShape(activeShape.key, false)}
                          />
                        ) : (
                          <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-xs">
                            Loading editor…
                          </div>
                        )}
                      </div>
                    </section>
                  </Resizable.Panel>
                  <Resizable.Handle aria-label="Resize Panel" />
                  <Resizable.Panel
                    id="panel"
                    defaultSize={22}
                    minSize="96px"
                    maxSize={60}
                    className="border-border flex min-h-0 flex-col border-t"
                  >
                    <section aria-label="Panel" className="flex min-h-0 flex-1 flex-col">
                      <Tabs.Root
                        value={panelTab}
                        onValueChange={(value) => {
                          if (value === "problems" || value === "output") {
                            setPanelTab(value);
                          }
                        }}
                        className="min-h-0 flex-1"
                      >
                        <Tabs.List>
                          <Tabs.Tab value="problems">Problems</Tabs.Tab>
                          <Tabs.Tab value="output">Output</Tabs.Tab>
                        </Tabs.List>
                        <Tabs.Panel value="problems" className="overflow-y-auto p-2">
                          {activeIssues.length === 0 ? (
                            <p className="text-muted-foreground m-0 text-xs">No problems.</p>
                          ) : (
                            <ul className="m-0 flex list-none flex-col gap-1 p-0">
                              {activeIssues.map((issue, index) => (
                                <li
                                  key={`${issue.path}-${index}`}
                                  className="text-destructive text-xs"
                                >
                                  {issue.message}
                                  {issue.path ? ` (${issue.path})` : ""}
                                </li>
                              ))}
                            </ul>
                          )}
                        </Tabs.Panel>
                        <Tabs.Panel value="output" className="overflow-y-auto p-2">
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-end">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={clearOutput}
                                disabled={output.entries.length === 0}
                              >
                                Clear
                              </Button>
                            </div>
                            {output.entries.length === 0 ? (
                              <p className="text-muted-foreground m-0 text-xs">No output yet.</p>
                            ) : (
                              output.entries.slice(-OUTPUT_LOG_LIMIT).map((entry) => (
                                <div key={entry.id} className="font-mono text-[11px]">
                                  <span className="text-muted-foreground">[{entry.at}] </span>
                                  <span
                                    className={entry.kind === "error" ? "text-destructive" : ""}
                                  >
                                    {entry.message}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </Tabs.Panel>
                      </Tabs.Root>
                    </section>
                  </Resizable.Panel>
                </Resizable.Root>
              ) : (
                <section aria-label="Editor area" className="flex min-h-0 flex-1 flex-col">
                  <div className="border-border bg-muted/30 flex shrink-0 items-center gap-0.5 overflow-x-auto border-b px-1">
                    {uiState.tabs.length === 0 ? (
                      <span className="text-muted-foreground px-2 py-2 text-xs">
                        No open editors
                      </span>
                    ) : (
                      uiState.tabs.map((tab) => {
                        const id = tabId(tab);
                        const active = id === uiState.activeTabId;
                        return (
                          <div
                            key={id}
                            className={`flex shrink-0 items-center border-b-2 ${
                              active ? "border-primary bg-background" : "border-transparent"
                            }`}
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={active}
                              className="max-w-48 cursor-pointer truncate px-2 py-1.5 text-xs"
                              onClick={() =>
                                setUiState((previous) => ({ ...previous, activeTabId: id }))
                              }
                            >
                              {tabLabel(tab)}
                              {isDirtyTab(id) ? " •" : ""}
                            </button>
                            <button
                              type="button"
                              aria-label={`Close ${tabLabel(tab)}`}
                              className="text-muted-foreground me-1 cursor-pointer p-0.5"
                              onClick={() => requestCloseTab(id)}
                            >
                              <CloseIcon className="size-3" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="flex min-h-0 flex-1 flex-col">
                    {!activeTab ? (
                      <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-xs">
                        Select a Note or Shape to open an editor.
                      </div>
                    ) : activeTab.kind === "note" && activeNote && activeNoteDraft ? (
                      <NoteEditor
                        note={activeNote}
                        shape={activeNoteShape}
                        draft={activeNoteDraft}
                        issues={activeIssues}
                        theme={theme}
                        onChange={(next) =>
                          setNoteDrafts((previous) => ({ ...previous, [activeNote.id]: next }))
                        }
                        onSave={() => void saveNote(activeNote.id)}
                      />
                    ) : activeTab.kind === "shape" && activeShape && activeShapeDraft ? (
                      <ShapeEditor
                        shape={activeShape}
                        draft={activeShapeDraft}
                        issues={activeIssues}
                        onChange={(next) =>
                          setShapeDrafts((previous) => ({ ...previous, [activeShape.key]: next }))
                        }
                        onSave={() => void saveShape(activeShape.key, false)}
                      />
                    ) : (
                      <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-xs">
                        Loading editor…
                      </div>
                    )}
                  </div>
                </section>
              )}
            </Resizable.Panel>

            {layout.secondaryVisible ? (
              <>
                <Resizable.Handle aria-label="Resize Secondary Side Bar" />
                <Resizable.Panel
                  id="secondary-sidebar"
                  defaultSize="280px"
                  minSize="200px"
                  maxSize="440px"
                  className="bg-sidebar text-sidebar-foreground border-sidebar-border flex flex-col border-l"
                >
                  <div className="border-sidebar-border flex shrink-0 items-center justify-between border-b px-3 py-2">
                    <h2 className="m-0 text-xs font-semibold tracking-wide uppercase">Inspector</h2>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Collapse Secondary Side Bar"
                      title="Collapse Secondary Side Bar"
                      onClick={() =>
                        setLayout((previous) => ({ ...previous, secondaryVisible: false }))
                      }
                    >
                      <CloseIcon className="size-3.5" />
                    </Button>
                  </div>
                  <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3 text-xs">
                    {inspectorError ? (
                      <p role="alert" className="text-destructive m-0 text-xs">
                        {inspectorError}
                      </p>
                    ) : null}
                    {activeTab?.kind === "note" && activeNote ? (
                      <>
                        <div className="flex flex-col gap-1">
                          <h3 className="text-muted-foreground m-0 text-[11px] font-semibold uppercase">
                            Note
                          </h3>
                          <p className="m-0 font-medium break-words">
                            {activeNoteDraft?.title || activeNote.title}
                          </p>
                          <p className="text-muted-foreground m-0">
                            Shape: {activeNoteShape?.label ?? activeNote.shapeKey}
                          </p>
                          <p className="text-muted-foreground m-0">
                            Created: {new Date(activeNote.createdAt).toLocaleString()}
                          </p>
                          <p className="text-muted-foreground m-0">
                            Updated: {new Date(activeNote.updatedAt).toLocaleString()}
                          </p>
                          <p className="text-muted-foreground m-0">
                            {(activeNoteDraft?.body ?? activeNote.body).length} chars ·{" "}
                            {countWords(activeNoteDraft?.body ?? activeNote.body)} words
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "note",
                              id: activeNote.id,
                              label: activeNote.title,
                            })
                          }
                        >
                          <TrashIcon /> Delete Note
                        </Button>
                      </>
                    ) : activeTab?.kind === "shape" && activeShape ? (
                      <>
                        <div className="flex flex-col gap-1">
                          <h3 className="text-muted-foreground m-0 text-[11px] font-semibold uppercase">
                            Shape
                          </h3>
                          <p className="m-0 font-medium break-words">{activeShape.label}</p>
                          <p className="text-muted-foreground m-0 font-mono">
                            Key: {activeShape.key}
                          </p>
                          <p className="text-muted-foreground m-0">
                            {activeShape.builtIn ? "Built-in" : "Custom"} ·{" "}
                            {activeShape.fields.length} Fields
                          </p>
                          <p className="text-muted-foreground m-0">
                            Created: {new Date(activeShape.createdAt).toLocaleString()}
                          </p>
                          <p className="text-muted-foreground m-0">
                            Updated: {new Date(activeShape.updatedAt).toLocaleString()}
                          </p>
                        </div>
                        {!activeShape.builtIn ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setDeleteTarget({
                                kind: "shape",
                                key: activeShape.key,
                                label: activeShape.label,
                              })
                            }
                          >
                            <TrashIcon /> Delete Shape
                          </Button>
                        ) : null}
                      </>
                    ) : (
                      <p className="text-muted-foreground m-0">No active editor.</p>
                    )}
                  </div>
                </Resizable.Panel>
              </>
            ) : null}
          </Resizable.Root>
        </div>

        <footer
          aria-label="Status Bar"
          className="bg-primary text-primary-foreground flex h-6 shrink-0 items-center justify-between gap-2 px-2 text-[11px]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="hover:bg-primary-foreground/15 focus-visible:outline-primary-foreground max-w-64 cursor-pointer truncate rounded-sm px-1.5 py-0.5 focus-visible:outline-2"
              onClick={() => setManagerOpen(true)}
              aria-label={`Workspace: ${workspace.name}. Open Workspace menu`}
            >
              {workspace.name}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span>{activeSaveLabel}</span>
            <span aria-label={`API connection: ${connection}`}>
              {connection === "connected"
                ? "API connected"
                : connection === "error"
                  ? "API offline"
                  : "API connecting…"}
            </span>
            <button
              type="button"
              className="hover:bg-primary-foreground/15 focus-visible:outline-primary-foreground inline-flex cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 focus-visible:outline-2"
              aria-label={layout.panelVisible ? "Hide Panel" : "Show Panel"}
              aria-pressed={layout.panelVisible}
              onClick={() =>
                setLayout((previous) => ({ ...previous, panelVisible: !previous.panelVisible }))
              }
            >
              <PanelIcon className="size-3" />
              Panel
            </button>
            <button
              type="button"
              className="hover:bg-primary-foreground/15 focus-visible:outline-primary-foreground inline-flex cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 focus-visible:outline-2"
              aria-label={
                layout.secondaryVisible ? "Hide Secondary Side Bar" : "Show Secondary Side Bar"
              }
              aria-pressed={layout.secondaryVisible}
              onClick={() =>
                setLayout((previous) => ({
                  ...previous,
                  secondaryVisible: !previous.secondaryVisible,
                }))
              }
            >
              <SidebarRightIcon className="size-3" />
              Inspector
            </button>
          </div>
        </footer>
      </div>

      <CreateNoteDialog
        open={createNoteOpen}
        shapes={shapes}
        client={client}
        workspaceId={workspaceId}
        onCreated={(note) => {
          setNotes((previous) =>
            sortNotes([note, ...previous.filter((item) => item.id !== note.id)]),
          );
          openTab({ kind: "note", id: note.id });
        }}
        onClose={() => setCreateNoteOpen(false)}
        reportOutput={reportOutput}
      />
      <CreateShapeDialog
        open={createShapeOpen}
        client={client}
        workspaceId={workspaceId}
        onCreated={(shape) => {
          setShapes((previous) => [...previous.filter((item) => item.key !== shape.key), shape]);
          openTab({ kind: "shape", key: shape.key });
        }}
        onClose={() => setCreateShapeOpen(false)}
        reportOutput={reportOutput}
      />
      <CreateWorkspaceDialog
        open={createWorkspaceOpen}
        defaultWorkspaceDir={registry.defaultWorkspaceDir}
        client={client}
        onClose={() => setCreateWorkspaceOpen(false)}
        onCreated={(created, nextRegistry) => {
          onRegistryUpdated(nextRegistry);
          requestSwitchWorkspace(created.id);
        }}
        onDefaultDirChanged={onRegistryUpdated}
        reportOutput={reportOutput}
      />
      <WorkspaceManagerDialog
        open={managerOpen}
        registry={registry}
        activeWorkspaceId={workspaceId}
        client={client}
        onClose={() => setManagerOpen(false)}
        onSwitch={(id) => {
          setManagerOpen(false);
          requestSwitchWorkspace(id);
        }}
        onCreate={() => setCreateWorkspaceOpen(true)}
        onRegistryUpdated={onRegistryUpdated}
        onActiveRemoved={() => {
          setManagerOpen(false);
          onNavigate("/");
        }}
        reportOutput={reportOutput}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget?.kind === "shape" ? "Delete Shape?" : "Delete Note?"}
        description={
          deleteTarget
            ? deleteTarget.kind === "shape"
              ? `Delete the Shape "${deleteTarget.label}"? Notes using it will prevent deletion.`
              : `Delete the Note "${deleteTarget.label}"? This cannot be undone.`
            : ""
        }
        confirmLabel={deleteTarget?.kind === "shape" ? "Delete Shape" : "Delete Note"}
        destructive
        busy={deleteBusy}
        error={deleteError}
        onConfirm={() => {
          if (!deleteTarget) {
            return;
          }
          if (deleteTarget.kind === "note") {
            void deleteNote(deleteTarget.id);
          } else {
            void deleteShape(deleteTarget.key);
          }
        }}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />
      <ConfirmDialog
        open={destructivePending !== null}
        title="Clear affected Field values?"
        description="This Shape change removes or retypes Fields/options that some Notes use. Affected Note Field values will be cleared."
        confirmLabel="Clear values and save"
        destructive
        busy={destructiveBusy}
        onConfirm={() => void submitDestructive()}
        onCancel={() => setDestructivePending(null)}
      />
      <UnsavedChangesDialog
        open={unsavedAction !== null}
        dirtyCount={dirtyTabIds.length}
        busy={unsavedBusy}
        error={unsavedError}
        onSave={() => void confirmUnsavedSave()}
        onDiscard={() => {
          if (!unsavedAction) {
            return;
          }
          if (unsavedAction.kind === "close-tab") {
            removeTabNow(unsavedAction.tabId);
          } else {
            navigateToWorkspace(unsavedAction.workspaceId);
          }
          setUnsavedAction(null);
        }}
        onCancel={() => {
          setUnsavedAction(null);
          setUnsavedError(null);
        }}
      />
    </>
  );
}
