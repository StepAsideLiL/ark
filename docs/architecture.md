# Architecture

ARK is an agentic workspace for learning, coding and building. It is a Bun, TypeScript and Turborepo monorepo that optimizes for two audiences at once:

- **Humans** get fast tooling, clear conventions and one command that verifies everything.
- **Agents** get explicit, local instructions: a root `AGENTS.md`, a package-level `AGENTS.md`, deterministic generators and OpenCode commands.

## Goals

1. **One check command.** `bun run check` runs typecheck, lint/format, tests and build in that order. If it passes, the workspace is healthy.
2. **Consistency without repetition.** TypeScript, Oxlint, Oxfmt and Turborepo settings live at the root; packages inherit or extend them.
3. **One version per dependency.** Shared dependency versions are defined once in Bun catalogs in the root `package.json`.
4. **Local guidance.** Instructions for agents live next to the code they describe (`AGENTS.md` at root and in every package).
5. **Boring, explicit structure.** New packages are produced by a generator so every package looks the same.

## Repository layout

```text
ark/
├── apps/                  # deployable applications (each has its own AGENTS.md)
├── packages/              # shared libraries (each has its own AGENTS.md)
├── docs/                  # detailed guides for humans and agents
├── .opencode/
│   ├── opencode.jsonc     # project config for OpenCode
│   ├── commands/
│   │   ├── create-package.md
│   │   └── commit.md
│   └── scripts/
│       └── create-package.ts
├── .vscode/
│   ├── settings.json
│   └── extensions.json
├── AGENTS.md              # root agent instructions
├── README.md
├── package.json           # workspaces, catalogs, scripts, root devDependencies
├── turbo.json             # Turborepo task graph
├── bunfig.toml            # Bun config (Tailwind plugin for static dev routes)
├── tsconfig.base.json     # shared compiler options
├── tsconfig.json          # root tool configs + .opencode/scripts
├── oxlint.config.ts       # shared lint rules
└── oxfmt.config.ts        # shared formatting rules
```

## Tooling decisions

### Bun workspaces and catalogs

The root `package.json` lists workspaces under `workspaces.packages`:

```json
{
  "workspaces": {
    "packages": ["apps/*", "packages/*"],
    "catalog": { "typescript": "^7.1.2" },
    "catalogs": {
      "testing": { "@types/bun": "^1.5.0" }
    }
  }
}
```

- The **default catalog** (`catalog`) holds shared tooling: TypeScript, Oxlint, Oxfmt and Turborepo.
- The **named catalog** (`testing`) holds test-runtime packages (`@types/bun`, Playwright, jsdom and its types).
- Named catalogs `editor` (ProseMirror, CodeMirror, unified/remark/rehype) and `playground` (React, Tailwind CSS and types) hold feature dependencies used by `@ark/editor`, `@ark/ui` and `apps/playground`.
- Workspace packages reference catalog entries with `"catalog:"` or `"catalog:<name>"` instead of hard-coded versions.
- `bun add --catalog <pkg>` (or `--catalog=testing`) adds a package to the catalog and writes the catalog reference to the current workspace package.

This keeps upgrades to a single edit in the root `package.json` followed by `bun install`.

### Turborepo

`turbo.json` defines the task graph:

| Task        | Depends on | Notes                                                                  |
| ----------- | ---------- | ---------------------------------------------------------------------- |
| `build`     | `^build`   | Emits `dist/` for each package that defines a build script             |
| `typecheck` | —          | Runs each workspace's `typecheck` script                               |
| `lint`      | —          | Runs each workspace's `lint` script (Oxlint fix + Oxfmt write + check) |
| `test`      | —          | Runs each workspace's `test` script (Bun test runner)                  |
| `dev`       | —          | Persistent, never cached                                               |

Root scripts call Turbo for workspace tasks and run the root-level tools directly where needed (for example `tsc --noEmit -p tsconfig.json` for the root config files). Turborepo does not execute root package scripts as tasks, so there is no recursion.

`globalDependencies` includes the shared tool configs and `bun.lock`, so changing a shared config invalidates the cache.

### TypeScript

- `tsconfig.base.json` holds strict shared options: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `module: Preserve` and `moduleResolution: bundler`.
- `allowImportingTsExtensions` and `rewriteRelativeImportExtensions` let source files import with `.ts` extensions (which Bun runs directly), while `tsc` rewrites those specifiers to `.js` when emitting a build.
- `noEmit` is on in the base config. Type checking never writes files.
- `tsconfig.json` at the root includes `oxlint.config.ts`, `oxfmt.config.ts` and `.opencode/scripts/**/*.ts`, with `types: ["bun"]`, so the tool configs and OpenCode scripts are typechecked with the Bun/Node type definitions.
- Each package has its own `tsconfig.json` (typecheck, includes `src` and its tool configs) and `tsconfig.build.json` (emits `dist/` with declarations from `src`).

