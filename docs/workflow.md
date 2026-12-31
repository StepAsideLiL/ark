# Workflow

Day-to-day workflow for ARK. Repo-wide commands and rules live in [AGENTS.md](../AGENTS.md); design reasons live in [architecture.md](./architecture.md).

## Prerequisites

- [Bun](https://bun.com) 1.5 or newer (package manager, runtime and test runner)
- Node.js 22.18 or newer (runs the TypeScript config files for Oxlint and Oxfmt)
- Git

## Setup

```sh
bun install
bun run check
```

`bun install` reads the workspace globs and catalogs from the root `package.json` and writes `bun.lock`. Commit `bun.lock` whenever dependencies change.

## Everyday commands

Use the commands in [AGENTS.md#commands](../AGENTS.md#commands) from the repository root. Inside a workspace you can also run its scripts directly, for example `bun run test` in a package directory. For the Windows dev-server shutdown caveat, see [apps/playground/AGENTS.md](../apps/playground/AGENTS.md).

For a production preview of a built Bun web app, start the bundled server with `NODE_ENV=production` from the app directory or repo root, for example `NODE_ENV=production bun apps/playground/dist/server.js`. The server switches to its bundle directory so Bun's HTML manifest paths resolve. The persistent webapp builds a single-file executable instead: `bun run --filter @ark/webapp build` produces `apps/webapp/dist/ark` (or `ark.exe` on Windows), which runs the `ark` server directly from any working directory; in development use `bun run dev:webapp` or `bun apps/webapp/src/cli.ts --no-open`.

`bun run check` runs workspace tasks only. It does not run the root `tsc` check or root Oxlint/Oxfmt over root configs, docs and scripts; run `bun run lint` and `bun run typecheck` when those change or when you want a full-repo check.

`lint` runs `oxlint --fix && oxfmt --write && oxlint && oxfmt --check`. If either verification step still reports issues after the fix pass, correct them by hand and rerun. See [architecture.md#oxlint-and-oxfmt](./architecture.md#oxlint-and-oxfmt) for why the order matters.

Test layout is covered in [architecture.md#testing](./architecture.md#testing).

## Creating a package

Package creation follows the rule in [AGENTS.md#rules](../AGENTS.md#rules): only when the user explicitly asks for it or invokes `/create-package`. The OpenCode command and terminal form run the same generator:

```text
/create-package logger "Shared logging utilities"
```

```sh
bun .opencode/scripts/create-package.ts logger "Shared logging utilities"
```

A bare name `logger` becomes `@ark/logger` in `packages/logger`. An explicit scoped name such as `@acme/logger` keeps its scope and uses the unscoped part (`logger`) as the directory name. The generator:

1. Validates the name and rejects an existing `packages/<directory>`.
2. Creates the layout in [architecture.md#package-contract](./architecture.md#package-contract).
3. Formats the new files with Oxfmt and runs `bun install` to link the workspace and update `bun.lock`.

The `/create-package` command instructs the agent to run `bun run check` after scaffolding.

### After generating

1. Replace the placeholder `hello` function in `src/` and its test in `test/` with real code.
2. Update `docs/architecture.md` (and TSDoc) to describe the public API; keep `README.md` to the package name and a short description.
3. Run `bun run check`.
4. Commit with `/commit` or a Conventional Commit.

## Creating a Bun web app

Apps are created only on explicit instruction (see [AGENTS.md#rules](../AGENTS.md#rules)); there is no app generator. `apps/playground` is the reference implementation; copy its `server.ts`, `ssr-server.tsx`, `index.html`, `src/main.tsx` hydration entry, `build.ts`, standard scripts/configs, `AGENTS.md`/`README.md` and SSR + e2e tests. Follow the [Bun web apps contract](./architecture.md#bun-web-apps-fullstack-ssr) for the SSR pipeline, hydration rules and production build.

## Using one workspace package from another

Add the dependency to the consuming package's `package.json` using the workspace protocol, then run `bun install`:

```json
{
  "dependencies": {
    "@ark/editor": "workspace:*"
  }
}
```

Import only through the package entry point:

```ts
import { createEditor } from "@ark/editor";
```

Never import another package's `src/` files directly, and never import from `dist/`. Dependencies flow from apps to packages and between packages, never from packages to apps.

## Adding dependencies

Ask first (see [AGENTS.md#rules](../AGENTS.md#rules)). Prefer a catalog when two or more packages need a dependency or when it is part of the shared toolchain:

```sh
bun add --catalog zod  # adds the version to workspaces.catalog and writes "catalog:"
```

Use `bun add --catalog=<name> <pkg>` for a named catalog (for example `--catalog=testing`); the consuming package's `package.json` references it as `"catalog:<name>"`. If only one package will ever use a dependency, add a direct version range to that package instead:

```sh
cd packages/logger
bun add picocolors
```

Catalog membership and rationale are described in [architecture.md#bun-workspaces-and-catalogs](./architecture.md#bun-workspaces-and-catalogs).

## Editing shared tooling

| Concern            | File(s)                                       |
| ------------------ | --------------------------------------------- |
| Lint rules         | `oxlint.config.ts` (root)                     |
| Formatting rules   | `oxfmt.config.ts` (root)                      |
| TypeScript options | `tsconfig.base.json`                          |
| Task graph/caching | `turbo.json`                                  |
| Shared versions    | root `package.json` → `workspaces.catalog(s)` |
| Root scripts       | root `package.json` → `scripts`               |

Package-level `oxlint.config.ts` and `oxfmt.config.ts` spread the root config objects, so root changes flow into every package automatically. Add package-specific overrides only when a package genuinely needs different rules (for example `apps/playground` enables browser globals).

## OpenCode

Project configuration lives in `.opencode/opencode.jsonc`; see [architecture.md#opencode](./architecture.md#opencode) for details. Commands live in `.opencode/commands/` and are invoked in the TUI:

| Command                                        | Purpose                                                         |
| ---------------------------------------------- | --------------------------------------------------------------- |
| `/create-package <package-name> <description>` | Scaffold, format, register and verify a package                 |
| `/tidy-agent-docs`                             | Review agent docs against the code and tighten them             |
| `/commit`                                      | Create Conventional Commit(s) from current changes              |
| `/discussion`                                  | Discussion mode: grill, write docs and `implementation-todo.md` |
| `/implement`                                   | Implement the plan in `implementation-todo.md`                  |

## Committing

See [commit-conventions.md](./commit-conventions.md) for the full rules. `/commit` stages the intended changes, splits them into logical commits, reports the result and does not push.

## Checklist before finishing

1. `bun run check` passes; run root `lint`/`typecheck` as well when root configs, scripts or docs change.
2. New public API is exported from the package's public entry point(s) and documented in its `docs/architecture.md`.
3. Tests live under `test/` (Playwright specs under `packages/e2e/test/`) and cover the change.
4. Package `AGENTS.md` is updated if commands, layout or rules changed.
5. Dependencies follow catalog, direction and dependency-approval rules; no package or app was created without an explicit request or `/create-package`.
6. Changes are grouped into one or more logical Conventional Commits.
