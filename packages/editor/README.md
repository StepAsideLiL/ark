# @ark/editor

Framework-agnostic editor library for ARK with rich-text (ProseMirror) and code (CodeMirror 6) modes over one canonical mdast document. Markdown and HTML are import/export formats.

## Quick start

```ts
import "@ark/editor/style.css";

import { createEditor, parseMarkdown } from "@ark/editor";
import { starterKit } from "@ark/editor/extensions";

const editor = createEditor({
  element: document.querySelector("#editor")!,
  extensions: starterKit(),
  initial: { format: "mdast", value: parseMarkdown("# Hello\n\nStart typing.") },
  mode: "rich",
  sourceFormat: "markdown",
});

await editor.ready;
editor.on("change", () => {
  console.log(editor.getValue("markdown"));
});

editor.getCommands().toggleMark("strong");
await editor.setMode("code");
await editor.setSourceFormat("html");
editor.destroy();
```

- In rich mode, code blocks embed CodeMirror lazily through `LazyCodeBlockNodeView`; core never statically imports CodeMirror.
- In code mode, the serialized source is edited directly. Parsing is debounced and never throws into the UI: errors emit an `error` event and the last good mdast is retained.
- Mode switches preserve content, keep focus, and emit `modeChange`. A `change` event is emitted only if the normalized content actually changed.

## Entry points

| Entry point              | Contents                                                                     |
| ------------------------ | ---------------------------------------------------------------------------- |
| `@ark/editor`            | Host API, extension API, converter engine, format IO, rich surface and types |
| `@ark/editor/code`       | `CodeSurface`, `CodeBlockNodeView`, `codeBlockNodeView`                      |
| `@ark/editor/extensions` | Starter extension factories and `starterKit()`                               |
| `@ark/editor/style.css`  | Minimal plain CSS (no Tailwind required) themeable via CSS variables         |

## API overview

- `createEditor(options): Editor` — options: `element`, `extensions`, `initial`, `mode`, `sourceFormat`, `ariaLabel`, `theme`, `history` hook, optional `parseDocument` override. `editor.ready` resolves after the initial surface mounts (async when starting in code mode).
- `Editor` — `mode`, `sourceFormat`, `setMode(mode)`, `setSourceFormat(format)`, `getValue("markdown" | "html" | "mdast")`, `setValue(DocumentValue)`, `getCommands()`, `getStateSnapshot()`, `setTheme(theme)`, `on(event, listener)`, `focus()`, `destroy()` (idempotent).
- `EditorCommands` — `toggleMark(name, attrs?)`, `setBlockType(name, attrs?)`, `wrapInList(name, attrs?)`, `insertHorizontalRule()`, `undo()`, `redo()`, `executeCommand(name)`, `canExecute(command)`.
- Events: `change`, `modeChange`, `sourceFormatChange`, `stateChange`, `error`, `warn`.
- `defineExtension(definition)` / `resolveExtensions(extensions)` — schema nodes/marks, plugins, keymap, input rules, named commands, node views, and mdast converters. Extensions resolve by priority (descending) then name, with dependency/conflict validation.
- `RichSurface` — `mount`, `getDocument`, `setDocument`, `getSelection`, `setSelection`, `getBlockSelection`, `setBlockSelection`, `onChange`, `onStateChange`, `getStateSnapshot`, command helpers, `focus`, `destroy`, plus accessibility attributes (`role="textbox"`, `aria-multiline`, `aria-label`).
- `CodeSurface` — implements the common `EditorSurface` contract over source strings with format-aware language `Compartment`s, line wrapping, history, search, bracket matching, closing brackets, selection highlighting and light/dark themes.
- Converters and IO — `parseMarkdown`, `stringifyMarkdown`, `parseHtml`, `stringifyHtml`, `parse`, `serialize`, `mdastToProseMirror`, `proseMirrorToMdast`. HTML import is sanitized with an explicit allowlist before becoming mdast.

All stateful pieces (`Editor`, `EditorCommands`, `RichSurface`, `CodeSurface`, `Extension`, `ResolvedExtensions`, converters, `EventEmitter`, NodeViews) are classes; the public factories keep a small functional surface.

## Extension authoring

An extension contributes any combination of `nodes`, `marks`, `plugins`, `keymap`, `inputRules`, `commands`, `toMdast`/`fromMdast` converters, and `nodeViews`.

