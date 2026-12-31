# AGENTS.md

## Commands

- Dev server: `bun apps/webapp/src/cli.ts` from the repo root (add `--no-open` to skip the browser) · from repo root: `bun run dev:webapp`
- Build single-file executable: `bun run build` (`bun build.ts`, output `dist/ark` or `dist/ark.exe`) · from repo root: `bun run --filter @ark/webapp build`
- Production preview: run the built executable directly from any directory, e.g. `apps/webapp/dist/ark.exe`
- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/webapp typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/webapp lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/webapp test`
- Unified check from repo root: `bun run check`

## Layout

- `src/cli.ts` is the only CLI entry (`ark`); flags `--port`, `--no-open`, no subcommands; starts one foreground server for all registered Workspaces and opens the browser
- `server.ts` creates the core, mounts the oRPC Fetch handler at `/rpc`, serves the internal HTML shell at `/_ark/shell`, the SSR catch-all `/*` and `/favicon.ico`; `ssr-server.tsx` streams React SSR into the Bun-processed shell; `build.ts` compiles the single-file executable and embeds the Shape migrations
- `src/server/native-picker.ts` spawns the OS-native folder dialog (PowerShell on Windows, `osascript` on macOS, `zenity`/`kdialog` on Linux); cancel returns `null`, unavailable throws `DirectoryPickerUnavailableError`; `src/server/resolve-migrations.ts` resolves the Shape migration folder for dev and compiled execution
- `src/main.tsx` imports `@ark/ui/react/style/global.css` once and hydrates `App` with `initialPathname`; `src/App.tsx` routes `/` and `/w/<workspaceId>` and renders the workbench or Workspace chooser
- `src/rpc/client.ts` is the typed oRPC client (`@orpc/client/fetch`) over `/rpc`; the active Workspace is client state, every Workspace-scoped call sends `workspaceId`
- `src/components/workbench.tsx` composes the six workbench sections (Activity Bar, Primary Side Bar with Notes/Shapes/Search views, Editor area with tabs, Panel Problems/Output, Secondary Side Bar Inspector, Status Bar), workbench state, explicit-save/unsaved dialogs and layout/Workspace actions; `src/components/editors.tsx` holds `NoteEditor`, `ShapeEditor` and kind-aware field inputs; `src/components/dialogs.tsx` holds Workspace create/manage, folder browser, Note/Shape create, confirm and unsaved dialogs; `src/components/icons.tsx` holds inline SVG icons
- `src/App.tsx` holds the route shell, registry/output/connection state, theme persistence and Workspace chooser; `src/lib/` holds routing, persistence guards, drafts/payload mapping, search snippets, path helpers and the Output log; `src/rpc/client.ts` creates the typed browser client; `src/main.tsx` hydrates the app
- `test/` holds SSR, routing, Note field and persistence tests; webapp Playwright coverage lives in `packages/e2e/test/webapp.spec.ts` with `playwright.webapp.config.ts`

## Rules

- Keep `App` and all components isomorphic and SSR-safe: no browser globals during render; routing from `initialPathname`; localStorage and document side effects in effects/handlers; deterministic initial state
- Import workspace packages only through public entries; import UI only through `@ark/ui/react/*`, editor API through `@ark/editor`, and domain/RPC types from `@ark/core`
- Never put domain logic in the app; Workspace registry, storage, directory listing and RPC procedures live in `@ark/core`
- Build UI from `@ark/ui/react/*` wrappers and ARK theme tokens; no local primitives, theme variables or direct `@ui-sdk/react/*` imports; no local Tailwind entry
- Workspace creation happens only in the web UI dialog: native picker first, in-app folder browser fallback on picker failure; selected folder itself becomes `workspace`, no child folder is appended
- Explicit save for Note/Shape editors; dirty tab close and Workspace switch prompt Save/Discard/Cancel; `beforeunload` when dirty; no realtime channel, refetch after mutations
- No CLI subcommands or Workspace creation in the CLI; the compiled executable must run without repo files by embedding migrations/assets
- Repo-wide rules and workflows: root `AGENTS.md` and `docs/workflow.md`