### Package exports and build output

Packages export their TypeScript source directly:

```json
{
  "exports": {
    ".": "./src/index.ts"
  }
}
```

Bun executes TypeScript natively and TypeScript resolves the source through the `exports` field, so workspace consumers do not need to build dependencies first. The `build` script still runs `tsc -p tsconfig.build.json` to produce `dist/` (JavaScript, declarations and source maps) for publishing, packaging or verification. Workspace code must never import from `dist/` or edit generated files.

### Oxlint and Oxfmt

- Both tools use TypeScript config files: `oxlint.config.ts` and `oxfmt.config.ts`.
- Oxlint and Oxfmt resolve the nearest config file for each linted/formatted file. A package's config therefore **replaces** the root config rather than merging with it, so every package config imports the root config and spreads it. That keeps package-level customization possible without drifting from the root rules.
- Oxlint runs with the `eslint`, `typescript`, `unicorn`, `oxc`, `import`, `promise` and `node` plugins, correctness rules as errors, and suspicious/perf rules as warnings.
- Oxfmt formats TypeScript, JavaScript, JSON, Markdown and more; sorts imports into stable groups; sorts `package.json` keys and scripts; and can sort Tailwind classes in class helper functions.
- The root `lint` script is intentionally `oxlint --fix && oxfmt --write && oxlint && oxfmt --check`: fix first, then verify that nothing is left to fix.

TypeScript config files for Oxlint and Oxfmt are executed by Node.js, which is why the repo requires Node 22.18+ in addition to Bun. Bun runs the package scripts and the generator.

### Styling and UI

Use **Tailwind CSS** and `@ark/ui` for application and playground UI styling.

- `@ark/ui` is the shared React 19 UI package: it wraps used `@ui-sdk/react/*` primitives as composable namespaces (for example `Select.Root`) and adds custom components (`Editor` over `@ark/editor`), hooks (`useEditor`, `useTheme`), `cn` + configured `cva`, and the Tailwind entry `@ark/ui/react/style/global.css`. It exports only the components and parts apps consume.
- Apps import styles once via `@ark/ui/react/style/global.css`. Its import order is `@ui-sdk/core/layer.css`, `@ark/editor/style.css`, `tailwindcss`, then `@ui-sdk/core/web.css` with `layer(components)`; light and dark theme custom properties live there and are mapped into Tailwind tokens with `@theme inline`.
- `useTheme` toggles `.dark` and `data-theme` on `<html>`: `.dark` switches the Tailwind tokens, while `data-theme` also drives `@ark/editor`'s theme.
- Tailwind is CSS-first (v4); do not add `tailwind.config.js` unless a feature genuinely needs it. Bun’s Tailwind plugin (`bun-plugin-tailwind`) is the bundler integration: the root `bunfig.toml` enables it under `[serve.static] plugins = ["bun-plugin-tailwind"]` for Bun dev servers (which run from the repo root so workspace files are watched), and app build scripts pass it to `Bun.build({ plugins: [tailwindPlugin] })` (see `apps/playground/build.ts`).
- `@ark/ui` components use ui-sdk’s state data attributes with Tailwind variants and define reusable variants with `cva` configured with `cn` for Tailwind conflict merging. `cva.config.ts` in the package re-exports the same configured functions for cva tooling.
- Shared behavior libraries stay framework-agnostic: `@ark/editor/style.css` is plain CSS driven by CSS custom properties and must not use Tailwind directives or React, so consumers can use it with or without Tailwind.
- ui-sdk and cva agent context lives in `packages/ui/AGENTS.md` with skills installed under `.agents/skills/` (`ui-sdk`, `cva-best-practices`).
- UI dependencies (`@ui-sdk/react`, `@ui-sdk/core`, `cn`, `cva`) belong to `@ark/ui`; React and Tailwind versions come from the `playground` catalog. Playground dependencies (`tailwindcss`, `bun-plugin-tailwind`) live in the `playground` catalog; add Tailwind tooling to the relevant package’s catalog reference rather than hard-coding versions.

### Testing

Tests live in a top-level `test/` directory in each workspace, never in `src/`:

- `test/*.test.ts` — unit tests run by Bun's built-in test runner (`bun:test`).
- `test/*.spec.ts` — end-to-end specs run by Playwright in `packages/e2e`.

`src/` holds production code only. Each workspace's `tsconfig.json` includes `test/`, so tests are typechecked and linted like source files, while `tsconfig.build.json` compiles only `src/` into `dist/`. No unit test framework dependency is needed.

