export type ActivityView = "notes" | "shapes" | "search";

export type EditorTabRef = { kind: "note"; id: string } | { kind: "shape"; key: string };

export interface LayoutState {
  primaryVisible: boolean;
  panelVisible: boolean;
  secondaryVisible: boolean;
}

export interface WorkspaceUiState {
  activeView: ActivityView;
  tabs: EditorTabRef[];
  activeTabId: string | null;
}

const LAYOUT_KEY = "ark:layout";
const LAST_WORKSPACE_KEY = "ark:lastWorkspaceId";
const THEME_KEY = "ark:theme";
const workspaceUiKey = (workspaceId: string) => `ark:workspace:${workspaceId}:ui`;

export const DEFAULT_LAYOUT: LayoutState = {
  primaryVisible: true,
  panelVisible: true,
  secondaryVisible: true,
};

export const DEFAULT_WORKSPACE_UI: WorkspaceUiState = {
  activeView: "notes",
  tabs: [],
  activeTabId: null,
};

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readJson(key: string): unknown {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable or full; persistence is best-effort.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readLayout(): LayoutState {
  const value = readJson(LAYOUT_KEY);
  if (!isRecord(value)) {
    return { ...DEFAULT_LAYOUT };
  }
  return {
    primaryVisible: typeof value.primaryVisible === "boolean" ? value.primaryVisible : true,
    panelVisible: typeof value.panelVisible === "boolean" ? value.panelVisible : true,
    secondaryVisible: typeof value.secondaryVisible === "boolean" ? value.secondaryVisible : true,
  };
}

export function writeLayout(layout: LayoutState): void {
  writeJson(LAYOUT_KEY, layout);
}

export function tabId(tab: EditorTabRef): string {
  return tab.kind === "note" ? `note:${tab.id}` : `shape:${tab.key}`;
}

export function readLastWorkspaceId(): string | null {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    return store.getItem(LAST_WORKSPACE_KEY);
  } catch {
    return null;
  }
}

export function writeLastWorkspaceId(workspaceId: string | null): void {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    if (workspaceId === null) {
      store.removeItem(LAST_WORKSPACE_KEY);
    } else {
      store.setItem(LAST_WORKSPACE_KEY, workspaceId);
    }
  } catch {
    // Ignore storage failures.
  }
}

export function readTheme(): "light" | "dark" | null {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    const value = store.getItem(THEME_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

export function writeTheme(theme: "light" | "dark"): void {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage failures.
  }
}

function isEditorTabRef(value: unknown): value is EditorTabRef {
  if (!isRecord(value)) {
    return false;
  }
  if (value.kind === "note") {
    return typeof value.id === "string" && value.id.length > 0;
  }
  if (value.kind === "shape") {
    return typeof value.key === "string" && value.key.length > 0;
  }
  return false;
}

export function readWorkspaceUi(workspaceId: string): WorkspaceUiState {
  const value = readJson(workspaceUiKey(workspaceId));
  if (!isRecord(value)) {
    return { ...DEFAULT_WORKSPACE_UI, tabs: [] };
  }
  const activeView: ActivityView =
    value.activeView === "shapes" || value.activeView === "search" ? value.activeView : "notes";
  const tabs = Array.isArray(value.tabs) ? value.tabs.filter(isEditorTabRef) : [];
  const activeTabId =
    typeof value.activeTabId === "string" && tabs.some((tab) => tabId(tab) === value.activeTabId)
      ? value.activeTabId
      : tabs[0]
        ? tabId(tabs[0])
        : null;
  return { activeView, tabs, activeTabId };
}

export function writeWorkspaceUi(workspaceId: string, ui: WorkspaceUiState): void {
  writeJson(workspaceUiKey(workspaceId), ui);
}

export function reconcileTabs(
  ui: WorkspaceUiState,
  existingNoteIds: ReadonlySet<string>,
  existingShapeKeys: ReadonlySet<string>,
): WorkspaceUiState {
  const tabs = ui.tabs.filter((tab) =>
    tab.kind === "note" ? existingNoteIds.has(tab.id) : existingShapeKeys.has(tab.key),
  );
  const activeTabId =
    ui.activeTabId && tabs.some((tab) => tabId(tab) === ui.activeTabId)
      ? ui.activeTabId
      : tabs[0]
        ? tabId(tabs[0])
        : null;
  return { ...ui, tabs, activeTabId };
}
