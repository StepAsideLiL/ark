# AGENTS.md

## Commands

- Dev server: `bun run dev` in `apps/playground` (runs from the repo root so workspace files are watched) · from repo root: `bun run dev:playground` or `bun apps/playground/server.ts` · on Windows avoid `bun run --filter @ark/playground dev` — Bun's filter runner can leave the child server running after Ctrl+C
- Build: `bun run build` (`bun build.ts`, fullstack `Bun.build({ target: "bun" })` server bundle + Tailwind + Shape migrations) · from repo root: `bun run --filter @ark/playground build`
- Production preview (after build): `NODE_ENV=production bun apps/playground/dist/server.js` from the repo root, or `NODE_ENV=production bun dist/server.js` in `apps/playground`
- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/playground typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/playground lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/playground test`
- Unified check from repo root: `bun run check`

## Layout

- `server.ts` starts `Bun.serve` on `127.0.0.1` (`PORT`, default `3000`) as a fullstack server: `development` enables HMR/console in dev, `/_ark/shell` serves the Bun-processed `index.html` HTML bundle, `/api/shape/*` serves the Shape demo API, and `/*` is the SSR page handler (unknown paths render the not-found page with 404); `/favicon.ico` and a placeholder `/logo.png` cover static fixtures. In production it switches into the bundle directory so Bun's manifest paths resolve and caches the shell HTML. It stops on `SIGINT`/`SIGTERM`/`SIGHUP`/`SIGBREAK`, restores Windows console Ctrl+C delivery, handles Ctrl+C/Ctrl+X stdin bytes (raw mode in a TTY) and exits if its parent runner disappears
- `ssr-server.tsx` owns streaming SSR: `renderPlaygroundResponse` renders `<App initialPathname={pathname} />` with `renderToReadableStream` from `react-dom/server`, splices the stream into the Bun shell's `<div id="root"></div>` via `buildSsrDocumentStream`, injects the route title, and sets `text/html; charset=utf-8` plus 200/404 status; `createPlaygroundPageHandler` fetches the shell through `getShellHtml` (per request in development, cached in production by `server.ts`)
- `index.html` is the Bun HTML shell with `<div id="root"></div>`. `src/main.tsx` imports `@ark/ui/react/style/global.css` once and hydrates `App` with `hydrateRoot` under `StrictMode` using `window.location.pathname` (falling back to `createRoot` only for an empty root). `build.ts` bundles `server.ts` into `dist/` with `Bun.build({ target: "bun" })` and the Tailwind plugin, then copies `packages/shape/drizzle` to `dist/drizzle`; Tailwind config is CSS-first (no `tailwind.config`) and lives in `@ark/ui`
- `src/App.tsx` is the shared SSR/client router and shell: it receives `initialPathname`, canonicalizes `/` to `/terminal` in the browser, passes the app-wide `useTheme` state to the sidebar and editor, renders the Pages sidebar on every page, and sets document titles from `src/routes.ts` (`/editor`, `/terminal`, `/shape`, `/ui/<component>`, plus not-found)
- `src/components/page-shell.tsx` is the shared page layout (breadcrumb, title, description and content column, no site header or footer) used by every page
- `src/page-tree.ts` groups the catalog under the `@ark/editor`, `@ark/shape` and `@ark/ui` branches for the sidebar. `src/components/pages-sidebar.tsx` is the fixed round `Pages` button (with a `Tooltip` showing the `P` shortcut) plus the shadcn-style `@ark/ui` `Sidebar` sheet: close button, `@ark/ui` `Tree` of package pages (current page marked; selecting a page navigates and closes), footer theme switch and `P` toggle (ignored while typing in editable controls)
- `src/pages/terminal-page.tsx` is the Ubuntu-inspired terminal inside `PageShell`: a GNOME-style card with window chrome, welcome banner, scrollback, live prompt and keyboard handling. The prompt is an `@ark/ui` `Editor` in code mode styled as a single-line input; the surface stays Ubuntu-colored while the page follows the app theme. `src/terminal/commands.ts` is the pure engine (parser/executor, virtual filesystem, completion, history helpers, `neofetch` art, output tones); the login timestamp is filled in an effect to keep SSR and first client render identical
- `src/pages/editor-page.tsx` owns the editor playground state, formatting toolbar, output tabs and sample picker; editor mode/source/sample controls live in the editor card and the theme comes from `App` via the sidebar. `@ark/ui/react/components/editor` wraps `@ark/editor`
- `src/pages/shape-page.tsx` demonstrates `@ark/shape` through the playground's server API: Shape creation and listings, dynamic Note creation with custom Fields, deletion, and search/query controls. `src/shape-api.ts` is the browser fetch client and `src/shape-demo.ts` holds pure form/draft helpers; `shape-server.ts` owns the in-memory demo store and accepts a `migrationsFolder` option so bundled servers find the copied migrations
- `src/pages/ui-page.tsx` renders the interactive `@ark/ui` component pages (button, segmented-control, select, tabs, toggle, toolbar) inside `PageShell`
- `src/samples.ts` imports `packages/editor/test/fixtures/*.md` as text (`with { type: "text" }`) for the sample dropdown; `src/output.ts` formats mdast JSON for the side panel
- `test/*.test.ts(x)` holds Bun tests for pure helpers (`terminal.test.ts`, `routes.test.ts`, `page-tree.test.ts`, `output.test.ts`, `shape-demo.test.ts`), the Shape demo API (`shape-server.test.ts`) and SSR responses/shell streaming (`ssr.test.tsx`); Playwright specs live in `packages/e2e/test`

## Rules

- Keep `App` and every page isomorphic and SSR-safe: no browser globals during render, routing from the `initialPathname` prop, deterministic initial state, dates/randomness/browser APIs in effects or handlers, and side effects such as `document.title` in effects; hydration must produce no console errors
- Stream SSR with `renderToReadableStream` in `ssr-server.tsx` and keep splicing into the Bun-processed shell from `SSR_SHELL_PATH` so dev asset URLs and HMR scripts survive; keep the `<div id="root"></div>` marker in `index.html` and hydrate it in `src/main.tsx`
- Keep `build.ts` building the fullstack `server.ts` entry with `target: "bun"` and the Tailwind plugin, and copy any runtime files (such as Shape migrations) into `dist/`; production startup relies on the bundle directory for Bun manifest paths
- Build the UI from `@ark/ui/react/*` components, hooks and theme tokens; don't add local primitive components, theme variables or a local Tailwind entry. Use the `@ark/ui/react/ui/tree`, `@ark/ui/react/ui/sidebar` and `@ark/ui/react/ui/tooltip` wrappers instead of importing `@ui-sdk/react/*` directly
- Import the editor only through `@ark/editor` where app code needs its types or commands; render it through `@ark/ui/react/components/editor`
- Keep terminal commands pure and tested in `src/terminal/commands.ts`; page code owns editor lifecycle, scrollback state and navigation
- Individual pages must not render their own global header, footer, page navigation or theme switch; the Pages sidebar owns those, including the `P` shortcut. Page-specific controls stay with the content they control
- Every page uses `PageShell` and reads surrounding chrome and card colors from theme tokens (`bg-background`, `bg-card`, `border-border`, ...) so the sidebar theme switch applies everywhere; the terminal surface intentionally keeps its fixed Ubuntu palette
- Add a page by registering it in `src/routes.ts` (the sidebar tree derives from the catalog) and rendering it from `src/App.tsx`; the SSR `/*` handler already serves every page path, so add an explicit server route only for static/non-page paths, and update `test/routes.test.ts` / `test/page-tree.test.ts`
- React lives in this app and `@ark/ui`; never add React, Tailwind or UI framework imports to `packages/editor`
- Repo-wide rules and workflows: root `AGENTS.md` and `docs/workflow.md`
