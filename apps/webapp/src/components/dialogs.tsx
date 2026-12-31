"use client";

import type { ArkClient, Shape, WorkspaceEntry, WorkspaceRegistry } from "@ark/core";

import { Button } from "@ark/ui/react/ui/button";
import { Dialog } from "@ark/ui/react/ui/dialog";
import { Input } from "@ark/ui/react/ui/input";
import { Select } from "@ark/ui/react/ui/select";
import { useCallback, useEffect, useState } from "react";

import {
  basename,
  errorCode,
  errorMessage,
  extractIssues,
  isFilesystemSafeName,
  joinPath,
} from "../lib/note-fields.ts";
import { FolderIcon } from "./icons.tsx";

function ErrorText({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-destructive m-0 text-xs">
      {message}
    </p>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCancel();
        }
      }}
    >
      <Dialog.Backdrop />
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
        </Dialog.Header>
        <ErrorText message={error} />
        <Dialog.Footer>
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "default" : "default"}
            size="sm"
            onClick={onConfirm}
            disabled={busy}
            className={
              destructive ? "bg-destructive hover:bg-destructive/90 text-white" : undefined
            }
          >
            {busy ? "Working…" : confirmLabel}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

interface UnsavedChangesDialogProps {
  open: boolean;
  dirtyCount: number;
  busy?: boolean;
  error?: string | null;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export function UnsavedChangesDialog({
  open,
  dirtyCount,
  busy = false,
  error = null,
  onSave,
  onDiscard,
  onCancel,
}: UnsavedChangesDialogProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCancel();
        }
      }}
    >
      <Dialog.Backdrop />
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>Unsaved changes</Dialog.Title>
          <Dialog.Description>
            {dirtyCount === 1
              ? "There is an unsaved editor tab."
              : `There are ${dirtyCount} unsaved editor tabs.`}
          </Dialog.Description>
        </Dialog.Header>
        <ErrorText message={error} />
        <Dialog.Footer>
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="outline" size="sm" onClick={onDiscard} disabled={busy}>
            Discard
          </Button>
          <Button size="sm" onClick={onSave} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

interface CreateNoteDialogProps {
  open: boolean;
  shapes: Shape[];
  client: ArkClient;
  workspaceId: string;
  onCreated: (note: Awaited<ReturnType<ArkClient["note"]["create"]>>["note"]) => void;
  onClose: () => void;
  reportOutput: (kind: "info" | "error", message: string) => void;
}

