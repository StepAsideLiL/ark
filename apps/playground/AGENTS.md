# AGENTS.md

## Commands

- Dev server: `bun run dev` in `apps/playground` (runs from the repo root so workspace files are watched) · from repo root: `bun run dev:playground` or `bun apps/playground/server.ts` · on Windows avoid `bun run --filter @ark/playground dev` — Bun's filter runner can leave the child server running after Ctrl+C
- Build: `bun run build` (`bun build.ts`, `Bun.build` + Tailwind plugin) · from repo root: `bun run --filter @ark/playground build`
- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/playground typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/playground lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/playground test`
- Unified check from repo root: `bun run check`

## Layout

- `server.ts` starts `Bun.serve` on `127.0.0.1` (`PORT`, default `3000`) with an HTML import of `index.html`, explicit `/terminal` and `/editor` routes, `/api/shape/*` demo API routes, `/*` client-router fallback and a placeholder `/logo.png` for fixtures. It stops on `SIGINT`/`SIGTERM`/`SIGHUP`/`SIGBREAK`, restores Windows console Ctrl+C delivery, handles Ctrl+C/Ctrl+X stdin bytes (raw mode in a TTY) and exits if its parent runner disappears
- `index.html` is the Bun HTML entry point; `src/main.tsx` imports `@ark/ui/react/style/global.css` and mounts `App` in `StrictMode`. `build.ts` builds into `dist/` with `Bun.build` and the Tailwind plugin; Tailwind config is CSS-first (no `tailwind.config`) and lives in `@ark/ui`
- `src/App.tsx` is the client router and shell: `/` canonicalizes to `/terminal`, the app-wide `useTheme` state is passed to the sidebar and editor, the Pages sidebar is rendered on every page, and document titles come from the `src/routes.ts` catalog (`/editor`, `/terminal`, `/shape`, `/ui/<component>`)
- `src/components/page-shell.tsx` is the shared page layout (breadcrumb, title, description and content column, no site header or footer) used by every page
- `src/page-tree.ts` groups the catalog under the `@ark/editor`, `@ark/shape` and `@ark/ui` branches for the sidebar. `src/components/pages-sidebar.tsx` is the fixed round `Pages` button (with a `Tooltip` showing the `P` shortcut) plus the shadcn-style `@ark/ui` `Sidebar` sheet: close button, `@ark/ui` `Tree` of package pages (current page marked; selecting a page navigates and closes), footer theme switch and `P` toggle (ignored while typing in editable controls)
- `src/pages/terminal-page.tsx` is the Ubuntu-inspired terminal inside `PageShell`: a GNOME-style card with window chrome, welcome banner, scrollback, live prompt and keyboard handling. The prompt is an `@ark/ui` `Editor` in code mode styled as a single-line input; the surface stays Ubuntu-colored while the page follows the app theme. `src/terminal/commands.ts` is the pure engine (parser/executor, virtual filesystem, completion, history helpers, `neofetch` art, output tones)
- `src/pages/editor-page.tsx` owns the editor playground state, formatting toolbar, output tabs and sample picker; editor mode/source/sample controls live in the editor card and the theme comes from `App` via the sidebar. `@ark/ui/react/components/editor` wraps `@ark/editor`
- `src/pages/shape-page.tsx` demonstrates `@ark/shape` through the playground's server API: Shape creation and listings, dynamic Note creation with custom Fields, deletion, and search/query controls. `src/shape-api.ts` is the browser fetch client and `src/shape-demo.ts` holds pure form/draft helpers; `shape-server.ts` owns the in-memory demo store and `/api/shape/*` routes (seeded with a `book` Shape and sample Notes)
- `src/pages/ui-page.tsx` renders the interactive `@ark/ui` component pages (button, segmented-control, select, tabs, toggle, toolbar) inside `PageShell`
- `src/samples.ts` imports `packages/editor/test/fixtures/*.md` as text (`with { type: "text" }`) for the sample dropdown; `src/output.ts` formats mdast JSON for the side panel
- `test/*.test.ts` holds Bun tests for pure helpers (`terminal.test.ts`, `routes.test.ts`, `page-tree.test.ts`, `output.test.ts`, `shape-demo.test.ts`) and the Shape demo API (`shape-server.test.ts`); Playwright specs live in `packages/e2e/test`

## Rules

- Build the UI from `@ark/ui/react/*` components, hooks and theme tokens; don't add local primitive components, theme variables or a local Tailwind entry. Use the `@ark/ui/react/ui/tree`, `@ark/ui/react/ui/sidebar` and `@ark/ui/react/ui/tooltip` wrappers instead of importing `@ui-sdk/react/*` directly
- Import the editor only through `@ark/editor` where app code needs its types or commands; render it through `@ark/ui/react/components/editor`
- Keep terminal commands pure and tested in `src/terminal/commands.ts`; page code owns editor lifecycle, scrollback state and navigation
- Individual pages must not render their own global header, footer, page navigation or theme switch; the Pages sidebar owns those, including the `P` shortcut. Page-specific controls stay with the content they control
- Every page uses `PageShell` and reads colors from theme tokens (`bg-background`, `bg-card`, `border-border`, ...) so the sidebar theme switch applies everywhere
- Add a page by registering it in `src/routes.ts` (the sidebar tree derives from the catalog) and rendering it from `src/App.tsx`; the `/*` fallback in `server.ts` already serves client paths, so add an explicit route only for static/non-page paths, and update `test/routes.test.ts` / `test/page-tree.test.ts`
- React lives in this app and `@ark/ui`; never add React, Tailwind or UI framework imports to `packages/editor`
- Repo-wide rules and workflows: root `AGENTS.md` and `docs/workflow.md`
