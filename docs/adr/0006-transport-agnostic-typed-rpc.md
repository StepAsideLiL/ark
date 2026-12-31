# Keep the RPC contract transport-agnostic and typed

ARK's browser UI talks to a local Bun server and may later need WebSocket push without rewriting domain procedures. `@ark/core` owns the oRPC 2 router, Zod input/output schemas, typed errors and procedure handlers, while `@ark/webapp` mounts that same router over HTTP with `@orpc/server/fetch` and calls it with `@orpc/client/fetch`; the server-side OS folder picker is an adapter injected by `@ark/webapp`, and Workspace-scoped procedures take an explicit `workspaceId` because the active Workspace lives in the browser session, not on the server. Moving to WebSocket later replaces only the `@orpc/server/websocket` and `@orpc/client/websocket` adapters, not the router or procedures.

## Considered Options

- **oRPC + Zod, transport adapters swapped at the app edge (chosen):** end-to-end types, runtime validation with Standard Schema, typed errors, and one router shared across HTTP and WebSocket adapters.
- **Plain HTTP JSON resources:** simple and inspectable, but requires hand-written client types and validation, and a WebSocket path would need a second dispatch layer.
- **GraphQL:** flexible querying and a schema, but heavier than a local single-user app needs.
- **tRPC:** well-known typed RPC, but subscriptions and WebSocket wiring are more involved than switching oRPC's adapters.

## Consequences

- `@ark/core` has no React, HTTP server or SSR dependency; `@ark/webapp` has no domain logic.
- Every Workspace-scoped procedure carries `workspaceId`; procedures do not depend on server-side session state.
- v1 has no realtime channel or subscriptions; the client refetches after mutations and treats concurrent writes as last-write-wins.
