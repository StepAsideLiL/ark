# Architecture

ARK is an agentic workspace for learning, coding and building. It is a Bun, TypeScript and Turborepo monorepo that optimizes for two audiences at once:

- **Apps**: `@ark/webapp` (`apps/webapp`) is the persistent ARK Workspace app — a CLI (`ark`) that serves a Bun fullstack SSR workbench backed by `@ark/core`; `@ark/playground` remains the package/component showcase.
- **Core**: `@ark/core` (`packages/core`) owns the OS Config Workspace Registry, per-Workspace `<workspace>/.ark/shape.db` Shape stores and the transport-agnostic oRPC + Zod contract; see ADR 0006 and ADR 0007. Library packages stay framework-agnostic and are consumed through their public entries.

- **Humans** get fast tooling, clear conventions and one command that verifies workspace tasks.
- **Agents** get explicit, local instructions: a root `AGENTS.md`, package/app `AGENTS.md` files, the package generator and OpenCode commands.

## Goals

1. **One check command.** `bun run check` runs every workspace's `lint`, `typecheck`, `test` and `build` tasks through Turborepo; see [AGENTS.md#commands](../AGENTS.md#commands) for how root files are checked.
2. **Consistency without repetition.** TypeScript, Oxlint, Oxfmt and Turborepo settings live at the root; packages spread them and override only what differs.
3. **One version per shared dependency.** Shared versions live in Bun catalogs in the root `package.json`; single-consumer dependencies use a direct version range in their package.
4. **Local guidance.** Agent instructions live next to the code they describe (`AGENTS.md` at root and in packages/apps).
5. **Boring, explicit structure.** New packages are produced by `/create-package` so every library package looks the same.

## Repository layout

```text
ark/
├── apps/                  # deployable fullstack SSR apps (each has its own AGENTS.md)
├── packages/              # shared libraries (each has its own AGENTS.md; e2e is test-only)
├── docs/                  # guides loaded into OpenCode; ADRs in docs/adr
├── .agents/skills/        # installed agent skills, listed in skills-lock.json
├── .opencode/
│   ├── opencode.jsonc     # project config for OpenCode
│   ├── commands/
│   │   ├── commit.md
│   │   ├── create-package.md
│   │   ├── discussion.md
│   │   ├── implement.md
│   │   └── tidy-agent-docs.md
│   └── scripts/
│       └── create-package.ts
├── .vscode/
│   ├── settings.json
│   └── extensions.json
├── AGENTS.md              # root agent instructions
├── GLOSSARY.md            # shared domain language
├── README.md
├── skills-lock.json       # installed skill versions and provenance
├── package.json           # workspaces, catalogs, scripts, root devDependencies
├── turbo.json             # Turborepo task graph
├── bunfig.toml            # Bun config (Tailwind plugin for HTML/static routes)
├── tsconfig.base.json     # shared compiler options
├── tsconfig.json          # root tool configs + .opencode/scripts
├── oxlint.config.ts       # shared lint rules
└── oxfmt.config.ts        # shared formatting rules
```

## Tooling decisions

### Bun workspaces and catalogs

The root `package.json` lists `apps/*` and `packages/*` under `workspaces.packages` and declares Bun catalogs:

- **Default catalog** (`catalog`): shared tooling — TypeScript, Oxlint, `oxlint-tailwindcss`, Oxfmt and Turborepo.
- **`testing`**: test runtime packages — `@types/bun`, Playwright, jsdom and its types.
- **`editor`**: editor dependencies — ProseMirror, CodeMirror, remark/rehype and mdast utilities used by `@ark/editor`.
- **`playground`**: React, `react-dom` and their types, `tailwindcss` and `bun-plugin-tailwind` used by `@ark/ui`, `apps/playground` and the root build.
- Single-consumer UI dependencies (`@ui-sdk/core`, `@ui-sdk/react`, `cn`, `cva`) use direct ranges in `packages/ui/package.json`.

