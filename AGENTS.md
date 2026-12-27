# AGENTS.md

## Commands

- Install: `bun install`
- Dev server: `bun run dev:playground` from the repo root, or `bun run dev` inside `apps/playground` (avoid `bun run --filter @ark/playground dev` on Windows — see `apps/playground/AGENTS.md`)
- Build all: `bun run build` · one package: `bun run --filter <pkg> build`
- Typecheck all: `bun run typecheck` · one package: `bun run --filter <pkg> typecheck`
- Lint and format all: `bun run lint` · one package: `bun run --filter <pkg> lint`
- Test all: `bun run test` · one package: `bun run --filter <pkg> test`
- E2E tests (Playwright): `bun run test:e2e` — see `packages/e2e/AGENTS.md` (`bun run test` and `bun run check` also run `@ark/e2e`'s `test` script)
- Unified check: `bun run check` (phased workspace lint, typecheck/build and test via Turborepo) — run before finishing; root tool configs/scripts are checked by `bun run typecheck`, root docs/configs by `bun run lint`
- Create a package: `/create-package <package-name> <package-description>` in OpenCode, or `bun .opencode/scripts/create-package.ts <package-name> <package-description>` in a terminal
- Commit: `/commit` in OpenCode
- Tidy agent docs: `/tidy-agent-docs` in OpenCode
- Discuss and plan (docs only): `/discussion` in OpenCode
- Leave discussion and implement: `/implement` in OpenCode

## Layout

- `apps/*` deployable Bun fullstack SSR apps (`apps/playground` is the Bun + React playground for `@ark/editor`, `@ark/shape` and `@ark/ui`; see `docs/architecture.md#bun-web-apps-fullstack-ssr`); `packages/*` shared libraries (`packages/e2e` is test-only)
- `docs/*` detailed guides: `docs/architecture.md`, `docs/workflow.md`, `docs/commit-conventions.md` and `docs/adr/*` decisions
- Standard library packages (created by `/create-package`) use `src/` (production, public entry `src/index.ts`), `test/`, `docs/architecture.md`, `AGENTS.md`, `README.md`, `package.json`, `tsconfig.json`, `tsconfig.build.json`, `oxlint.config.ts` and `oxfmt.config.ts`; see `docs/architecture.md#package-contract`
- Root configs: `package.json` (workspaces, catalogs, scripts), `bunfig.toml` (Tailwind plugin for Bun HTML/static routes), `tsconfig.base.json`, `tsconfig.json` (typechecks tool configs and `.opencode/scripts/**/*.ts`), `turbo.json`, `oxlint.config.ts`, `oxfmt.config.ts`
- `.opencode/` OpenCode project config, commands (`commands/*.md`) and helper scripts (`scripts/*.ts`)
- `.agents/skills/` installed agent skills; `skills-lock.json` lists them and their sources. Follow `ui-sdk` and `cva-best-practices` when working in `packages/ui`; discussion commands use `grill-with-docs`, `grilling` and `domain-modeling`
- `packages/ui` is `@ark/ui`, the shared React 19 + ui-sdk + Tailwind CSS + cva component library consumed by apps through `@ark/ui/react/*` subpaths; read `packages/ui/AGENTS.md` before using ui-sdk
- `.vscode/` shared editor settings and recommended extensions
- `apps/<name>/AGENTS.md` and `packages/<name>/AGENTS.md` hold local guidance

## Rules

- Import another workspace package only through its public entry point (the `exports` field in its `package.json`, normally `src/index.ts`)
- Share dependency versions through Bun catalogs: use `"catalog:"` or `"catalog:<name>"` for shared dependencies and tooling; single-consumer dependencies may use a direct version range in that package. Add new shared versions to the root `package.json` catalogs, not to individual packages
- Ask before adding a new dependency or catalog entry
- Never create a new package (`packages/*`) or app (`apps/*`) unless the user explicitly asks for it or invokes `/create-package`; report blockers instead of scaffolding placeholders
- Dependencies flow from apps to packages and between packages, never from packages to apps; never import `apps/*` from `packages/*`
- Don't edit `dist/`, `node_modules/`, `.turbo/`, `coverage/` or other generated output; change the source instead
- Every workspace (`apps/*` and `packages/*`) keeps an `AGENTS.md` with exactly the `Commands`, `Layout` and `Rules` sections
- Every workspace defines `typecheck`, `lint` and `test` scripts; workspaces with build output also define `build`. `lint` must be `oxlint --fix && oxfmt --write && oxlint && oxfmt --check`
- Use Oxlint for linting and Oxfmt for formatting; don't add Prettier or ESLint
- Use Tailwind CSS utilities for app and `@ark/ui` styling via `bun-plugin-tailwind`; keep non-UI library packages framework-agnostic (see `docs/architecture.md#styling-and-ui`)
- Bun web apps follow the fullstack SSR contract in `docs/architecture.md#bun-web-apps-fullstack-ssr` (`Bun.serve` routes, streaming SSR into `#root`, `hydrateRoot`, and a `Bun.build({ target: "bun" })` server build); `apps/playground` is the reference
- Put unit tests under `test/` (`*.test.ts`, or `*.test.tsx` for React, with subfolders allowed in larger suites) using `bun:test`; put Playwright specs in `packages/e2e/test/*.spec.ts`; keep `src/` production-only
- Use Conventional Commits (see `docs/commit-conventions.md`)
- Run `bun run check` before finishing a change, plus root `lint`/`typecheck` when root configs, scripts or docs change, or say why it could not be run
- See `docs/architecture.md` for design decisions and `docs/workflow.md` for step-by-step workflows
