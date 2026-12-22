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
- `index.html` is the Bun HTML entry point; `src/main.tsx` mounts the React app in `StrictMode`
- `src/styles.css` is the Tailwind CSS entry (`@import "tailwindcss"`) plus theme tokens; the root `bunfig.toml` enables `bun-plugin-tailwind` for the dev server
- `build.ts` builds `index.html` into `dist/` with `Bun.build` and the Tailwind plugin; Tailwind config is CSS-first (no `tailwind.config`)
- `src/App.tsx` owns UI state, toolbar, output tabs and sample picker
- `src/useEditor.ts` and `src/EditorHost.tsx` are the thin React wrapper around `@ark/editor`
- `src/samples.ts` imports `packages/editor/test/fixtures/*.md` as text (`with { type: "text" }`) for the sample dropdown
- `src/output.ts` formats mdast JSON for the side panel
- `test/*.test.ts` holds Bun tests for pure helpers; Playwright specs live in `packages/e2e/test`
- `oxlint.config.ts` / `oxfmt.config.ts` extend the shared root conventions

## Rules

- Style UI with Tailwind CSS utility classes and theme tokens in `src/styles.css`; keep custom CSS minimal (theme variables/editor integration only)
- React lives only in this app; never add React, Tailwind or UI framework imports to `packages/editor`
- Import the editor only through `@ark/editor`, `@ark/editor/extensions`, `@ark/editor/code` or `@ark/editor/style.css`
- Keep the React wrapper thin: create the editor in an effect, destroy it in cleanup, and stay StrictMode-safe
- Use `catalog:` versions from the root catalogs and ask before adding dependencies
- Put tests in `test/*.test.ts` (Playwright specs go in `packages/e2e/test/*.spec.ts`)
- Run `bun run check` from the repo root before finishing
