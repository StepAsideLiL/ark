# Workflow

This guide covers day-to-day work in ARK for humans and coding agents.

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

| Command                           | What it does                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------- |
| `bun run check`                   | `typecheck` → `lint` → `test` → `build`; the unified agent check                   |
| `bun run typecheck`               | Typechecks every workspace, then the root tool configs                             |
| `bun run lint`                    | `oxlint --fix && oxfmt --write && oxlint && oxfmt --check`                         |
| `bun run test`                    | Runs every workspace's tests with `bun test`                                       |
| `bun run build`                   | Builds every workspace with a `build` script                                       |
| `bun run --filter <pkg> <script>` | Runs one script in one workspace (for example `bun run --filter @ark/logger test`) |

Inside a package directory you can also run its scripts directly, for example `bun run test`.

Workspace tests live in each workspace's `test/` directory, never in `src/`: unit tests as `test/*.test.ts` (run by `bun test`) and Playwright specs as `test/*.spec.ts` in `packages/e2e`.

### What `lint` does

1. `oxlint --fix` applies safe automatic lint fixes.
2. `oxfmt --write` formats every supported file.
3. `oxlint` verifies there are no remaining lint errors.
4. `oxfmt --check` verifies formatting is clean.

Do not reorder or shorten this script. If lint fails after the fix pass, fix the reported files by hand and run `bun run lint` again.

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
2. Creates:
   - `AGENTS.md` (Commands, Layout, Rules)
   - `package.json` with `typecheck`, `lint`, `test` and `build` scripts and catalog-based devDependencies
   - `oxlint.config.ts` and `oxfmt.config.ts` that spread the root configs
   - `README.md`, `docs/architecture.md`, `src/index.ts` and `test/index.test.ts`
   - `tsconfig.json` (includes `src` and `test`) and `tsconfig.build.json` (compiles only `src`)
3. Formats the new files with Oxfmt.
4. Runs `bun install` so the new workspace is linked and `bun.lock` is updated.

The OpenCode command then runs `bun run check` to verify the new package.

### After generating

1. Replace the placeholder `hello` function in `src/` and its test in `test/` with real code.
2. Update `README.md` and `docs/architecture.md` to describe the public API.
3. Run `bun run check`.
4. Commit with `/commit` or a Conventional Commit.

## Using one workspace package from another

Add the dependency to the consuming package's `package.json` using the workspace protocol, then run `bun install`:

```json
{
  "dependencies": {
    "@ark/logger": "workspace:*"
  }
}
```

Import only through the package entry point:

```ts
import { hello } from "@ark/logger";
```

Never import `@ark/logger/src/internal.ts` directly, and never import from `dist/`.

Remember the dependency direction: apps may depend on packages, packages may not depend on apps.

## Adding dependencies

Ask before adding any dependency or catalog entry (see `AGENTS.md`).

### Shared dependency (preferred)

Add the version to a catalog in the root `package.json` and reference it from packages:

```sh
bun add --catalog zod           # adds to workspaces.catalog and writes "catalog:"
bun add --catalog=testing vitest # adds to workspaces.catalogs.testing and writes "catalog:testing"
```

In a package's `package.json`:

```json
{
  "dependencies": {
    "zod": "catalog:"
  }
}
```

### Single-package dependency

If only one package will ever use it, add the dependency to that package with an exact range:

```sh
cd packages/logger
bun add picocolors
```

Prefer a catalog when two or more packages need the same dependency, or when the dependency is part of the shared toolchain.

## Editing shared tooling

| Concern            | File(s)                                       |
| ------------------ | --------------------------------------------- |
| Lint rules         | `oxlint.config.ts` (root)                     |
| Formatting rules   | `oxfmt.config.ts` (root)                      |
| TypeScript options | `tsconfig.base.json`                          |
| Task graph/caching | `turbo.json`                                  |
| Shared versions    | root `package.json` → `workspaces.catalog(s)` |
| Root scripts       | root `package.json` → `scripts`               |

Package-level `oxlint.config.ts` and `oxfmt.config.ts` spread the root config object, so root changes flow into every package automatically. Only add package-specific overrides when a package genuinely needs different rules.

## OpenCode

Project configuration lives in `.opencode/opencode.jsonc`. Commands live in `.opencode/commands/` and are invoked in the TUI:

| Command                                        | Purpose                                           |
| ---------------------------------------------- | ------------------------------------------------- |
| `/create-package <package-name> <description>` | Scaffold, format, register and verify a package   |
| `/commit`                                      | Create a Conventional Commit from current changes |

OpenCode discovers `AGENTS.md` from the workspace directory upward and loads nested `AGENTS.md` files as it reads files in those areas. `docs/*.md` is loaded through the `instructions` setting.

## Committing

See [`docs/commit-conventions.md`](./commit-conventions.md) for the full rules. In short:

- Header: `<type>(<scope>): <subject>` (scope optional, `!` for breaking changes).
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Subject: imperative, lowercase, no trailing period, at most 72 characters.
- Body explains what and why; breaking changes use a `BREAKING CHANGE:` footer.
- `/commit` stages the intended changes, commits them and does not push.

## Checklist before finishing

1. `bun run check` passes.
2. New public API is exported from `src/index.ts` and documented in the package `README.md`.
3. Tests live in `test/` (never in `src/`) and cover the change.
4. Package `AGENTS.md` is updated if commands, layout or rules changed.
5. Dependencies follow catalog and direction rules.
6. No package or app was created without an explicit user request or `/create-package` command.
7. Changes are grouped into one or more logical Conventional Commits.
