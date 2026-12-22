# AGENTS.md

## Commands

- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/editor typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/editor lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/editor test`
- Build: `bun run build` · from repo root: `bun run --filter @ark/editor build`
- Unified check from repo root: `bun run check`

## Layout

- `src/index.ts` is the public entry point; everything exported here is public API
- `src/` holds production code only; `test/*.test.ts` holds Bun tests (`bun:test`)
- `docs/architecture.md` explains this package's design and public API
- `tsconfig.json` typechecks the package; `tsconfig.build.json` emits `dist/`
- `oxlint.config.ts` and `oxfmt.config.ts` extend the shared root configs
- Shared dependency versions come from the Bun catalogs in the root `package.json`

## Rules

- Import other workspace packages only through their public entry point
- Dependencies flow apps → packages; this package must not import from `apps/*`
- Use `catalog:` versions for shared dependencies; ask before adding new dependencies or catalog entries
- Never create new packages or apps without an explicit user message or command
- Put tests in `test/*.test.ts`, never in `src/`
- Don't edit `dist/`, `node_modules/` or other generated files; change `src/` instead
- Keep this `AGENTS.md` to the `Commands`, `Layout` and `Rules` sections
- Update `README.md` and `docs/architecture.md` when the public API changes
- Run `bun run check` from the repo root before finishing
- See `docs/architecture.md` for design decisions and the root `docs/workflow.md` for workflows