export function CreateNoteDialog({
  open,
  shapes,
  client,
  workspaceId,
  onCreated,
  onClose,
  reportOutput,
}: CreateNoteDialogProps) {
  const [title, setTitle] = useState("");
  const [shapeKey, setShapeKey] = useState("note");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const defaultShape = shapes.find((shape) => shape.key === "note") ?? shapes[0];
      setShapeKey(defaultShape?.key ?? "note");
      setTitle("");
      setError(null);
      setBusy(false);
    }
  }, [open, shapes]);

  const shapeItems = shapes.map((shape) => ({ value: shape.key, label: shape.label }));

  const submit = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await client.note.create({
        workspaceId,
        input: { shapeKey, title: title.trim() },
      });
      reportOutput("info", `Created Note "${result.note.title}"`);
      onCreated(result.note);
      onClose();
    } catch (caught) {
      const message = extractIssues(caught)
        .map((issue) => issue.message)
        .join("; ");
      setError(message || errorMessage(caught));
      reportOutput("error", `Create Note failed: ${message || errorMessage(caught)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <Dialog.Backdrop />
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>New Note</Dialog.Title>
          <Dialog.Description>Choose a Shape and title for the new Note.</Dialog.Description>
        </Dialog.Header>
        <div className="flex flex-col gap-1.5">
          <label className="text-muted-foreground text-xs font-medium" htmlFor="create-note-title">
            Title
          </label>
          <Input
            id="create-note-title"
            value={title}
            onValueChange={setTitle}
            aria-label="Title"
            disabled={busy}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-muted-foreground text-xs font-medium" htmlFor="create-note-shape">
            Shape
          </label>
          <Select.Root
            items={shapeItems}
            value={shapeKey}
            onValueChange={(value) => {
              if (typeof value === "string") {
                setShapeKey(value);
              }
            }}
          >
            <Select.Trigger aria-label="Shape" id="create-note-shape">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {shapeItems.map((item) => (
                <Select.Item key={item.value} value={item.value}>
                  {item.label}
                  <Select.ItemIndicator>✓</Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </div>
        <ErrorText message={error} />
        <Dialog.Footer>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" onClick={() => void submit()} disabled={busy}>
            {busy ? "Creating…" : "Create"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

interface CreateShapeDialogProps {
  open: boolean;
  client: ArkClient;
  workspaceId: string;
  onCreated: (shape: Shape) => void;
  onClose: () => void;
  reportOutput: (kind: "info" | "error", message: string) => void;
}

export function CreateShapeDialog({
  open,
  client,
  workspaceId,
  onCreated,
  onClose,
  reportOutput,
}: CreateShapeDialogProps) {
  const [key, setKey] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setKey("");
      setLabel("");
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await client.shape.create({
        workspaceId,
        input: { key: key.trim(), label: label.trim(), fields: [] },
      });
      reportOutput("info", `Created Shape "${result.shape.label}"`);
      onCreated(result.shape);
      onClose();
    } catch (caught) {
      const message = extractIssues(caught)
        .map((issue) => issue.message)
        .join("; ");
      setError(message || errorMessage(caught));
      reportOutput("error", `Create Shape failed: ${message || errorMessage(caught)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <Dialog.Backdrop />
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>New Shape</Dialog.Title>
          <Dialog.Description>
            The key is an immutable lowercase slug; add Fields after creating the Shape.
          </Dialog.Description>
        </Dialog.Header>
        <div className="flex flex-col gap-1.5">
          <label className="text-muted-foreground text-xs font-medium" htmlFor="create-shape-key">
            Key
          </label>
          <Input
            id="create-shape-key"
            value={key}
            onValueChange={setKey}
            placeholder="book"
            aria-label="Key"
            disabled={busy}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-muted-foreground text-xs font-medium" htmlFor="create-shape-label">
            Label
          </label>
          <Input
            id="create-shape-label"
            value={label}
            onValueChange={setLabel}
            placeholder="Book"
            aria-label="Label"
            disabled={busy}
          />
        </div>
        <ErrorText message={error} />
        <Dialog.Footer>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" onClick={() => void submit()} disabled={busy}>
            {busy ? "Creating…" : "Create"}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

interface FolderBrowserDialogProps {
  open: boolean;
  initialDirectory?: string;
  client: ArkClient;
  title: string;
  onSelect: (path: string) => void;
  onClose: () => void;
}

export function FolderBrowserDialog({
  open,
  initialDirectory,
  client,
  title,
  onSelect,
  onClose,
}: FolderBrowserDialogProps) {
  const [current, setCurrent] = useState("");
  const [parent, setParent] = useState<string | null>(null);
  const [directories, setDirectories] = useState<Array<{ name: string; path: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (directory?: string) => {
      setLoading(true);
      setError(null);
      try {
        const listing = await client.workspace.browseDirectories(
          directory === undefined ? {} : { directory },
        );
        setCurrent(listing.current);
        setParent(listing.parent);
        setDirectories(listing.directories);
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setLoading(false);
      }
    },
    [client],
  );

  useEffect(() => {
    if (open) {
      setCreating(false);
      setNewFolderName("");
      void load(initialDirectory);
    }
  }, [open, initialDirectory, load]);

  const createFolder = async () => {
    if (!newFolderName.trim()) {
      setError("Folder name is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await client.workspace.createDirectory({
        parent: current,
        name: newFolderName.trim(),
      });
      setNewFolderName("");
      setCreating(false);
      await load(result.path);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <Dialog.Backdrop />
      <Dialog.Content>
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>Browse folders on the machine running ARK.</Dialog.Description>
        </Dialog.Header>
        <div className="border-border bg-muted/40 flex items-center justify-between gap-2 rounded-md border px-2.5 py-2">
          <span className="truncate font-mono text-xs" title={current}>
            {current || "…"}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={parent === null || loading}
            onClick={() => {
              if (parent) {
                void load(parent);
              }
            }}
          >
            Up
          </Button>
        </div>
        <ErrorText message={error} />
        <div className="border-border flex max-h-64 min-h-32 flex-col gap-1 overflow-y-auto rounded-md border p-1">
          {loading ? (
            <p className="text-muted-foreground m-0 p-2 text-xs">Loading…</p>
          ) : directories.length === 0 ? (
            <p className="text-muted-foreground m-0 p-2 text-xs">No subfolders.</p>
          ) : (
            directories.map((directory) => (
              <button
                key={directory.path}
                type="button"
                className="hover:bg-accent focus-visible:outline-ring flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs focus-visible:outline-2"
                onClick={() => void load(directory.path)}
              >
                <FolderIcon className="text-muted-foreground" />
                <span className="truncate">{directory.name}</span>
              </button>
            ))
          )}
        </div>
        {creating ? (
          <div className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1">
              <label
                className="text-muted-foreground text-xs font-medium"
                htmlFor="new-folder-name"
              >
                New folder name
              </label>
              <Input
                id="new-folder-name"
                value={newFolderName}
                onValueChange={setNewFolderName}
                aria-label="New folder name"
                disabled={busy}
              />
            </div>
            <Button size="sm" onClick={() => void createFolder()} disabled={busy}>
              Create folder
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCreating(false)} disabled={busy}>
              Cancel
            </Button>
          </div>
        ) : null}
        <Dialog.Footer>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCreating(true)}
            disabled={busy || loading}
          >
            New Folder
          </Button>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={busy || loading || current.length === 0}
            onClick={() => {
              if (current) {
                onSelect(current);
                onClose();
              }
            }}
          >
            Select This Folder
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  );
}

interface CreateWorkspaceDialogProps {
  open: boolean;
  defaultWorkspaceDir: string;
  client: ArkClient;
  onClose: () => void;
  onCreated: (workspace: WorkspaceEntry, registry: WorkspaceRegistry) => void;
  onDefaultDirChanged: (registry: WorkspaceRegistry) => void;
  reportOutput: (kind: "info" | "error", message: string) => void;
}

type FolderBrowserTarget = "workspace" | "default";

export function CreateWorkspaceDialog({
  open,
  defaultWorkspaceDir,
  client,
  onClose,
  onCreated,
  onDefaultDirChanged,
  reportOutput,
}: CreateWorkspaceDialogProps) {
  const [name, setName] = useState("");
  const [pickedDirectory, setPickedDirectory] = useState<string | null>(null);
  const [defaultDir, setDefaultDir] = useState(defaultWorkspaceDir);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [browserTarget, setBrowserTarget] = useState<FolderBrowserTarget | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setPickedDirectory(null);
      setDefaultDir(defaultWorkspaceDir);
      setError(null);
      setBusy(false);
      setBrowserTarget(null);
    }
  }, [open, defaultWorkspaceDir]);

  const preview = pickedDirectory ?? (name.trim() ? joinPath(defaultDir, name.trim()) : defaultDir);

  const applyPickedDirectory = (directory: string) => {
    setPickedDirectory(directory);
    setName(basename(directory));
    setError(null);
  };

  const chooseDirectory = async (target: FolderBrowserTarget) => {
    const initial = target === "workspace" ? defaultDir : defaultDir;
    try {
      const result = await client.system.pickDirectory({ initialDirectory: initial });
      if (result.path === null) {
        return;
      }
      if (target === "workspace") {
        applyPickedDirectory(result.path);
      } else {
        try {
          const registry = await client.workspace.setDefaultWorkspaceDir({
            directory: result.path,
          });
          setDefaultDir(registry.defaultWorkspaceDir);
          onDefaultDirChanged(registry);
        } catch (caught) {
          setError(errorMessage(caught));
        }
      }
    } catch (caught) {
      reportOutput(
        "info",
        `Native folder picker unavailable (${errorMessage(caught)}); opening the in-app folder browser.`,
      );
      setBrowserTarget(target);
    }
  };

  const handleBrowserSelect = async (directory: string) => {
    const target = browserTarget;
    setBrowserTarget(null);
    if (target === "workspace") {
      applyPickedDirectory(directory);
      return;
    }
    if (target === "default") {
      try {
        const registry = await client.workspace.setDefaultWorkspaceDir({ directory });
        setDefaultDir(registry.defaultWorkspaceDir);
        onDefaultDirChanged(registry);
      } catch (caught) {
        setError(errorMessage(caught));
      }
    }
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Workspace Name is required.");
      return;
    }
    if (!isFilesystemSafeName(trimmed)) {
      setError("Workspace Name must be a valid single folder name (no path separators).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = pickedDirectory
        ? await client.workspace.create({
            name: trimmed,
            source: "picked",
            workspace: pickedDirectory,
          })
        : await client.workspace.create({ name: trimmed, source: "default" });
      reportOutput("info", `Registered ARK Workspace "${result.workspace.name}"`);
      onCreated(result.workspace, result.registry);
      onClose();
    } catch (caught) {
      const code = errorCode(caught);
      const message = extractIssues(caught)
        .map((issue) => issue.message)
        .join("; ");
      const text = message || errorMessage(caught);
      setError(code ? `${text} (${code})` : text);
      reportOutput("error", `Create Workspace failed: ${text}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            onClose();
          }
        }}
      >
        <Dialog.Backdrop />
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>Create Workspace</Dialog.Title>
            <Dialog.Description>
              Choose a Workspace Name and the directory that will hold its data.
            </Dialog.Description>
          </Dialog.Header>
          <div className="flex flex-col gap-1.5">
            <label className="text-muted-foreground text-xs font-medium" htmlFor="workspace-name">
              Workspace Name
            </label>
            <Input
              id="workspace-name"
              value={name}
              onValueChange={setName}
              aria-label="Workspace Name"
              placeholder="my-workspace"
              disabled={busy}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-xs font-medium">Workspace Directory</span>
            <div
              className="border-border bg-muted/40 truncate rounded-md border px-2.5 py-2 font-mono text-xs"
              title={preview}
            >
              {preview}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void chooseDirectory("workspace")}
              >
                Select from Files
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void chooseDirectory("default")}
              >
                Change Default Workspace Directory
              </Button>
            </div>
          </div>
          <ErrorText message={error} />
          <Dialog.Footer>
            <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void submit()} disabled={busy}>
              {busy ? "Creating…" : "Create"}
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
      <FolderBrowserDialog
        open={browserTarget !== null}
        initialDirectory={defaultDir}
        client={client}
        title={
          browserTarget === "default"
            ? "Change Default Workspace Directory"
            : "Select Workspace Directory"
        }
        onSelect={(path) => void handleBrowserSelect(path)}
        onClose={() => setBrowserTarget(null)}
      />
    </>
  );
}

interface WorkspaceManagerDialogProps {
  open: boolean;
  registry: WorkspaceRegistry;
  activeWorkspaceId?: string;
  client: ArkClient;
  onClose: () => void;
  onSwitch: (workspaceId: string) => void;
  onCreate: () => void;
  onRegistryUpdated: (registry: WorkspaceRegistry) => void;
  onActiveRemoved: (workspaceId: string, registry: WorkspaceRegistry) => void;
  reportOutput: (kind: "info" | "error", message: string) => void;
}

export function WorkspaceManagerDialog({
  open,
  registry,
  activeWorkspaceId,
  client,
  onClose,
  onSwitch,
  onCreate,
  onRegistryUpdated,
  onActiveRemoved,
  reportOutput,
}: WorkspaceManagerDialogProps) {
  const [removeTarget, setRemoveTarget] = useState<WorkspaceEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [localDefaultDir, setLocalDefaultDir] = useState(registry.defaultWorkspaceDir);

  useEffect(() => {
    if (open) {
      setRemoveTarget(null);
      setError(null);
      setBusy(false);
      setLocalDefaultDir(registry.defaultWorkspaceDir);
    }
  }, [open, registry.defaultWorkspaceDir]);

  const changeDefaultDir = async () => {
    try {
      const result = await client.system.pickDirectory({
        initialDirectory: localDefaultDir,
      });
      if (result.path === null) {
        return;
      }
      try {
        const next = await client.workspace.setDefaultWorkspaceDir({ directory: result.path });
        setLocalDefaultDir(next.defaultWorkspaceDir);
        onRegistryUpdated(next);
        reportOutput("info", `Default Workspace Directory set to ${next.defaultWorkspaceDir}`);
      } catch (caught) {
        setError(errorMessage(caught));
      }
    } catch (caught) {
      reportOutput(
        "info",
        `Native folder picker unavailable (${errorMessage(caught)}); opening the in-app folder browser.`,
      );
      setFallbackOpen(true);
    }
  };

  const removeWorkspace = async () => {
    if (!removeTarget) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await client.workspace.unregister({ workspaceId: removeTarget.id });
      const removed = removeTarget;
      setRemoveTarget(null);
      onRegistryUpdated(next);
      reportOutput("info", `Removed ARK Workspace "${removed.name}" from ARK`);
      if (activeWorkspaceId === removed.id) {
        onActiveRemoved(removed.id, next);
      }
    } catch (caught) {
      setError(errorMessage(caught));
      reportOutput("error", `Remove Workspace failed: ${errorMessage(caught)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            onClose();
          }
        }}
      >
        <Dialog.Backdrop />
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>Workspaces</Dialog.Title>
            <Dialog.Description>
              Switch, create or remove registered ARK Workspaces.
            </Dialog.Description>
          </Dialog.Header>
          <div className="flex flex-col gap-2">
            <span className="text-muted-foreground text-xs font-medium">
              Default Workspace Directory
            </span>
            <div className="flex items-center gap-2">
              <span
                className="border-border bg-muted/40 min-w-0 flex-1 truncate rounded-md border px-2.5 py-2 font-mono text-xs"
                title={localDefaultDir}
              >
                {localDefaultDir}
              </span>
              <Button variant="outline" size="sm" onClick={() => void changeDefaultDir()}>
                Change Default Workspace Directory
              </Button>
            </div>
          </div>
          <ErrorText message={error} />
          <div className="border-border flex max-h-72 flex-col gap-1 overflow-y-auto rounded-md border p-1">
            {registry.workspaces.length === 0 ? (
              <p className="text-muted-foreground m-0 p-3 text-xs">
                No ARK Workspaces registered yet.
              </p>
            ) : (
              registry.workspaces.map((workspace) => {
                const active = workspace.id === activeWorkspaceId;
                return (
                  <div
                    key={workspace.id}
                    className="hover:bg-accent/60 flex items-center gap-2 rounded-sm px-2 py-2"
                  >
                    <button
                      type="button"
                      className="focus-visible:outline-ring min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-2"
                      onClick={() => {
                        onSwitch(workspace.id);
                      }}
                    >
                      <div className="truncate text-xs font-medium">
                        {workspace.name}
                        {active ? " (active)" : ""}
                      </div>
                      <div
                        className="text-muted-foreground truncate font-mono text-[11px]"
                        title={workspace.workspace}
                      >
                        {workspace.workspace}
                      </div>
                    </button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRemoveTarget(workspace)}
                      aria-label={`Remove ${workspace.name} from ARK`}
                    >
                      Remove from ARK
                    </Button>
                  </div>
                );
              })
            )}
          </div>
          <Dialog.Footer>
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onClose();
                onCreate();
              }}
            >
              Create Workspace
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>
      <ConfirmDialog
        open={removeTarget !== null}
        title="Remove from ARK?"
        description={
          removeTarget
            ? `"${removeTarget.name}" will be removed from the Workspace Registry. Its directory and Shape data are not deleted.`
            : ""
        }
        confirmLabel="Remove from ARK"
        destructive
        busy={busy}
        error={error}
        onConfirm={() => void removeWorkspace()}
        onCancel={() => setRemoveTarget(null)}
      />
      <FolderBrowserDialog
        open={fallbackOpen}
        initialDirectory={localDefaultDir}
        client={client}
        title="Change Default Workspace Directory"
        onSelect={(path) => {
          void (async () => {
            try {
              const next = await client.workspace.setDefaultWorkspaceDir({ directory: path });
              setLocalDefaultDir(next.defaultWorkspaceDir);
              onRegistryUpdated(next);
              reportOutput(
                "info",
                `Default Workspace Directory set to ${next.defaultWorkspaceDir}`,
              );
            } catch (caught) {
              setError(errorMessage(caught));
            }
          })();
        }}
        onClose={() => setFallbackOpen(false)}
      />
    </>
  );
}
