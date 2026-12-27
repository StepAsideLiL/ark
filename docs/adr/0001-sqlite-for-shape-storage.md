# Store @ark/shape data in SQLite

`@ark/shape` targets a single local **Workspace** and needs dependable full-text search without a server database. We use SQLite through `bun:sqlite`, with a local database file and FTS5 for search, instead of Postgres or another server database.

## Considered Options

- **SQLite via `bun:sqlite`**: local-first, zero external services, built into Bun, supports FTS5.
- **Postgres**: stronger concurrency and search features, but requires a running server that does not fit the local workspace.
