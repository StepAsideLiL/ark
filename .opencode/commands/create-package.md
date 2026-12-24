---
description: Scaffold a new workspace package under packages/
---

Create a new workspace package named `$1` with the description `$2`.

Only use this command when the user explicitly invoked it or asked for that package by name (see the package-creation rule in `AGENTS.md#rules`). Never run the generator or create directories under `packages/` or `apps/` otherwise.

Run the generator from the repository root, passing the name and description as two separate quoted arguments:

```sh
bun .opencode/scripts/create-package.ts "$1" "$2"
```

The generator validates the name, creates the package directory (the unscoped part of the name; see `docs/workflow.md#creating-a-package`), formats the files with Oxfmt, and runs `bun install` to link the workspace. The created layout is described in `docs/architecture.md#package-contract`.

Then run `bun run check` from the repository root to confirm lint, typecheck, tests and build pass. If anything fails, fix the generated package and run the check again. Report the files created and the result of the check. Do not add extra dependencies.
