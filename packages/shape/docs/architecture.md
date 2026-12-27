# @ark/shape architecture

Framework-agnostic data layer for ARK Shapes and Notes.

## Purpose

`@ark/shape` is the CMS-style domain and persistence library for a single local Workspace. It owns Shape definitions, validation, Note persistence, structured queries, and full-text search. UI components and HTTP transport belong in applications, not in this package.

## Public API

The public entry point is `src/index.ts`, exposed through the `exports` field in `package.json`:

```json
{
  "exports": {
    ".": "./src/index.ts"
  }
}
```

Consumers import only `@ark/shape`; deep imports into `src/` are not part of the API.

`openShapeStore({ file, migrationsFolder? })` opens a SQLite database, applies pending migrations from the package's `drizzle/` folder (or the optional `migrationsFolder` override for bundled servers), seeds the built-in `note` Shape, and returns a `ShapeStore` with:

- Shape operations: `listShapes`, `getShape`, `createShape`, `updateShape`, `deleteShape`
- Note operations: `createNote`, `getNote`, `updateNote`, `deleteNote`
- Query operations: `queryNotes`
- Lifecycle: `close`

Errors are thrown as exported `ShapeError` subclasses with a stable `code`: `ShapeValidationError` (`invalid-input`), `ShapeNotFoundError` (`not-found`), `ShapeConflictError` (`conflict`), and `ShapeDestructiveChangeError` (`destructive-change-required`).

## Structure

- `src/index.ts` — public entry point
- `src/types.ts` — public domain types
- `src/errors.ts` — typed error classes
- `src/validation.ts` — Shape, Field, default and Note validation
- `src/schema.ts` — Drizzle SQLite table definitions
- `src/search.ts` — FTS query parsing and searchable field text
- `src/query.ts` — filter, sort and query validation/SQL fragments
- `src/store.ts` — `openShapeStore` and store implementation
- `drizzle/` — Drizzle SQL migrations, including the `notes_fts` FTS5 table
- `test/` — Bun tests covering Shapes, Notes and queries

## Design decisions

- SQLite via `bun:sqlite` with Drizzle for schema definitions, typed operations and migrations; migrations run automatically when the store opens. See [SQLite storage](../../../docs/adr/0001-sqlite-for-shape-storage.md) and [Drizzle persistence](../../../docs/adr/0002-drizzle-for-shape-persistence.md).
- Notes share one table with common columns (`id`, shape key, title, body, timestamps) and a JSON Field payload validated against their Shape. See [JSON Field values](../../../docs/adr/0003-json-fields-for-custom-shapes.md).
- The package stays framework-agnostic and ships no React or HTTP routes. See [Data-layer boundary](../../../docs/adr/0004-shape-is-a-data-layer-only.md).
- Shapes and Fields have immutable lowercase slug keys and editable labels. Fields and Select options preserve authored order. Built-in `note` is immutable and reserved.
- Every Note has an opaque generated ID, a non-empty title, an optional Markdown body stored as an opaque string, and timestamps. No slugs, statuses or soft-delete in v1.
- v1 Field Kinds are Text, Long Text, Number, Boolean, Date (calendar `YYYY-MM-DD`), Select and Multi Select. Fields support `required`, an optional validated default and ordered Select options; no other constraints in v1.
- Validation is internal and returns field-level issues; no validation dependency is used.
- Search uses SQLite FTS5 over title, body and textual Field values (Text, Long Text, Select, Multi Select). Query terms are ANDed, quoted phrases are supported, and the final unquoted term is prefix-matched. Structured filters cover all Field Kinds and combine with AND. Sorting supports system fields and kind-aware custom Fields with nulls last, always with an ID tie-breaker. Results include `{ items, total, limit, offset }`.
- Shape updates take a complete replacement definition. Removing or retyping a used Field or removing a used Select option is rejected unless an explicit destructive update clears the affected Field values. Deleting a Shape with Notes is always rejected; delete the Notes first.
- `updateNote` patches title/body and replaces `fields` as a whole when provided.
- Custom Field filters and sorts query the JSON payload directly in v1; no normalized Field-value index table is maintained.

## Tooling

- Exports TypeScript source directly so Bun and TypeScript consume `src/index.ts` without a build step.
- `build` emits `dist/` for packaging and verification, but workspace consumers never import from `dist/`.
- Tests live in `test/`, separate from production code in `src/`; `tsconfig.json` typechecks both, while `tsconfig.build.json` compiles only `src/`.
- Tests use Bun's built-in test runner; no test framework dependency is required.
- Tooling versions come from the root Bun catalogs (`catalog:` and `catalog:testing`); `drizzle-orm` and `drizzle-kit` are single-consumer dependencies of this package.
- `oxlint.config.ts` and `oxfmt.config.ts` spread the root configs so package rules stay in sync with the monorepo.
