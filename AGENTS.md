# AGENTS.md

## Commands

- Install: `bun install`
- Playground dev server: `bun run dev` (or `bun apps/playground/server.ts`) · avoid `bun run --filter @ark/playground dev` on Windows because Bun's filter runner can leave the child server alive after Ctrl+C
- Build all: `bun run build` · one package: `bun run --filter <pkg> build`
- Typecheck all: `bun run typecheck` · one package: `bun run --filter <pkg> typecheck`
- Lint and format all: `bun run lint` · one package: `bun run --filter <pkg> lint`
- Test all: `bun run test` · one package: `bun run --filter <pkg> test`
- E2E tests (Playwright): `bun run test:e2e` — see `packages/e2e/AGENTS.md`
- Unified check (typecheck → lint → test → build): `bun run check` — run this before finishing any task
- Create a package (OpenCode): `/create-package <package-name> <package-description>`
- Create a package (terminal): `bun .opencode/scripts/create-package.ts <package-name> <package-description>`
- Commit (OpenCode): `/commit`

## Layout

- `apps/*` deployable apps; `packages/*` shared libraries
- Dependencies flow apps → packages; packages must not import from apps
- `docs/*` detailed guides: `docs/architecture.md`, `docs/workflow.md`, `docs/commit-conventions.md`
- `packages/<name>/` layout: `src/` (production code, public entry `src/index.ts`), `test/` (`test/*.test.ts`), `docs/`, `AGENTS.md`, `package.json`, `tsconfig.json`, `tsconfig.build.json`, `oxlint.config.ts`, `oxfmt.config.ts`, `README.md`
- Root configs: `package.json` (workspaces + catalogs + scripts), `bunfig.toml` (Bun dev server Tailwind plugin), `tsconfig.base.json`, `tsconfig.json` (typechecks the tool configs and `.opencode/scripts/**/*.ts`), `turbo.json`, `oxlint.config.ts`, `oxfmt.config.ts`
- `.opencode/` OpenCode project config, commands (`commands/*.md`) and helper scripts (`scripts/*.ts`)
- `.agents/skills/` installed agent skills (`ui-sdk`, `cva-best-practices`); follow them when working in `packages/ui`
- `packages/ui` is `@ark/ui`, the shared React 19 + ui-sdk + Tailwind CSS + cva component library consumed by apps through `@ark/ui/react/*` subpaths; read `packages/ui/AGENTS.md` before using ui-sdk
- `.vscode/` shared editor settings and recommended extensions
- `apps/<name>/AGENTS.md` and `packages/<name>/AGENTS.md` hold component-specific guidance

## Rules

- Import another workspace package only through its public entry point (the `exports` field in its `package.json`, normally `src/index.ts`)
- Share dependency versions through Bun catalogs: use `"catalog:"` (default) or `"catalog:<name>"` in `package.json`; add a new version to the root `package.json` catalog, not to individual packages
- Ask before adding a new dependency or catalog entry
- Never create a new package (`packages/*`) or app (`apps/*`) unless the user explicitly asks for it or invokes `/create-package`; report blockers instead of scaffolding placeholders
- Keep dependencies flowing apps → packages; never import `apps/*` from `packages/*`
- Don't edit `dist/`, `node_modules/`, `.turbo/`, `coverage/` or other generated output; change the source instead
- Every package keeps an `AGENTS.md` with exactly the `Commands`, `Layout` and `Rules` sections
- Every package defines `typecheck`, `lint`, `test` (and `build`) scripts; `lint` must be `oxlint --fix && oxfmt --write && oxlint && oxfmt --check`
- Use Oxlint for linting and Oxfmt for formatting; don't add Prettier or ESLint
- Use Tailwind CSS utilities for app/playground styling via `bun-plugin-tailwind`; keep library package CSS framework-agnostic (see `docs/architecture.md`)
- Put unit tests in `test/*.test.ts` (Bun's `bun:test`) and Playwright specs in `test/*.spec.ts`; keep `src/` production-only
- Use Conventional Commits (see `docs/commit-conventions.md`)
- Run `bun run check` before finishing a change, or say why it could not be run
- See `docs/architecture.md` for design decisions and `docs/workflow.md` for step-by-step workflows
