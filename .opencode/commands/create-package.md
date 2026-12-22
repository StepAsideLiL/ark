---
description: Scaffold a new workspace package under packages/
---

Create a new workspace package named `$1` with the description `$2`.

This command is the only sanctioned way for an agent to create a package. Never run the generator or create directories under `packages/` or `apps/` unless the user explicitly invoked this command or asked for that package or app by name.

Run the generator from the repository root, passing the name and description as two separate quoted arguments:

```sh
bun .opencode/scripts/create-package.ts "$1" "$2"
```

The generator validates the name, creates `packages/<name>` with `AGENTS.md`, `package.json`, `oxlint.config.ts`, `oxfmt.config.ts`, `README.md`, `tsconfig.json`, `tsconfig.build.json`, `docs/architecture.md`, `src/index.ts` and `test/index.test.ts`, formats the new files with Oxfmt and runs `bun install` so the workspace is linked.

Then run `bun run check` from the repository root to confirm typecheck, lint, tests and build all pass. If anything fails, fix the generated package and run the check again. Report the files created and the result of the check. Do not add extra dependencies.
