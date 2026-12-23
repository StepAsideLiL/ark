# AGENTS.md

## Commands

- Install: `bun install`
- Dev server: `bun run dev` or `bun apps/playground/server.ts` from repo root (from `apps/playground`: `bun run dev`) · avoid `bun run --filter @ark/playground dev` on Windows — Bun's filter runner can leave the child server running after Ctrl+C (see `apps/playground/AGENTS.md`)
- Build all: `bun run build` · one package: `bun run --filter <pkg> build`
- Typecheck all: `bun run typecheck` · one package: `bun run --filter <pkg> typecheck`
- Lint and format all: `bun run lint` · one package: `bun run --filter <pkg> lint`
- Test all: `bun run test` · one package: `bun run --filter <pkg> test`
- E2E tests (Playwright): `bun run test:e2e` — see `packages/e2e/AGENTS.md` (`bun run test` and `bun run check` also run `@ark/e2e`'s `test` script)
- Unified check (workspace lint, typecheck, test and build via Turborepo): `bun run check` — run before finishing; root tool configs/scripts are checked by `bun run typecheck`
- Create a package (OpenCode): `/create-package <package-name> <package-description>`
- Create a package (terminal): `bun .opencode/scripts/create-package.ts <package-name> <package-description>`
- Commit (OpenCode): `/commit`
- Tidy agent docs (OpenCode): `/tidy-agent-docs`

## Layout

- `apps/*` deployable apps (`apps/playground` is the Bun + React playground for `@ark/editor`); `packages/*` shared libraries (`packages/e2e` holds Playwright specs)
- Dependencies flow apps → packages; packages must not import from apps
- `docs/*` detailed guides: `docs/architecture.md`, `docs/workflow.md`, `docs/commit-conventions.md`
- Standard library packages (created by `/create-package`) use `src/` (production, public entry `src/index.ts`), `test/`, `docs/architecture.md`, `AGENTS.md`, `README.md`, `package.json`, `tsconfig.json`, `tsconfig.build.json`, `oxlint.config.ts` and `oxfmt.config.ts`; see `docs/architecture.md#package-contract`
- Root configs: `package.json` (workspaces + catalogs + scripts), `bunfig.toml` (Bun dev server Tailwind plugin), `tsconfig.base.json`, `tsconfig.json` (typechecks the tool configs and `.opencode/scripts/**/*.ts`), `turbo.json`, `oxlint.config.ts`, `oxfmt.config.ts`
- `.opencode/` OpenCode project config, commands (`commands/*.md`) and helper scripts (`scripts/*.ts`)
- `.agents/skills/` installed agent skills (`ui-sdk`, `cva-best-practices`); follow them when working in `packages/ui`
- `packages/ui` is `@ark/ui`, the shared React 19 + ui-sdk + Tailwind CSS + cva component library consumed by apps through `@ark/ui/react/*` subpaths; read `packages/ui/AGENTS.md` before using ui-sdk
- `.vscode/` shared editor settings and recommended extensions
- `apps/<name>/AGENTS.md` and `packages/<name>/AGENTS.md` hold component-specific guidance

## Rules

- Import another workspace package only through its public entry point (the `exports` field in its `package.json`, normally `src/index.ts`)
- Share dependency versions through Bun catalogs: use `"catalog:"` (default) or `"catalog:<name>"` for shared dependencies and tooling; single-consumer dependencies may use a direct version range in that package. Add new shared versions to the root `package.json` catalogs, not to individual packages
- Ask before adding a new dependency or catalog entry
- Never create a new package (`packages/*`) or app (`apps/*`) unless the user explicitly asks for it or invokes `/create-package`; report blockers instead of scaffolding placeholders
- Keep dependencies flowing apps → packages; never import `apps/*` from `packages/*`
- Don't edit `dist/`, `node_modules/`, `.turbo/`, `coverage/` or other generated output; change the source instead
- Every package keeps an `AGENTS.md` with exactly the `Commands`, `Layout` and `Rules` sections
- Every package defines `typecheck`, `lint` and `test` scripts; library/app packages with build output also define `build`. `lint` must be `oxlint --fix && oxfmt --write && oxlint && oxfmt --check`
- Use Oxlint for linting and Oxfmt for formatting; don't add Prettier or ESLint
- Use Tailwind CSS utilities for app and `@ark/ui` styling via `bun-plugin-tailwind`; keep non-UI library packages framework-agnostic (see `docs/architecture.md#styling-and-ui`)
- Put unit tests in `test/*.test.ts` (Bun's `bun:test`) and Playwright specs in `packages/e2e/test/*.spec.ts`; keep `src/` production-only
- Use Conventional Commits (see `docs/commit-conventions.md`)
- Run `bun run check` before finishing a change (plus `bun run typecheck` when root configs or `.opencode/scripts` change, and `bun run lint` for root docs/configs), or say why it could not be run
- See `docs/architecture.md` for design decisions and `docs/workflow.md` for step-by-step workflows
