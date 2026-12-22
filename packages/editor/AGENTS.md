# AGENTS.md

## Commands

- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/editor typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/editor lint`
- Test: `bun run test` · watch: `bun run test:watch` · from repo root: `bun run --filter @ark/editor test`
- Build: `bun run build` · watch: `bun run dev` · from repo root: `bun run --filter @ark/editor build`
- Unified check from repo root: `bun run check`

## Layout

- `src/index.ts` is the core public entry point and exports only app-facing host API/types consumed by `apps/*`; `src/code/index.ts` is `@ark/editor/code`; `src/extensions/index.ts` is `@ark/editor/extensions`; `src/rich/style.css` is `@ark/editor/style.css`
- `src/core/` holds host API (`Editor`, `createEditor`), extension contracts/resolver, event emitter and surface types
- `src/convert/` holds markdown/HTML format IO (with HTML sanitization) and mdast <-> ProseMirror converter engines
- `src/rich/` holds the ProseMirror surface, keymap helpers, lazy code-block NodeView and CSS
- `src/code/` holds the CodeMirror surface and embedded code-block NodeView; only this directory imports `@codemirror/*`
- `src/extensions/` holds one file per starter extension with its schema and converter entries; `index.ts` exports factories and `starterKit()`
- `test/unit/*.test.ts` (node), `test/dom/*.test.ts` (jsdom via `test/helpers/dom.ts`), `test/fixtures/*.md` (markdown roundtrip corpus)
- `docs/architecture.md` explains package design and public API; `README.md` covers quick start, extension authoring and limitations

## Rules

- Never statically import `@codemirror/*` or `src/code` from core/rich/convert/extensions; code-block and code-surface access go through lazy dynamic imports
- `src/core/` may import ProseMirror/CodeMirror types only (`import type`), never runtime code
- Add extensions as a new `src/extensions/<name>.ts` exporting `xxxExtension(options?)`; export it from `src/extensions/index.ts` and add it to `starterKit()` when it is a starter feature
- Keep converter node types out of the conversion engines: new mdast constructs belong in extension `fromMdast`/`toMdast` entries
- Add markdown roundtrip cases as `test/fixtures/*.md`; the fixture corpus picks files up automatically
- Keep `style.css` plain CSS and themeable via existing CSS custom properties; don't add Tailwind directives, a UI framework or React to this package
- Put tests in `test/` (`*.test.ts` for Bun, `*.spec.ts` only in `packages/e2e`), never in `src/`
- Don't edit `dist/`, `node_modules/` or other generated files; change `src/` instead
- Use `catalog:` versions for shared dependencies; ask before adding new dependencies or catalog entries
- Never create new packages or apps without an explicit user message or command
- Keep this `AGENTS.md` to the `Commands`, `Layout` and `Rules` sections
- Update `README.md`, `docs/architecture.md` and TSDoc when the public API changes
- Run `bun run check` from the repo root before finishing
