# Build Bun web apps as fullstack SSR servers

ARK apps under `apps/*` are Bun web apps. Each one runs a single `Bun.serve` server that bundles the browser client from an imported HTML shell, serves API routes, and server-renders the shared React tree with `renderToReadableStream`; the client hydrates the streamed markup with `hydrateRoot`. `apps/playground` is the reference implementation and [docs/architecture.md](../architecture.md#bun-web-apps-fullstack-ssr) is the contract for future apps.

## Considered Options

- **Bun fullstack server + React streaming SSR (chosen):** one runtime, one build command and one server entry; `development: { hmr: true }` (or `bun --hot`) provides HMR and dev asset bundling, and `Bun.build({ target: "bun" })` produces the production server and hashed assets. The HTML import route is used internally as a shell and SSR markup is streamed into its `#root` container, so dev asset URLs and HMR survive.
- **Client-only Bun HTML app:** simpler, but ships an empty document, delays first content and has no server-rendered not-found or route titles.
- **Separate frontend bundler/framework:** adds a second toolchain and duplicates routing and asset handling that Bun's fullstack server already provides.

## Consequences

- The shared React `App` must be isomorphic: no browser globals during render, deterministic initial state, pathname passed as a prop, and browser work in effects.
- `server.ts` owns the internal HTML shell route, API routes and SSR catch-all; `ssr-server.tsx` owns `renderToReadableStream` and stream splicing; `build.ts` bundles `server.ts` with `target: "bun"` and copies runtime assets such as migrations.
- Production starts from the bundle directory (`NODE_ENV=production bun dist/server.js`); the server normalizes its working directory so Bun's relative HTML manifest paths resolve.
- Plugins and packages that read runtime files (for example `@ark/shape` migrations) must support bundled paths or be copied into `dist/`.
- Tests cover both raw SSR HTML and hydrated browser behavior, with hydration warnings/errors treated as failures.
