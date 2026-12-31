# AGENTS.md

## Commands

- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/ui typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/ui lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/ui test`
- Build: `bun run build` · from repo root: `bun run --filter @ark/ui build`
- Unified check from repo root: `bun run check`

## Layout

- This package has no root barrel; every public entry is a `@ark/ui/react/*` subpath declared in `package.json`
- `src/react/ui/*` wraps `@ui-sdk/react/*` primitives as styled, composable component namespaces (for example `Select.Root`, `Sidebar.Provider`, `Tree.Root`, `Resizable.Root`, `Dialog.Root`, `Checkbox.Root`) and is exported as `@ark/ui/react/ui/*`; single-part wrappers such as `Input` and `Textarea` are also exported there
- `src/react/components/*` holds custom React components; `editor.tsx` composes `@ark/editor` through `use-editor` and is exported as `@ark/ui/react/components/*`
- `src/react/hooks/*` holds React hooks (`use-editor`, `use-theme`), exported as `@ark/ui/react/hooks/*`
- `src/react/libs/*` holds shared libraries; `cn.ts` configures `cn` plus `cva` from `cva/config` and is exported as `@ark/ui/react/libs/cn`
- `src/react/style/global.css` is the Tailwind CSS v4 entry with the ARK theme tokens, editor styles and ui-sdk layers, imported by apps as `@ark/ui/react/style/global.css`
- `cva.config.ts` re-exports the configured `cva`/`cn` from `src/react/libs/cn.ts` for cva tooling
- `test/*.test.ts(x)` holds Bun tests: SSR markup tests for every exported wrapper and the `Editor` component in `test/ui.test.tsx`, and jsdom DOM tests in `test/dom/`; `apps/playground` exercises them through streamed SSR and hydration
- `docs/architecture.md` explains the package design, public subpaths and styling decisions

## Rules

- Before using ui-sdk, follow the repo's `ui-sdk` skill (`.agents/skills/ui-sdk`) and read `node_modules/@ui-sdk/react/docs/llms.txt` (relative to this package); to build a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading and read `rendering.md` next to it
- Before defining or changing class variants, follow the `cva-best-practices` skill (`.agents/skills/cva-best-practices`); import `cva` and `cn` from `src/react/libs/cn.ts`
- Only include UI components and parts that are actually used; do not export unused `@ui-sdk/react/*` modules or unused helpers, and do not add a root barrel
- Import ui-sdk primitives from their own entries (`@ui-sdk/react/button`, `@ui-sdk/react/select`, ...), never from a package root or `@ui-sdk/core/internal/*`
- Export composed primitives as namespaces (for example `<Select.Root><Select.Trigger /></Select.Root>`) from `@ark/ui/react/ui/*`; keep part components and cva definitions internal to the module
- Style parts with Tailwind CSS utilities and state attributes (`data-pressed`, `data-selected`, `data-highlighted`, ...) rather than generated IDs or inline state styles
- Keep `src/react/style/global.css` imports in order: `@import "@ui-sdk/core/layer.css";`, `@import "@ark/editor/style.css";`, `@import "tailwindcss";`, then `@import "@ui-sdk/core/web.css" layer(components);`
- Every UI control needs an accessible name (visible label text, `aria-label`, or a ui-sdk label part); follow the ui-sdk agent-ready checklist when adding controls and wire state through change callbacks
- Light and dark tokens, the ui-sdk layers and `@ark/editor/style.css` live in `src/react/style/global.css`; keep custom CSS minimal and prefer Tailwind utilities
- `useTheme` toggles `.dark` and `data-theme` on `<html>` for Tailwind and `@ark/editor` respectively
- React 19 or newer is required; `react` and `react-dom` are peer dependencies and must stay a single copy across workspace apps
- Keep every exported component and hook SSR-safe: no browser globals during render, deterministic markup, and browser work inside effects; `test/ui.test.tsx` renders wrappers with `react-dom/server`
- Import `@ark/editor` only through its public entries (`@ark/editor`, `@ark/editor/code`, `@ark/editor/extensions`, `@ark/editor/style.css`); never import from its `src/`
- Update `docs/architecture.md` when the public API changes
- See `docs/architecture.md` for design decisions, root `AGENTS.md` for repo-wide rules and `docs/workflow.md` for workflows
