# AGENTS.md

## Commands

- Typecheck: `bun run typecheck` · from repo root: `bun run --filter @ark/core typecheck`
- Lint and format: `bun run lint` · from repo root: `bun run --filter @ark/core lint`
- Test: `bun run test` · from repo root: `bun run --filter @ark/core test`
- Build: `bun run build` · from repo root: `bun run --filter @ark/core build`
- Unified check from repo root: `bun run check`

## Layout

- `src/index.ts` is the public entry point; everything exported here is public API
- `src/paths.ts`, `src/registry-schema.ts`, `src/registry.ts` own OS Config paths, `workspace.json` schema/validation/pruning and atomic writes
- `src/workspace-service.ts` owns Workspace creation/unregister/default-directory changes, lazy `<workspace>/.ark/shape.db` stores and cleanup; `src/directory-browser.ts` holds directory listing/mkdir helpers; `src/errors.ts` holds typed domain errors
- `src/rpc/contract.ts` holds Zod schemas and `src/rpc/router.ts` the oRPC router factory, injected picker port and error mapping
- `test/*.test.ts` holds Bun tests using temp config/data directories; `docs/architecture.md` explains the public API and design
- `tsconfig.json` typechecks source and tests; `tsconfig.build.json` emits `dist/`; `oxlint.config.ts`/`oxfmt.config.ts` spread the root configs

## Rules

- Import other workspace packages only through their public entry point; this package must not import from `apps/*`
- Keep this package free of React, HTTP servers, SSR and OS-native dialog spawning; the webapp supplies the `pickDirectory` port and HTTP adapter
- Registry membership is the only recognition of an ARK Workspace; never add marker checks or directory scanning
- `workspace.json` is strict Zod-validated; malformed files fail eagerly and must never be silently reset; prune missing Workspace directories on read
- Workspace data lives at `<workspace>/.ark/shape.db`; unregister removes only the registry entry and never deletes the directory/data
- Use `catalog:` versions for shared dependencies and ask before adding new dependencies or catalog entries
- Never create new packages or apps without an explicit user message or command
- Put tests in `test/*.test.ts`, never in `src/`; don't edit `dist/`, `node_modules/` or other generated files
- Keep this `AGENTS.md` to the `Commands`, `Layout` and `Rules` sections; update `docs/architecture.md` when public API changes
- Run `bun run check` from the repo root before finishing; see root `docs/workflow.md` for workflows
