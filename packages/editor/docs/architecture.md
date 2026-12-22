# @ark/editor architecture

Editor for ARK

## Purpose

Describe what this package is responsible for and what belongs elsewhere.

## Public API

The public entry point is `src/index.ts`, exposed through the `exports` field in `package.json`:

```json
{
  "exports": {
    ".": "./src/index.ts"
  }
}
```

Consumers import only `@ark/editor`; deep imports into `src/` are not part of the API.

## Structure

- `src/index.ts` - public entry point (replace the placeholder `hello` function)
- `src/` - production code only
- `test/index.test.ts` - Bun tests
- `docs/` - package documentation
- `tsconfig.build.json` - emits `dist/` from `src/` when running `bun run build`

## Design decisions

- Exports TypeScript source directly so Bun and TypeScript consume `src/index.ts` without a build step.
- `build` emits `dist/` for packaging and verification, but workspace consumers never import from `dist/`.
- Tests live in `test/`, separate from production code in `src/`; `tsconfig.json` typechecks both, while `tsconfig.build.json` compiles only `src/`.
- Tests use Bun's built-in test runner; no test framework dependency is required.
- Tooling versions come from the root Bun catalogs (`catalog:` and `catalog:testing`).
- `oxlint.config.ts` and `oxfmt.config.ts` spread the root configs so package rules stay in sync with the monorepo.