```ts
import type { Command } from "prosemirror-state";

import { defineExtension } from "@ark/editor";

const clearFormatting: Command = (state, dispatch) => {
  const { from, to, empty } = state.selection;
  if (empty) {
    return false;
  }
  dispatch?.(state.tr.removeMark(from, to));
  return true;
};

export const clearFormattingExtension = defineExtension({
  name: "clear-formatting",
  priority: 10,
  dependencies: [],
  commands: {
    clearFormatting: () => clearFormatting,
  },
  keymap: () => ({
    "Mod-\\": clearFormatting,
  }),
});

// Use it alongside the starter kit:
const extensions = [...starterKit(), clearFormattingExtension];
editor.getCommands().executeCommand("clearFormatting");
```

Schema and converter entries are contributed together. For example, a custom mark `underline` mapped to mdast emphasis (use it instead of `italicExtension()` to avoid conflicting converters):

```ts
const underlineExtension = defineExtension({
  name: "underline",
  marks: {
    underline: {
      parseDOM: [{ tag: "u" }],
      toDOM: () => ["u", 0],
    },
  },
  fromMdast: {
    emphasis: { kind: "mark", markType: "underline" },
  },
  toMdast: {
    underline: {
      kind: "mark",
      mdastType: "emphasis",
      wrap: (children) => ({ type: "emphasis", children: children as never[] }),
    },
  },
});
```

- Add new **fixtures** as `test/fixtures/*.md`; the conversion corpus picks them up automatically.
- Add new **extensions** as `src/extensions/<name>.ts` exporting `xxxExtension(options?)`, export from `src/extensions/index.ts`, and include it in `starterKit()` when it is a starter feature.
- Run `bun run check` from the repo root after changes.

## Architecture

```text
             createEditor(options)
                      │
                      ▼
                 ┌─────────┐     dynamic import("./code")
                 │ Editor  │ ──────────────────────────────┐
                 └────┬────┘                               │
          EditorSurface│interface                          ▼
          ┌───────────┴────────────┐               ┌──────────────┐
          ▼                        ▼               │ CodeSurface  │
   ┌─────────────┐          ┌──────────────┐       │ + code block │
   │ RichSurface │          │ CodeSurface  │◄──────│ NodeView (CM)│
   │ (PM view)   │          │ (CM view)    │       └──────────────┘
   └──────┬──────┘          └──────┬───────┘
          │ converters             │ parse/serialize
          ▼                        ▼
   ProseMirror Node ◄──────► mdast Root ◄──────► markdown / HTML
                                  ▲
                                  │
                    format IO: remark / rehype / sanitize
```

Extensions resolve to a schema spec, plugin/keymap/input-rule factories, command map, node views and converter tables. The conversion engine is driven entirely by those converter tables; unknown mdast nodes are wrapped in `unknown_block`/`unknown_inline` with the original mdast preserved and a `warn` event emitted, instead of dropping content.

## Known limitations

- **Approximate cross-mode selection**: rich positions map to mdast block offsets, which include markdown/HTML syntax markers. Mapping is best effort and falls back to the start of the document when positions are unavailable.
- **Per-surface history**: each surface keeps its own undo stack; switching modes resets it. The `history` option exposes hooks for a future shared history.
- **Basic GFM tables**: rows/cells are modeled without header/body distinction, colspan or rowspan. Markdown export treats the first row as the header as GFM requires; HTML export renders `td` cells.
- **Unknown mdast nodes**: preserved as opaque placeholder nodes; their inner content is not editable. Markdown export keeps them; HTML export may not represent arbitrary unknown mdast nodes.
- **Sanitized HTML import**: scripts, styles, event handlers and non-allowlisted tags/protocols are stripped. Unsupported safe HTML may be normalized or lost.
- **HTML/markdown normalization**: markdown/HTML conversion goes through mdast, so some construct normalization can occur; switching formats or modes emits `change` only when normalized content differs.
- **Initial code mode is asynchronous**: CodeMirror is lazy-loaded; await `editor.ready` (or `setMode`) before expecting code-mode DOM.
- **jsdom coverage**: jsdom lacks real layout, focus and DOM-selection wiring. CodeMirror/node-view browser focus and selection edge cases are covered by Playwright in `packages/e2e`.
- **Not included**: collaboration, multi-cursor, image upload, raw HTML editing in rich mode, and framework UI components (React belongs in `apps/playground`).

## Scripts

| Script               | Description                                     |
| -------------------- | ----------------------------------------------- |
| `bun run typecheck`  | Typecheck the package with TypeScript           |
| `bun run lint`       | Lint with Oxlint and format with Oxfmt          |
| `bun run test`       | Run unit and jsdom tests with Bun               |
| `bun run test:watch` | Watch tests with Bun                            |
| `bun run build`      | Emit ESM JavaScript and declarations to `dist/` |
| `bun run dev`        | Watch TypeScript build output                   |

## Documentation

See [`docs/architecture.md`](./docs/architecture.md) for the package design and public API details.
