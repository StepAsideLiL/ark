# @ark/playground

Bun + React playground for `@ark/editor`, composed from `@ark/ui` components and theme styles. The dev server and production build use Bun's built-in HTML bundler (`Bun.serve` + `Bun.build`) with `bun-plugin-tailwind`, with no Vite or other bundler dependency.

## Usage

From `apps/playground`:

```sh
bun run dev
```

Or start it from the repository root:

```sh
bun run dev
# or
bun apps/playground/server.ts
```

Open the printed local URL to exercise rich mode, code mode, markdown/HTML source switching, themes, the toolbar and live markdown/HTML/mdast output. On Windows, stop the server from the terminal that launched `bun run dev` / `bun apps/playground/server.ts`; `bun run --filter @ark/playground dev` can leave the child server running because of Bun's Windows filter runner behavior.

## Scripts

| Script              | Description                                      |
| ------------------- | ------------------------------------------------ |
| `bun run dev`       | Start the Bun HTML dev server from the repo root |
| `bun run build`     | Bundle `index.html` + Tailwind into `dist/`      |
| `bun run typecheck` | Typecheck the app                                |
| `bun run lint`      | Lint with Oxlint and format with Oxfmt           |
| `bun run test`      | Run Bun tests for playground helpers             |

`server.ts` imports `index.html` and serves it through `Bun.serve` with `PORT` (default `3000`) on `127.0.0.1`. `src/main.tsx` imports `@ark/ui/react/style/global.css`; `src/App.tsx` composes `@ark/ui/react/ui/*` controls with the `Editor` component from `@ark/ui/react/components/editor`. `@ark/editor` stays framework-agnostic.
