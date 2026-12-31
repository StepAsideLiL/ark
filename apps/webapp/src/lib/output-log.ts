export interface OutputEntry {
  id: number;
  at: string;
  kind: "info" | "error";
  message: string;
}

export interface OutputLogState {
  nextId: number;
  entries: OutputEntry[];
}

export const OUTPUT_LOG_LIMIT = 200;

export function appendOutput(
  state: OutputLogState,
  kind: OutputEntry["kind"],
  message: string,
): OutputLogState {
  const at = new Date().toLocaleTimeString();
  const entry: OutputEntry = { id: state.nextId, at, kind, message };
  const entries = [...state.entries, entry].slice(-OUTPUT_LOG_LIMIT);
  return { nextId: state.nextId + 1, entries };
}
