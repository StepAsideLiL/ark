"use client";

import type { ArkClient, WorkspaceEntry, WorkspaceRegistry } from "@ark/core";

import { useTheme } from "@ark/ui/react/hooks/use-theme";
import { Button } from "@ark/ui/react/ui/button";
import { useCallback, useEffect, useMemo, useState } from "react";

import { CreateWorkspaceDialog, WorkspaceManagerDialog } from "./components/dialogs.tsx";
import { Workbench, type ConnectionState } from "./components/workbench.tsx";
import { appendOutput, type OutputLogState } from "./lib/output-log.ts";
import {
  readLastWorkspaceId,
  readTheme,
  writeLastWorkspaceId,
  writeTheme,
} from "./lib/persistence.ts";
import { parsePathname, titleForPathname, workspacePath } from "./lib/routing.ts";
import { createArkClient } from "./rpc/client.ts";

export interface AppProps {
  initialPathname?: string;
}

export function App({ initialPathname = "/" }: AppProps) {
  const client = useMemo<ArkClient>(() => createArkClient(), []);
  const { theme, setTheme, toggleTheme } = useTheme("light");
  const [pathname, setPathname] = useState(initialPathname);
  const [registry, setRegistry] = useState<WorkspaceRegistry | null>(null);
  const [registryLoading, setRegistryLoading] = useState(true);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [output, setOutput] = useState<OutputLogState>({ nextId: 1, entries: [] });
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);

  const reportOutput = useCallback((kind: "info" | "error", message: string) => {
    setOutput((previous) => appendOutput(previous, kind, message));
  }, []);

  const clearOutput = useCallback(() => {
    setOutput((previous) => ({ nextId: previous.nextId, entries: [] }));
  }, []);

  const refreshRegistry = useCallback(async () => {
    setRegistryLoading(true);
    try {
      const [nextRegistry] = await Promise.all([
        client.workspace.registry(),
        client.system.health(),
      ]);
      setRegistry(nextRegistry);
      setRegistryError(null);
      setConnection("connected");
    } catch (caught) {
      setConnection("error");
      const message = caught instanceof Error ? caught.message : String(caught);
      setRegistryError(message);
      reportOutput("error", `Registry load failed: ${message}`);
    } finally {
      setRegistryLoading(false);
    }
  }, [client, reportOutput]);

  useEffect(() => {
    void refreshRegistry();
  }, [refreshRegistry]);

  useEffect(() => {
    const storedTheme = readTheme();
    if (storedTheme && storedTheme !== theme) {
      setTheme(storedTheme);
    }
    // Apply the stored theme only after hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    writeTheme(theme);
  }, [theme]);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    document.title = titleForPathname(pathname);
    const route = parsePathname(pathname);
    if (route.kind === "workspace") {
      writeLastWorkspaceId(route.workspaceId);
    }
  }, [pathname]);

  const route = parsePathname(pathname);

  useEffect(() => {
    if (route.kind !== "chooser" || !registry) {
      return;
    }
    const last = readLastWorkspaceId();
    if (last && registry.workspaces.some((workspace) => workspace.id === last)) {
      const path = workspacePath(last);
      window.history.replaceState(null, "", path);
      setPathname(path);
    }
  }, [route.kind, registry]);

  const navigate = useCallback((nextPathname: string) => {
    if (window.location.pathname !== nextPathname) {
      window.history.pushState(null, "", nextPathname);
    }
    setPathname(nextPathname);
  }, []);

  const activeWorkspace: WorkspaceEntry | undefined =
    route.kind === "workspace"
      ? registry?.workspaces.find((workspace) => workspace.id === route.workspaceId)
      : undefined;

  let content;
  if (route.kind === "not-found") {
    content = (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6">
        <h1 className="m-0 text-lg font-semibold">Page not found</h1>
        <p className="text-muted-foreground m-0 text-sm">That ARK route does not exist.</p>
        <Button size="sm" onClick={() => navigate("/")}>
          Go to Workspaces
        </Button>
      </main>
    );
  } else if (route.kind === "workspace") {
    if (!registry) {
      content = (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6">
          {registryError ? (
            <>
              <p role="alert" className="text-destructive m-0 text-sm">
                {registryError}
              </p>
              <Button size="sm" onClick={() => void refreshRegistry()}>
                Retry
              </Button>
            </>
          ) : (
            <p className="text-muted-foreground m-0 text-sm">Loading ARK…</p>
          )}
        </main>
      );
    } else if (!activeWorkspace) {
      content = (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6">
          <h1 className="m-0 text-lg font-semibold">Workspace not found</h1>
          <p className="text-muted-foreground m-0 text-sm">
            This ARK Workspace is not in the Workspace Registry.
          </p>
          <Button size="sm" onClick={() => navigate("/")}>
            Go to Workspaces
          </Button>
        </main>
      );
    } else {
      content = (
        <Workbench
          key={activeWorkspace.id}
          workspace={activeWorkspace}
          registry={registry}
          client={client}
          theme={theme}
          onToggleTheme={toggleTheme}
          output={output}
          connection={connection}
          reportOutput={reportOutput}
          clearOutput={clearOutput}
          onNavigate={navigate}
          onRegistryUpdated={(next) => setRegistry(next)}
        />
      );
    }
  } else {
    content = (
      <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 p-6">
        <header className="flex flex-col gap-1">
          <h1 className="m-0 text-2xl font-semibold tracking-tight">ARK</h1>
          <p className="text-muted-foreground m-0 text-sm">
            Choose an ARK Workspace or create one in a directory.
          </p>
        </header>
        {registryError ? (
          <p role="alert" className="text-destructive m-0 text-sm">
            {registryError}
          </p>
        ) : null}
        {registryLoading && !registry ? (
          <p className="text-muted-foreground m-0 text-sm">Loading Workspaces…</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setCreateWorkspaceOpen(true)} disabled={!registry}>
                Create Workspace
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setManagerOpen(true)}
                disabled={!registry}
              >
                Manage Workspaces
              </Button>
            </div>
            {registry && registry.workspaces.length === 0 ? (
              <section className="border-border bg-card text-card-foreground rounded-lg border p-4">
                <p className="text-muted-foreground m-0 text-sm">
                  No ARK Workspaces yet. Create one to choose a directory and start writing Notes.
                </p>
              </section>
            ) : registry ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {registry.workspaces.map((workspace) => (
                  <li key={workspace.id}>
                    <button
                      type="button"
                      className="border-border bg-card text-card-foreground hover:bg-accent focus-visible:outline-ring flex w-full cursor-pointer flex-col gap-1 rounded-md border p-3 text-left focus-visible:outline-2"
                      onClick={() => navigate(workspacePath(workspace.id))}
                    >
                      <span className="text-sm font-medium">{workspace.name}</span>
                      <span
                        className="text-muted-foreground truncate font-mono text-xs"
                        title={workspace.workspace}
                      >
                        {workspace.workspace}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </main>
    );
  }

  return (
    <>
      {content}
      {registry ? (
        <>
          <CreateWorkspaceDialog
            open={createWorkspaceOpen}
            defaultWorkspaceDir={registry.defaultWorkspaceDir}
            client={client}
            onClose={() => setCreateWorkspaceOpen(false)}
            onCreated={(workspace, nextRegistry) => {
              setRegistry(nextRegistry);
              navigate(workspacePath(workspace.id));
            }}
            onDefaultDirChanged={(nextRegistry) => setRegistry(nextRegistry)}
            reportOutput={reportOutput}
          />
          <WorkspaceManagerDialog
            open={managerOpen}
            registry={registry}
            client={client}
            onClose={() => setManagerOpen(false)}
            onSwitch={(workspaceId) => {
              setManagerOpen(false);
              navigate(workspacePath(workspaceId));
            }}
            onCreate={() => setCreateWorkspaceOpen(true)}
            onRegistryUpdated={(nextRegistry) => setRegistry(nextRegistry)}
            onActiveRemoved={() => navigate("/")}
            reportOutput={reportOutput}
          />
        </>
      ) : null}
    </>
  );
}

export default App;
