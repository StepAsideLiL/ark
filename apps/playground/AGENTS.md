# AGENTS.md

## Commands

- Dev server: `bun run dev` (`bun apps/playground/server.ts` from repo root so workspace files are watched) · from repo root: `bun run --filter @ark/playground dev`
- Build: `bun run build` (`bun build.ts`, Bun.build + Tailwind plugin) · from repo root: `bun run --filter @ark/playground build`
- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/playground typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/playground lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/playground test`
- Unified check from repo root: `bun run check`

## Layout

- `server.ts` starts `Bun.serve` with an HTML import of `index.html` on `127.0.0.1` using `PORT` (default `3000`)
- `index.html` is the Bun HTML entry point; `src/main.tsx` imports `@ark/ui/react/style/global.css` and mounts the React app in `StrictMode`
- `build.ts` builds `index.html` into `dist/` with `Bun.build` and the Tailwind plugin; Tailwind config is CSS-first (no `tailwind.config`) and lives in `@ark/ui`
- `src/App.tsx` owns UI state, toolbar, output tabs and sample picker by composing `@ark/ui` components
- `@ark/ui/react/components/editor` is the React `Editor` component wrapping `@ark/editor`; `@ark/ui/react/hooks/use-theme` handles the light/dark theme
- `src/samples.ts` imports `packages/editor/test/fixtures/*.md` as text (`with { type: "text" }`) for the sample dropdown
- `src/output.ts` formats mdast JSON for the side panel
- `test/*.test.ts` holds Bun tests for pure helpers; Playwright specs live in `packages/e2e/test`
- `oxlint.config.ts` / `oxfmt.config.ts` extend the shared root conventions

## Rules

- Build the UI from `@ark/ui/react/*` components, hooks and theme tokens; don't add local primitive components, theme variables or a local Tailwind entry
- Import `@ark/ui` only through its public subpaths (`@ark/ui/react/ui/*`, `@ark/ui/react/components/*`, `@ark/ui/react/hooks/*`, `@ark/ui/react/libs/*`, `@ark/ui/react/style/*`)
- Import the editor only through `@ark/editor` where app code needs its types/commands; render it through `@ark/ui/react/components/editor`
- React lives in this app and `@ark/ui`; never add React, Tailwind or UI framework imports to `packages/editor`
- Use `catalog:` versions from the root catalogs and ask before adding dependencies
- Put tests in `test/*.test.ts` (Playwright specs go in `packages/e2e/test/*.spec.ts`)
- Run `bun run check` from the repo root before finishing
