# AGENTS.md

## Commands

- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/shape typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/shape lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/shape test`
- Build: `bun run build` · from repo root: `bun run --filter @ark/shape build`
- Unified check from repo root: `bun run check`

## Layout

- `src/index.ts` is the public entry point; everything exported here is public API
- `src/` holds production code only (`store.ts`, `query.ts`, `search.ts`, `validation.ts`, `schema.ts`, `types.ts`, `errors.ts`); `test/*.test.ts` holds Bun tests (`bun:test`)
- `drizzle/` holds SQL migrations (generated schema migrations plus the custom FTS migration); `src/schema.ts` is the Drizzle table source of truth
- `drizzle.config.ts` configures `drizzle-kit` migrations
- `docs/architecture.md` explains this package's design and public API
- `tsconfig.json` typechecks the package; `tsconfig.build.json` emits `dist/`
- `oxlint.config.ts` and `oxfmt.config.ts` spread the shared root configs
- Shared dependency versions come from the Bun catalogs in the root `package.json`

## Rules

- Import other workspace packages only through their public entry point
- Dependencies flow from apps to packages and between packages, never from packages to apps; this package must not import from `apps/*`
- Use `catalog:` versions for shared dependencies; ask before adding new dependencies or catalog entries
- Never create new packages or apps without an explicit user message or command
- Put tests in `test/*.test.ts`, never in `src/`
- Don't edit `dist/`, `node_modules/` or other generated files; change `src/` instead
- Keep this `AGENTS.md` to the `Commands`, `Layout` and `Rules` sections
- Update `docs/architecture.md` and TSDoc when the public API changes
- Run `bun run check` from the repo root before finishing
- See `docs/architecture.md` for design decisions and the root `docs/workflow.md` for workflows
