# Use Drizzle for @ark/shape persistence

We use Drizzle for schema definitions, typed queries and migrations on top of SQLite via `bun:sqlite`, chosen over Kysely for its first-class Bun SQLite support and explicit migration workflow.

## Considered Options

- **Drizzle**: schema-first definitions, typed queries and `drizzle-kit` migrations; direct `bun:sqlite` support.
- **Kysely**: SQL-like query builder, but requires separate dialect setup and has no built-in migration generator.
