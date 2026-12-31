# @ark/core architecture

Workspace registry, per-Workspace Shape stores and the transport-agnostic oRPC contract for ARK.

## Purpose

`@ark/core` owns all domain, persistence and API-contract logic shared by ARK clients. It has no React, HTTP server, SSR or CLI code. `@ark/webapp` owns the Bun server, HTTP adapter, OS-native folder picker, CLI and UI. See [ADR 0006](../../../docs/adr/0006-transport-agnostic-typed-rpc.md) and [ADR 0007](../../../docs/adr/0007-ark-workspace-registry-and-storage.md).

## Public API

`src/index.ts` is the only public entry point. The main exports are:

- `createArkCore(options)` — eagerly loads and validates the registry, then returns `{ service, router, close }`.
  - Options: `configDir`, `dataDir`, `migrationsFolder`, `pickDirectory` (all injectable for tests and bundled builds). Default paths come from `envPaths(".ark", { suffix: "" })`.
- `createArkRouter(...)`, `WorkspaceService`, `browseDirectories`, `createSubdirectory`, `validateDirectoryName`, `resolveCorePaths`, `workspaceStoreFile`, `loadRegistry`, `parseRegistry`, `writeRegistry`.
- Error classes and codes: `ConfigValidationError`, `WorkspaceNotFoundError`, `WorkspaceConflictError`, `WorkspaceValidationError`, `DirectoryUnavailableError`, `DirectoryPickerUnavailableError`.
- Zod schemas and inferred input types for the RPC contract (`workspaceCreateInputSchema`, `shapeInputSchema`, `noteQueryInputSchema`, etc.).
- Re-exported `@ark/shape` domain types/errors (`Shape`, `Note`, `FieldKind`, `FieldValue`, `ShapeInput`, `ValidationIssue`, `ShapeError` subclasses, etc.) and `type ArkClient` (the oRPC `RouterClient` type for the browser).
- `DirectoryPicker` port type: `(initialDirectory?: string) => Promise<string | null>`; `null` means cancel. Core never spawns native dialogs.

## OS Config and Workspace Registry

- OS Config dir and registry file: `<paths.config>` and `<paths.config>/workspace.json`.
- First run creates `<paths.config>/workspace.json` with `defaultWorkspaceDir = <paths.data>/workspaces` and creates both directories.
- Schema is strict Zod: `{ defaultWorkspaceDir: absolute string, workspaces: Array<{ id: uuid, name: nonempty string, workspace: absolute string, createdAt: ISO datetime }> }`, with unique IDs and canonical paths.
- Malformed JSON/schema fails eagerly with `ConfigValidationError`; the file is never reset automatically.
- Reads prune entries whose directory is missing/non-directory and atomically rewrite the registry (temp file + rename). Writes validate first.
- Each Workspace's Shape store lives at `<workspace>/.ark/shape.db`; the directory itself is never used as a recognition marker — registry membership is the only recognition.
- `WorkspaceService.createDefault({ name })` creates `<defaultWorkspaceDir>/<name>`, initializes `.ark/shape.db` and registers it; an existing folder/registered path is a conflict (existing folders are adopted only via `createPicked`).
- `WorkspaceService.createPicked({ name, workspace })` adopts the selected directory itself, opens/creates `.ark/shape.db` (reopening existing data) and registers it; failure leaves the registry unchanged and only removes a `.ark` directory ARK just created.
- Shape stores are opened lazily per Workspace, closed on unregister/prune/`close()`.
- `setDefaultWorkspaceDir` only changes the preference; `unregister` removes only the registry entry and leaves directory/data intact.

## RPC contract

The router is built with oRPC 2 `os` procedures and Zod input/output schemas; handlers run through an error mapper to `ORPCError` codes (`validation` with issues, `not-found`, `conflict`, `destructive-change-required`, `workspace-not-found`, `workspace-conflict`, `workspace-validation`, `config-invalid`, `directory-unavailable`, `picker-unavailable`, `internal`). Workspace-scoped procedures take explicit `workspaceId`. Procedure groups:

- `workspace`: `registry`, `create`, `unregister`, `setDefaultWorkspaceDir`, `browseDirectories`, `createDirectory`
- `shape`: `list`, `get`, `create`, `update`, `delete`
- `note`: `query`, `get`, `create`, `update`, `delete`
- `system`: `health`, `pickDirectory` (uses the injected port)

The same `ArkRouter` can be mounted with `@orpc/server/fetch` now or `@orpc/server/websocket` later without changing procedures.

## Structure

- `src/index.ts` — public entry point and `createArkCore`
- `src/paths.ts` — env-paths resolution and path overrides
- `src/registry-schema.ts` — strict Zod registry/Workspace entry schema and canonical path helper
- `src/registry.ts` — load/validate/prune/atomic write; store file path helper
- `src/workspace-service.ts` — Workspace lifecycle, default/picked creation, lazy Shape stores
- `src/directory-browser.ts` — directory listing/mkdir validation helpers used by the fallback browser
- `src/errors.ts` — typed domain errors and codes
- `src/rpc/contract.ts` — Zod schemas for procedure inputs/outputs
- `src/rpc/router.ts` — oRPC router factory, picker port and error mapping
- `test/` — Bun tests using temp dirs (no GUI dialogs)

## Tooling

- Exports TypeScript source directly through `exports`; `build` emits `dist/` for verification only.
- Shared testing/tooling versions come from root catalogs; `@ark/shape`, `@orpc/server`, `env-paths` and `zod` are direct dependencies of this package.
- Tests live in `test/`, never in `src/`.
