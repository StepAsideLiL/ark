# Workflow

This guide covers day-to-day work in ARK for humans and coding agents. Repo-wide rules are in `AGENTS.md`; design decisions are in `docs/architecture.md`.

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

Run these from the repository root.

| Command                           | What it does                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------- |
| `bun run check`                   | Workspace `lint`, `typecheck`, `test` and `build` tasks via Turborepo             |
| `bun run typecheck`               | Every workspace via Turborepo, then root tool configs and `.opencode/scripts`     |
| `bun run lint`                    | `oxlint --fix && oxfmt --write && oxlint && oxfmt --check` across the repo        |
| `bun run test`                    | Every workspace's `test` script (Bun tests; Playwright in `@ark/e2e`)             |
| `bun run test:e2e`                | Playwright e2e specs via Turborepo (`@ark/e2e` `test:e2e`)                        |
| `bun run build`                   | Every workspace with a `build` script                                             |
| `bun run dev`                     | Start the playground dev server (`bun apps/playground/server.ts`)                 |
| `bun run --filter <pkg> <script>` | Run one script in one workspace (for example `bun run --filter @ark/editor test`) |

`bun run check` runs workspace tasks only; it does not run the root `tsc` check or root Oxlint/Oxfmt on root configs/scripts. Run `bun run lint` and `bun run typecheck` when those change or when you want a full-repo check. Inside a package directory you can also run its scripts directly, for example `bun run test`. For the Windows dev-server shutdown caveat, see `apps/playground/AGENTS.md`.

Tests live in each workspace's top-level `test/` directory; see `docs/architecture.md#testing` for test layout.

### What `lint` does

The lint script runs `oxlint --fix`, then `oxfmt --write`, then `oxlint` and `oxfmt --check` to verify nothing is left to fix. Do not reorder or shorten it. If lint fails after the fix pass, fix the reported files by hand and run `bun run lint` again.

## Creating a package

Only create a package when the user explicitly asks for it or invokes `/create-package` (or the generator command) themselves. Never create a package or app on your own initiative, and never scaffold a placeholder workspace to make a failing check pass — report the blocker and ask instead.

### With OpenCode

```text
/create-package logger "Shared logging utilities"
```

### From a terminal

```sh
bun .opencode/scripts/create-package.ts logger "Shared logging utilities"
```

Both forms run the same generator. The name may be a bare name (`logger` → `@ark/logger`, directory `packages/logger`) or an explicit scoped name (`@acme/logger` → directory `packages/logger`).

The generator:

1. Validates the package name and checks that `packages/<name>` does not already exist.
2. Creates the standard package layout and scripts described in `docs/architecture.md#package-contract`.
3. Formats the new files with Oxfmt.
4. Runs `bun install` so the new workspace is linked and `bun.lock` is updated.

The OpenCode command then runs `bun run check` to verify the new package.

### After generating

1. Replace the placeholder `hello` function in `src/` and its test in `test/` with real code.
2. Update `docs/architecture.md` (and TSDoc) to describe the public API; keep `README.md` to the package name and a short description.
3. Run `bun run check`.
4. Commit with `/commit` or a Conventional Commit.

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

Never import another package's `src/` files directly, and never import from `dist/`. Remember the dependency direction: apps may depend on packages, packages may not depend on apps.

## Adding dependencies

Ask before adding any dependency or catalog entry (see `AGENTS.md`).

### Shared dependency (preferred)

Prefer a catalog when two or more packages need a dependency or when it is part of the shared toolchain. Add the version to a catalog in the root `package.json` and reference it from packages:

```sh
bun add --catalog zod  # adds to workspaces.catalog and writes "catalog:"
```

Use `bun add --catalog=<name> <pkg>` for a named catalog (for example `--catalog=testing`) and write `"catalog:<name>"` in the package.

In a package's `package.json`:

```json
{
  "dependencies": {
    "zod": "catalog:"
  }
}
```

### Single-package dependency

If only one package will ever use it, add the dependency directly to that package's `package.json` with its version range:

```sh
cd packages/logger
bun add picocolors
```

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

Project configuration lives in `.opencode/opencode.jsonc`; see `docs/architecture.md#opencode` for details. Commands live in `.opencode/commands/` and are invoked in the TUI:

| Command                                        | Purpose                                             |
| ---------------------------------------------- | --------------------------------------------------- |
| `/create-package <package-name> <description>` | Scaffold, format, register and verify a package     |
| `/tidy-agent-docs`                             | Review agent docs against the code and tighten them |
| `/commit`                                      | Create a Conventional Commit from current changes   |

## Committing

See `docs/commit-conventions.md` for the full rules. `/commit` stages the intended changes, splits them into logical commits, reports the result and does not push.

## Checklist before finishing

1. `bun run check` passes; run root `lint`/`typecheck` as well when root configs, scripts or docs change.
2. New public API is exported from the package's public entry point(s) and documented in its `docs/architecture.md`.
3. Tests live in `test/` and cover the change.
4. Package `AGENTS.md` is updated if commands, layout or rules changed.
5. Dependencies follow catalog, direction and dependency-approval rules.
6. No package or app was created without an explicit user request or `/create-package` command.
7. Changes are grouped into one or more logical Conventional Commits.
