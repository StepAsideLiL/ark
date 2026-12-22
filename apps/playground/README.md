# @ark/playground

Bun + React + Tailwind CSS demo for `@ark/editor`. The dev server and production build use Bun's built-in HTML bundler (`Bun.serve` + `Bun.build`) with `bun-plugin-tailwind`, with no Vite or other bundler dependency.

## Usage

```sh
bun run dev
```

Open the printed local URL to exercise rich mode, code mode, markdown/HTML source switching, themes, the toolbar and live markdown/HTML/mdast output.

## Scripts

| Script              | Description                                      |
| ------------------- | ------------------------------------------------ |
| `bun run dev`       | Start the Bun HTML dev server from the repo root |
| `bun run build`     | Bundle `index.html` + Tailwind into `dist/`      |
| `bun run typecheck` | Typecheck the app                                |
| `bun run lint`      | Lint with Oxlint and format with Oxfmt           |
| `bun run test`      | Run Bun tests for playground helpers             |

`server.ts` imports `index.html` and serves it through `Bun.serve` with `PORT` (default `3000`) on `127.0.0.1`. The React wrapper lives only in this app (`src/useEditor.ts`, `src/EditorHost.tsx`); `@ark/editor` stays framework-agnostic.