### OpenCode

`.opencode/opencode.jsonc` configures OpenCode for the repository:

- `instructions` loads `docs/*.md` alongside the automatically discovered `AGENTS.md` files.
- `formatter` enables Oxfmt and disables Prettier/Biome.
- `watcher.ignore` hides dependencies, build output and caches.
- `.agents/skills/` holds repo-installed agent skills, currently `ui-sdk` and `cva-best-practices` for work in `packages/ui`; `packages/ui/AGENTS.md` tells agents to follow them and read the installed ui-sdk docs.

`.opencode/commands/` contains two project commands:

- `/create-package <package-name> <package-description>` runs `.opencode/scripts/create-package.ts`, then verifies the result with `bun run check`.
- `/commit` stages the intended changes and creates a Conventional Commit.

Helper logic lives in `.opencode/scripts/` so commands stay short and deterministic.

### VS Code

`.vscode/settings.json` makes `oxc.oxc-vscode` the default formatter, formats on save in `file` mode, runs Oxlint fixes on save and disables Prettier and ESLint. CSS files are associated with the `tailwindcss` language mode (with Oxc as the `[tailwindcss]` formatter) for Tailwind CSS IntelliSense. `oxc.configPath` / `oxc.fmt.configPath` are deliberately **not** set: leaving them unset keeps nested config discovery working for packages. `.vscode/extensions.json` recommends the Oxc, Tailwind CSS, Bun, EditorConfig and supporting extensions, and marks Prettier/ESLint/Biome as unwanted.

## Dependency rules

- Dependencies flow `apps/* → packages/*`.
- `packages/*` must never import from `apps/*`.
- A workspace package is imported only through its public entry point, declared in its `package.json` `exports` field (normally `src/index.ts`). Deep imports into another package's `src/` are forbidden.
- Shared dependency versions come from Bun catalogs. Adding a dependency or catalog entry requires asking first (see `AGENTS.md`).
- In general, put shared code in `packages/*` and keep apps as thin composition layers.

## Package contract

Every package under `packages/*` (and apps, by convention) has:

```text
<package>/
├── AGENTS.md             # Commands, Layout, Rules
├── README.md             # purpose, usage, scripts
├── package.json          # name, exports, scripts, catalog-based devDependencies
├── tsconfig.json         # extends ../../tsconfig.base.json
├── tsconfig.build.json   # emit config for dist/
├── oxlint.config.ts      # spreads root oxlint config
├── oxfmt.config.ts       # spreads root oxfmt config
├── docs/architecture.md  # package design and decisions
├── src/                  # production code
│   └── index.ts          # public entry point
└── test/                 # tests (never inside src/)
    └── index.test.ts     # Bun tests
```

Required package scripts:

| Script      | Command                                                    |
| ----------- | ---------------------------------------------------------- |
| `typecheck` | `tsc --noEmit -p tsconfig.json`                            |
| `lint`      | `oxlint --fix && oxfmt --write && oxlint && oxfmt --check` |
| `test`      | `bun test`                                                 |
| `build`     | `tsc -p tsconfig.build.json`                               |

## Extending the workspace

Packages and apps are created only on explicit instruction. Agents must not run the generator or add anything under `packages/*` or `apps/*` on their own initiative, and must not scaffold placeholder workspaces (for example, to make a failing check pass); report the missing workspace and ask instead. `/create-package` (or the equivalent generator command invoked by the user) is the sanctioned path for a new package.

- **New package:** the user invokes `/create-package` in OpenCode or runs `bun .opencode/scripts/create-package.ts <name> <description>`, then `bun run check`.
- **New app:** only when the user explicitly requests one, create `apps/<name>` with the same conventions, an `AGENTS.md`, and scripts for `build`, `typecheck`, `lint` and `test`. Apps depend on packages, never the reverse.
- **New dependency:** ask first, then either add it to a catalog in the root `package.json` (`bun add --catalog`) or, for a single-consumer dependency, add the exact range to that package.
- **New shared tool:** add its version to the default catalog and its config to the root, then have package configs extend it.

## Non-goals and open decisions

- Browser bundling uses Bun's built-in HTML bundler and dev server (`Bun.serve` HTML imports plus `bun build`), as demonstrated by `apps/playground`. Other apps can follow the same approach when they need browser bundling.
- Packages are private and consume source directly. If a package must be published, switch its `exports` to `dist/` and add publishing configuration, while keeping Turbo's `build` dependency.
- No CI workflow is committed yet; the intended CI entry point is `bun install --frozen-lockfile && bun run check`.