Packages reference cataloged dependencies with `"catalog:"` or `"catalog:<name>"` rather than a hard-coded version, so an upgrade is one edit in the root `package.json` followed by `bun install`. See [workflow.md#adding-dependencies](./workflow.md#adding-dependencies) for adding a dependency.

### Turborepo

`turbo.json` defines the task graph:

| Task        | Depends on | Notes                                                                                     |
| ----------- | ---------- | ----------------------------------------------------------------------------------------- |
| `build`     | `^build`   | Emits `dist/` for each workspace that defines a build script                              |
| `typecheck` | —          | Runs each workspace's `typecheck` script                                                  |
| `lint`      | —          | Runs each workspace's `lint` script (Oxlint fix + Oxfmt write + check)                    |
| `test`      | —          | Runs each workspace's `test` script (Bun tests; Playwright in `@ark/e2e`)                 |
| `test:e2e`  | `^build`   | Uncached Playwright task for `@ark/e2e`                                                   |
| `dev`       | —          | Persistent, never cached; workspace `dev` scripts (editor build watch, playground server) |

Root scripts call Turbo for workspace tasks and run root-level tools directly where needed: root `lint` runs Oxlint/Oxfmt over the repo, and root `typecheck` adds `tsc --noEmit -p tsconfig.json` for the root tool configs and `.opencode/scripts`. `bun run check` runs Turbo in phases — lint first, then typecheck and build, then tests — so Oxfmt/Oxlint fixes finish before the e2e dev server watches the workspace and HMR reloads cannot race running tests. Turborepo does not execute root package scripts as tasks, so there is no recursion.

`globalDependencies` includes `tsconfig.base.json`, `oxlint.config.ts`, `oxfmt.config.ts` and `bun.lock`, so changing a shared config invalidates the cache.

### TypeScript

- `tsconfig.base.json` holds the shared strict compiler options, `.ts` import rewriting and bundler resolution; read it for the flags.
- `allowImportingTsExtensions` and `rewriteRelativeImportExtensions` let source files import with `.ts` extensions (which Bun runs directly), while `tsc` rewrites those specifiers to `.js` when emitting a build. `noEmit` is on in the base config, so type checking never writes files.
- Root `tsconfig.json` typechecks the tool configs and `.opencode/scripts/**/*.ts`.
- Each workspace's `tsconfig.json` includes its source, tests and package/app config files. Library packages also have `tsconfig.build.json`, which emits JS, declarations and source maps from `src/` only; `@ark/playground` builds its fullstack server with `Bun.build({ target: "bun" })` and `@ark/e2e` has no build.

### Package exports and build output

Library packages export TypeScript source directly:

```json
{
  "exports": {
    ".": "./src/index.ts"
  }
}
```

`@ark/editor` also exports `@ark/editor/code`, `@ark/editor/extensions` and `@ark/editor/style.css`; `@ark/ui` exports only `@ark/ui/react/*` subpaths and has no root barrel.

Bun executes TypeScript natively and TypeScript resolves source through `exports`, so workspace consumers do not need to build dependencies first. The `build` script still runs `tsc -p tsconfig.build.json` to produce `dist/` (JavaScript, declarations and source maps) for publishing, packaging or verification. Workspace code must never import from `dist/` or edit generated files.

### Oxlint and Oxfmt

- Both tools use TypeScript config files: `oxlint.config.ts` and `oxfmt.config.ts`.
- Oxlint and Oxfmt resolve the nearest config file for each linted/formatted file. A package's config therefore **replaces** the root config rather than merging with it, so every package config imports the root config and spreads it. That keeps package-level overrides possible without drifting from root rules.
- Oxlint runs with the `eslint`, `typescript`, `unicorn`, `oxc`, `import`, `promise` and `node` plugins, correctness rules as errors, and suspicious/perf rules as warnings.
- Tailwind class linting uses the `oxlint-tailwindcss` JS plugin from the root `oxlint.config.ts`, reading the `packages/ui/src/react/style/global.css` entry point: canonical classes warn, conflicting/unknown classes error, and the non-Tailwind `editor-host` marker is allowlisted. Package configs inherit the plugin, settings and rules by spreading the root config.
- Oxfmt formats TypeScript, JavaScript, JSON, Markdown and more; sorts imports into stable groups; sorts `package.json` keys and scripts; and sorts Tailwind classes in configured class helpers.
- The root `lint` script is intentionally `oxlint --fix && oxfmt --write && oxlint && oxfmt --check`: fix first, then verify nothing is left to fix.

TypeScript config files for Oxlint and Oxfmt are executed by Node.js, which is why the repo requires Node 22.18+ in addition to Bun. Bun runs the package scripts and the generator.

### Styling and UI

Use **Tailwind CSS** and `@ark/ui` for application and playground UI styling. Package-specific API, subpaths, theme tokens, ui-sdk/cva rules and tests live in `packages/ui/AGENTS.md` and `packages/ui/docs/architecture.md`.

- `@ark/ui` is the shared React 19 UI package: ui-sdk wrappers, the React `Editor` component over `@ark/editor`, hooks (`useEditor`, `useTheme`), `cn` + configured `cva`, and the Tailwind entry `@ark/ui/react/style/global.css`.
- Apps import `@ark/ui/react/style/global.css` once. Its import order is `@ui-sdk/core/layer.css`, `@ark/editor/style.css`, `tailwindcss`, then `@ui-sdk/core/web.css` with `layer(components)`; light/dark theme tokens and ui-sdk token mappings live there.
- `useTheme` toggles `.dark` and `data-theme` on `<html>`: `.dark` switches the Tailwind tokens, while `data-theme` also drives `@ark/editor`'s theme.
- Tailwind is CSS-first (v4); do not add `tailwind.config.js` unless a feature genuinely needs it. `bun-plugin-tailwind` is wired in `bunfig.toml` under `[serve.static] plugins = ["bun-plugin-tailwind"]` for the Bun dev server and passed to `Bun.build({ plugins: [tailwindPlugin] })` in `apps/playground/build.ts`.
- UI dependencies (`@ui-sdk/react`, `@ui-sdk/core`, `cn`, `cva`) use direct ranges in `packages/ui/package.json`. React, React DOM, Tailwind and `bun-plugin-tailwind` versions come from the `playground` catalog.
- `@ark/editor/style.css` is plain CSS driven by CSS custom properties and must not use Tailwind directives or React, so consumers can use it with or without Tailwind.

### Bun web apps (fullstack + SSR)

Every app under `apps/*` is a Bun fullstack web app with server-side rendering. `apps/playground` is the reference implementation; new Bun apps must follow the same structure. See [ADR 0005](./adr/0005-bun-web-apps-fullstack-ssr.md).

```text
apps/<name>/
├── server.ts          # Bun.serve routes, dev/production mode and shutdown
├── ssr-server.tsx     # renderToReadableStream + Bun shell stream splicing
├── index.html         # Bun HTML shell with <div id="root"></div>
├── build.ts           # Bun.build server.ts with target "bun"
├── src/
│   ├── main.tsx       # global.css + hydrateRoot
│   ├── App.tsx        # shared server/client component
│   └── ...
├── test/              # Bun unit tests, including SSR response tests
└── AGENTS.md / README.md / package.json / tsconfig.json / oxlint + oxfmt configs
```

- **One server entry.** `server.ts` owns `Bun.serve({ routes })`. Routes cover an internal HTML shell import (`import index from "./index.html"`), API endpoints (per-method handlers, dynamic `:params` or a wildcard router), and an SSR catch-all handler. There is no separate frontend bundler or dev server; Tailwind is wired through `bunfig.toml` `[serve.static]` and `plugins: [tailwindPlugin]` in `build.ts`.
- **Development mode.** In development set `development: { hmr: true, console: true }` (or `true`); Bun re-bundles the imported HTML shell on request and serves bundled assets with HMR. In production set `development: false` so HTML assets come from the prebuilt manifest.
- **SSR streaming.** `index.html` is a document shell with `<div id="root"></div>`. The SSR handler renders the shared React tree with `renderToReadableStream` from `react-dom/server`, passing the request pathname to the app. To keep Bun's generated asset URLs, stylesheet links and HMR scripts, fetch the Bun-processed shell from the internal HTML route (for example `/_ark/shell`) and stream the prefix, React stream and suffix as one HTML response with `Content-Type: text/html; charset=utf-8`. Known pages return `200`; unknown paths render the not-found page with status `404`. Production caches the shell HTML; development fetches it per request.
- **Hydration.** `src/main.tsx` imports `@ark/ui/react/style/global.css` once and calls `hydrateRoot` on `#root` with the same initial pathname prop the server used (falling back to `createRoot` only when `#root` is empty). Keep `<StrictMode>` around the app.
- **Isomorphic components.** `App` and every page component render on both server and client: no direct `window`/`document` access during render, derive routing from the pathname prop, keep initial state deterministic, and move dates, randomness and browser APIs into effects or event handlers. Set `document.title` in an effect; the SSR response injects the matching `<title>` from the route catalog. Hydration must produce no React mismatch warnings or console errors.
- **Production build.** `build.ts` bundles the server entry with `Bun.build({ entrypoints: ["server.ts"], target: "bun", minify: true, plugins: [tailwindPlugin] })` into `dist/`, which contains `server.js`, the hashed client JS/CSS, `index.html` and any runtime assets (copy non-bundled files such as migrations into `dist/`). Run the build with `NODE_ENV=production bun dist/server.js`; the server changes into the bundle directory so Bun's manifest paths resolve from there.
- **Testing.** Unit-test the SSR response (status, title, rendered markup, shell assets) in `test/ssr.test.tsx`; Playwright specs should assert raw server-rendered HTML via `request.get` and continue to fail on browser console errors so hydration regressions are caught.
- **App-specific data.** Keep data access behind the app server (example: `shape-server.ts` exposes `/api/shape/*` and accepts a `migrationsFolder` for bundled builds); the shared UI calls those HTTP routes.

### Testing

Tests live under each workspace's `test/` directory, never in `src/`:

- `test/**/*.test.ts` or `test/**/*.test.tsx` (React) — unit tests run by Bun's built-in runner (`bun:test`). Subfolders such as `test/unit/` and `test/dom/` keep larger suites organized.
- `packages/e2e/test/*.spec.ts` — end-to-end specs run by Playwright in `@ark/e2e`.

Workspace `tsconfig.json` files include `test/`, so tests are typechecked and linted like source files, while library `tsconfig.build.json` configs compile only `src/` into `dist/`. No unit test framework dependency is needed.

### OpenCode

`.opencode/opencode.jsonc` configures OpenCode for the repository:

- `instructions` loads `docs/*.md` alongside the automatically discovered `AGENTS.md` files.
- `formatter` enables Oxfmt and disables Prettier/Biome.
- `watcher.ignore` hides dependencies, build output and caches.
- `permissions` ask before `git push` and running the package generator; `mcp` exposes Playwright browser automation tools.
- `.agents/skills/` holds repo-installed agent skills locked in `skills-lock.json`: `ui-sdk` and `cva-best-practices` for work in `packages/ui`, `skill-creator` for skills, and `grill-with-docs`, `grilling` and `domain-modeling` for discussion mode. `packages/ui/AGENTS.md` tells agents to follow the ui-sdk skills and read the installed ui-sdk docs.

Project commands live in `.opencode/commands/` (`/create-package`, `/tidy-agent-docs`, `/commit`, `/discussion`, `/implement`); see the command table in `docs/workflow.md#opencode`. Helper logic lives in `.opencode/scripts/` so commands stay short and deterministic.

### VS Code

`.vscode/settings.json` uses `oxc.oxc-vscode` for linting and formatting, including format-on-save in `file` mode, runs `source.fixAll.oxc` on save so Oxlint applies its autofixes (including Tailwind v4 canonical classes), and disables Prettier, ESLint and Biome. CSS files use the `tailwindcss` language mode for Tailwind CSS IntelliSense, while `tailwindCSS.lint.suggestCanonicalClasses` is ignored so canonical diagnostics and fixes come from Oxlint only. `oxc.configPath` / `oxc.fmt.configPath` are deliberately **not** set: leaving them unset keeps nested config discovery working for packages. `.vscode/extensions.json` recommends Oxc, Tailwind CSS, Bun, EditorConfig, TypeScript error formatting and YAML support, and marks Prettier/ESLint/Biome as unwanted.

## Dependency rules

Repo-wide dependency and import rules live in the root `AGENTS.md`. Design consequences: workspace packages export source through `exports`, apps compose packages and stay thin, and packages never depend on apps or deep-import another package's `src/`.

## Package contract

Standard library packages generated by `/create-package` have:

```text
<package>/
├── AGENTS.md             # Commands, Layout, Rules
├── README.md             # package name and purpose only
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

Library package scripts:

| Script      | Command                                                    |
| ----------- | ---------------------------------------------------------- |
| `typecheck` | `tsc --noEmit -p tsconfig.json`                            |
| `lint`      | `oxlint --fix && oxfmt --write && oxlint && oxfmt --check` |
| `test`      | `bun test`                                                 |
| `build`     | `tsc -p tsconfig.build.json`                               |

`@ark/e2e` is the test-only exception: it has `AGENTS.md`, `README.md`, `playwright.config.ts` and `test/`, with `typecheck`, `lint` and `test` scripts but no `src/`, `docs/architecture.md` or `build`. Apps such as `@ark/playground` define `build`, `typecheck`, `lint`, `test` and `dev` scripts and follow the [Bun web apps](#bun-web-apps-fullstack-ssr) fullstack SSR contract.

## Extending the workspace

Packages and apps are created only on explicit instruction (see [AGENTS.md#rules](../AGENTS.md#rules)); never scaffold placeholder workspaces to make a failing check pass. `/create-package` and the generator command are the sanctioned path for a new library package; steps are in [workflow.md#creating-a-package](./workflow.md#creating-a-package).

- **New app:** only when the user explicitly requests one; follow the [Bun web apps](#bun-web-apps-fullstack-ssr) contract and `apps/playground` (`AGENTS.md`, `README.md`, `server.ts` + `ssr-server.tsx` + `index.html`, `src/main.tsx` hydration, `build.ts` fullstack build and `build`/`typecheck`/`lint`/`test`/`dev` scripts). Apps depend on packages, never the reverse.
- **New dependency:** ask first, then add a shared version to a root catalog or a direct range to a single consuming package ([workflow.md#adding-dependencies](./workflow.md#adding-dependencies)).
- **New shared tool:** add its version to the default catalog and its config to the root, then have package configs spread the root config.

## Non-goals and open decisions

- Bun web apps use Bun's built-in fullstack dev server, HTML imports, `Bun.build({ target: "bun" })` and React streaming SSR as demonstrated by `apps/playground`; do not add a separate browser bundler or client-only app pipeline. Library packages stay framework-agnostic and UI-only concerns live in `@ark/ui`.
- Packages are private and consume source directly. If a package must be published, switch its `exports` to `dist/` and add publishing configuration, while keeping Turbo's `build` dependency.
- No CI workflow is committed yet; the intended CI entry point is `bun install --frozen-lockfile && bun run check`.
