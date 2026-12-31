import { createRouterClient, ORPCError } from "@orpc/server";
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  ConfigValidationError,
  DirectoryPickerUnavailableError,
  browseDirectories,
  createArkCore,
  createSubdirectory,
} from "../src/index.ts";

const tempDirs: string[] = [];

function tempDir(prefix = "ark-core-"): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // SQLite files on Windows can remain locked after close; temp cleanup is best-effort.
    }
  }
});

function coreOptions() {
  const root = tempDir();
  return {
    configDir: join(root, "config", ".ark"),
    dataDir: join(root, "data", ".ark"),
  };
}

async function expectOrpcCode(
  promise: Promise<unknown>,
  code: string,
): Promise<ORPCError<string, unknown>> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ORPCError);
    expect((error as ORPCError<string, unknown>).code).toBe(code);
    return error as ORPCError<string, unknown>;
  }
  throw new Error(`Expected ORPCError with code ${code}`);
}

describe("@ark/core registry and workspace lifecycle", () => {
  test("creates defaults on first run", () => {
    const options = coreOptions();
    const core = createArkCore(options);
    const registry = core.service.getRegistry();
    expect(registry).toEqual({
      defaultWorkspaceDir: join(options.dataDir, "workspaces"),
      workspaces: [],
    });
    expect(existsSync(join(options.configDir, "workspace.json"))).toBe(true);
    expect(existsSync(registry.defaultWorkspaceDir)).toBe(true);
    core.close();
  });

  test("fails fast on malformed or invalid workspace.json without overwriting it", () => {
    const options = coreOptions();
    mkdirSync(options.configDir, { recursive: true });
    const registryFile = join(options.configDir, "workspace.json");
    writeFileSync(registryFile, "{not json", "utf8");
    expect(() => createArkCore(options)).toThrow(ConfigValidationError);
    expect(readFileSync(registryFile, "utf8")).toBe("{not json");

    writeFileSync(
      registryFile,
      JSON.stringify({ defaultWorkspaceDir: "relative", workspaces: [], extra: true }),
      "utf8",
    );
    expect(() => createArkCore(options)).toThrow(ConfigValidationError);
  });

  test("rejects duplicate IDs and Workspace directories", () => {
    const options = coreOptions();
    const workspaceDir = join(options.dataDir, "workspaces", "alpha");
    mkdirSync(workspaceDir, { recursive: true });
    mkdirSync(options.configDir, { recursive: true });
    const id = crypto.randomUUID();
    const entry = {
      id,
      name: "alpha",
      workspace: workspaceDir,
      createdAt: new Date().toISOString(),
    };
    writeFileSync(
      join(options.configDir, "workspace.json"),
      JSON.stringify({
        defaultWorkspaceDir: join(options.dataDir, "workspaces"),
        workspaces: [entry, { ...entry, workspace: `${workspaceDir}/` }],
      }),
      "utf8",
    );
    expect(() => createArkCore(options)).toThrow(ConfigValidationError);
  });

  test("prunes missing Workspace directories on read", () => {
    const options = coreOptions();
    mkdirSync(options.configDir, { recursive: true });
    mkdirSync(join(options.dataDir, "workspaces"), { recursive: true });
    writeFileSync(
      join(options.configDir, "workspace.json"),
      JSON.stringify({
        defaultWorkspaceDir: join(options.dataDir, "workspaces"),
        workspaces: [
          {
            id: crypto.randomUUID(),
            name: "missing",
            workspace: join(options.dataDir, "workspaces", "does-not-exist"),
            createdAt: new Date().toISOString(),
          },
        ],
      }),
      "utf8",
    );
    const reopened = createArkCore(options);
    expect(reopened.service.getRegistry().workspaces).toEqual([]);
    const onDisk = JSON.parse(readFileSync(join(options.configDir, "workspace.json"), "utf8"));
    expect(onDisk.workspaces).toEqual([]);
    reopened.close();
  });

  test("default create initializes .ark/shape.db and rejects existing or registered paths", async () => {
    const options = coreOptions();
    const core = createArkCore(options);
    const created = core.service.createDefault({ name: "my-workspace" });
    expect(created.workspace).toMatchObject({
      name: "my-workspace",
      workspace: join(options.dataDir, "workspaces", "my-workspace"),
    });
    expect(created.workspace.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(existsSync(join(created.workspace.workspace, ".ark", "shape.db"))).toBe(true);
    expect(() => core.service.createDefault({ name: "my-workspace" })).toThrow(
      /already registered/,
    );
    mkdirSync(join(options.dataDir, "workspaces", "existing"), { recursive: true });
    expect(() => core.service.createDefault({ name: "existing" })).toThrow(/already exists/);
    expect(() => core.service.createDefault({ name: "../bad" })).toThrow(/valid directory name/);
    expect(() => core.service.createDefault({ name: "" })).toThrow(/required/);
    core.close();
  });

  test("picked create adopts the selected directory and reopens existing data", () => {
    const firstOptions = coreOptions();
    const first = createArkCore(firstOptions);
    const original = first.service.createDefault({ name: "shared" });
    const store = first.service.getStore(original.workspace.id);
    const note = store.createNote({ title: "Existing note", body: "kept intact" });
    first.close();

    const secondOptions = coreOptions();
    const second = createArkCore(secondOptions);
    const adopted = second.service.createPicked({
      name: "adopted",
      workspace: original.workspace.workspace,
    });
    expect(adopted.workspace.workspace).toBe(original.workspace.workspace);
    expect(second.service.getStore(adopted.workspace.id).getNote(note.id).title).toBe(
      "Existing note",
    );
    expect(() =>
      second.service.createPicked({ name: "again", workspace: original.workspace.workspace }),
    ).toThrow(/already registered/);

    const filePath = join(tempDir(), "file.txt");
    writeFileSync(filePath, "x", "utf8");
    expect(() => second.service.createPicked({ name: "file", workspace: filePath })).toThrow(
      /not a directory/,
    );
    second.close();
  });

  test("unregister removes only the registry entry and leaves data in place", () => {
    const options = coreOptions();
    const core = createArkCore(options);
    const created = core.service.createDefault({ name: "keep-data" });
    const registry = core.service.unregister(created.workspace.id);
    expect(registry.workspaces).toEqual([]);
    expect(existsSync(join(created.workspace.workspace, ".ark", "shape.db"))).toBe(true);
    expect(() => core.service.getStore(created.workspace.id)).toThrow(/not found/);
    core.close();
  });

  test("changing defaultWorkspaceDir updates only the preference", () => {
    const options = coreOptions();
    const newDefault = join(tempDir(), "other");
    mkdirSync(newDefault, { recursive: true });
    const core = createArkCore(options);
    const created = core.service.createDefault({ name: "alpha" });
    const registry = core.service.setDefaultWorkspaceDir(newDefault);
    expect(registry.defaultWorkspaceDir).toBe(newDefault);
    expect(registry.workspaces[0]).toEqual(created.workspace);
    expect(() => core.service.setDefaultWorkspaceDir(join(tempDir(), "missing"))).toThrow(
      /does not exist/,
    );
    core.close();
  });
});

describe("@ark/core directory browser and RPC router", () => {
  test("browses directories and creates a subdirectory", () => {
    const options = coreOptions();
    const core = createArkCore(options);
    const result = browseDirectories(join(options.dataDir, "workspaces"));
    expect(result.current).toBe(join(options.dataDir, "workspaces"));
    expect(result.parent).not.toBeNull();
    const target = createSubdirectory(result.current, "new-folder");
    expect(existsSync(target)).toBe(true);
    expect(() => createSubdirectory(result.current, "new-folder")).toThrow(/already exists/);
    expect(() => createSubdirectory(result.current, "../escape")).toThrow(/valid directory name/);
    const listingWithChildren = browseDirectories(result.current);
    expect(listingWithChildren.directories.map((entry) => entry.name)).toEqual(["new-folder"]);
    core.close();
  });

  test("RPC creates Workspace, edits Shapes and Notes, and maps errors", async () => {
    const options = coreOptions();
    const core = createArkCore(options);
    const client = createRouterClient(core.router);

    const empty = await client.workspace.registry();
    expect(empty.workspaces).toEqual([]);

    const created = await client.workspace.create({ name: "rpc-workspace", source: "default" });
    const workspaceId = created.workspace.id;

    const shapeResult = await client.shape.create({
      workspaceId,
      input: {
        key: "book",
        label: "Book",
        fields: [
          { key: "pages", label: "Pages", kind: "number" },
          {
            key: "status",
            label: "Status",
            kind: "select",
            options: [{ key: "read", label: "Read" }],
          },
        ],
      },
    });
    expect(shapeResult.shape.key).toBe("book");

    const noteResult = await client.note.create({
      workspaceId,
      input: {
        shapeKey: "book",
        title: "Dune",
        body: "A desert planet saga",
        fields: { pages: 412, status: "read" },
      },
    });
    expect(noteResult.note.title).toBe("Dune");

    const search = await client.note.query({ workspaceId, search: "desert" });
    expect(search.total).toBe(1);
    expect(search.items[0]?.id).toBe(noteResult.note.id);

    const shapes = await client.shape.list({ workspaceId });
    expect(shapes.shapes).toHaveLength(2);

    const destructive = await expectOrpcCode(
      client.shape.update({
        workspaceId,
        key: "book",
        input: {
          key: "book",
          label: "Book",
          fields: [
            {
              key: "status",
              label: "Status",
              kind: "select",
              options: [{ key: "read", label: "Read" }],
            },
          ],
        },
      }),
      "destructive-change-required",
    );
    expect(destructive.code).toBe("destructive-change-required");

    const updated = await client.shape.update({
      workspaceId,
      key: "book",
      destructive: true,
      input: {
        key: "book",
        label: "Book",
        fields: [
          {
            key: "status",
            label: "Status",
            kind: "select",
            options: [{ key: "read", label: "Read" }],
          },
        ],
      },
    });
    expect(updated.shape.fields).toHaveLength(1);
    const afterDestructive = await client.note.get({ workspaceId, id: noteResult.note.id });
    expect(afterDestructive.note.fields).toEqual({ status: "read" });

    await expectOrpcCode(
      client.note.get({ workspaceId: crypto.randomUUID(), id: noteResult.note.id }),
      "workspace-not-found",
    );
    await expectOrpcCode(client.note.create({ workspaceId, input: { title: "" } }), "validation");

    const removed = await client.workspace.unregister({ workspaceId });
    expect(removed.workspaces).toEqual([]);
    core.close();
  });

  test("picker port handles cancel, unavailable and selection", async () => {
    const options = coreOptions();
    const cancelCore = createArkCore({ ...options, pickDirectory: async () => null });
    const cancelClient = createRouterClient(cancelCore.router);
    expect(await cancelClient.system.pickDirectory({})).toEqual({ path: null });
    cancelCore.close();

    const unavailableCore = createArkCore(options);
    const unavailableClient = createRouterClient(unavailableCore.router);
    await expectOrpcCode(unavailableClient.system.pickDirectory({}), "picker-unavailable");
    unavailableCore.close();

    const selectedCore = createArkCore({
      ...coreOptions(),
      pickDirectory: async (initial) => {
        expect(initial).toBe("./start");
        return "/selected/folder";
      },
    });
    const selectedClient = createRouterClient(selectedCore.router);
    expect(await selectedClient.system.pickDirectory({ initialDirectory: "./start" })).toEqual({
      path: "/selected/folder",
    });
    selectedCore.close();

    const throwingCore = createArkCore({
      ...coreOptions(),
      pickDirectory: async () => {
        throw new DirectoryPickerUnavailableError("no dialog");
      },
    });
    const throwingClient = createRouterClient(throwingCore.router);
    await expectOrpcCode(throwingClient.system.pickDirectory({}), "picker-unavailable");
    throwingCore.close();
  });
});
