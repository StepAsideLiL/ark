# @ark/editor architecture

A framework-agnostic editor library with two modes over one canonical mdast document:

- **rich mode** — ProseMirror editing an extension-defined schema
- **code mode** — CodeMirror 6 editing the serialized markdown or HTML source
- Code blocks inside rich mode embed CodeMirror through a ProseMirror `NodeView`, loaded lazily.

## Purpose

`@ark/editor` owns editing surfaces, document conversion and extension contracts. It stays framework-agnostic: React bindings live in `@ark/ui`, which apps consume. Host apps interact through `Editor` and `EditorCommands` (backed by the internal `EditorSurface` contract).

## Public entry points

`package.json` exports four subpaths; workspace consumers import TypeScript source directly and `bun run build` emits matching ESM + declarations to `dist/`.

| Subpath                  | Source                    | Responsibility                                                             |
| ------------------------ | ------------------------- | -------------------------------------------------------------------------- |
| `@ark/editor`            | `src/index.ts`            | App-facing host API (`createEditor`, `Editor`, `EditorCommands`) and types |
| `@ark/editor/code`       | `src/code/index.ts`       | `CodeSurface`, embedded `CodeBlockNodeView` and its CM integration         |
| `@ark/editor/extensions` | `src/extensions/index.ts` | Starter extension factories and `starterKit()`                             |
| `@ark/editor/style.css`  | `src/rich/style.css`      | Themeable styles driven by CSS custom properties                           |

The root entry exposes only what apps consume; internal modules (extension authoring and resolution, converter engines, format IO, `RichSurface`, lazy NodeView helpers, event emitter) are not re-exported from it.

## Structure

```text
src/
├── index.ts                        # core public entry point
├── core/
│   ├── index.ts                    # internal core barrel (not public)
│   ├── types.ts                    # DocumentValue, Mode, SourceFormat, selection and conversion types
│   ├── surface.ts                  # EditorSurface interface
│   ├── converters.ts               # converter entry and context contracts
│   ├── extension.ts                # defineExtension / Extension
│   ├── extensionResolver.ts        # deterministic resolution and validation
│   ├── events.ts                   # EventEmitter with listener isolation
│   └── Editor.ts                   # Editor, EditorCommands, createEditor, mode switching
├── convert/
│   ├── index.ts                    # internal parse/serialize facade
│   ├── formatIO.ts                 # remark/rehype markdown + sanitized HTML IO
│   ├── sanitize.ts                 # explicit HTML allowlist schema
│   ├── mdastToProseMirror.ts
│   └── proseMirrorToMdast.ts
├── rich/
│   ├── index.ts                    # internal RichSurface exports
│   ├── RichSurface.ts              # ProseMirror surface, commands, snapshots
│   ├── keymap.ts                   # list/code-block keyboard helpers
│   ├── lazyCodeBlockNodeView.ts    # plain fallback + dynamic import bridge
│   └── style.css
├── code/
│   ├── CodeSurface.ts              # CodeMirror code surface
│   ├── codeBlockNodeView.ts        # embedded CM editor for rich code blocks
│   └── index.ts                    # `@ark/editor/code` entry
└── extensions/                     # one file per starter extension + starterKit
```

## Design decisions

### OOP structure with small factories

Stateful subsystems are classes with clear ownership and teardown: `Editor`, `EditorCommands`, `RichSurface`, `CodeSurface`, `CodeBlockNodeView`, `LazyCodeBlockNodeView`, `Extension`, `ResolvedExtensions`, `MdastToProseMirrorConverter`, `ProseMirrorToMdastConverter`, `EventEmitter`. The public entry points keep small factories (`createEditor`, `starterKit`, `xxxExtension(options?)`); `defineExtension` is package-internal.

### Canonical mdast and extension converters

`DocumentValue` accepts mdast directly or markdown/HTML strings. Parsing produces mdast; rich mode converts mdast to ProseMirror via extension `fromMdast` tables; exports convert back through `toMdast` tables. The engines know only the structural `root` and text primitives; content node and mark types come from extensions:

- Unknown mdast nodes become `unknown_block`/`unknown_inline` nodes holding the original mdast in an attribute, emit `warn`, and roundtrip unchanged.
- Mark wrappers wrap mdast content deterministically by schema mark order.
- Adjacent ProseMirror text with identical marks is merged and empty text nodes are never emitted.

### HTML sanitization

`parseHtml` runs `rehype-parse` (fragment mode) → `rehype-sanitize` with an explicit allowlist schema (tags, attributes, protocols, stripped raw elements) → `rehype-remark`. Scripts, event handlers and `javascript:` URLs are removed before HTML becomes mdast.

### Lazy CodeMirror and bundle isolation

`src/index.ts` never statically imports `@codemirror/*` or `src/code`. `RichSurface` registers a `LazyCodeBlockNodeView` for `code_block`; it renders a plain `<pre><code>` fallback and only performs `import("../code/index.ts")` when a code block exists or is inserted. `Editor` dynamically imports `src/code/index.ts` when switching to code mode. `test/unit/bundle.test.ts` verifies that `src/core` has no runtime ProseMirror/CodeMirror imports and that the built core graph contains no CodeMirror imports.

### Mode switching, races and history

`Editor` serializes transitions in a last-call-wins loop. Mode switches destroy the old surface before mounting the new one, keep focus if the old surface held it, and compare normalized documents so `change` fires only when content normalization changed. If parsing code source fails while entering rich mode, the editor stays in code mode, emits `error`, and keeps the text. Each surface keeps its own history; the `EditorOptions.history` hook reserves an integration point for future shared history.

### Approximate selection mapping

Rich → code re-parses serialized source for mdast `position` offsets and places the cursor at the block start plus the clamped in-block text offset. Code → rich finds the top-level mdast block containing the cursor offset and restores `blockIndex`/`offsetInBlock` approximately. Missing positions fall back to the start of the document.

Hosts can read and place the active surface's selection through `Editor.getSelection()` and `Editor.setSelection()`. `SelectionOffset` uses the active surface's coordinate space: source character offsets in code mode and approximate ProseMirror positions in rich mode. `setSelection()` returns `false` when no surface is mounted, and selections are clamped to the document bounds.

### Accessibility and theming

`RichSurface` sets `role="textbox"`, `aria-multiline="true"` and a configurable `aria-label`. `CodeSurface` sets `aria-label`/`aria-multiline` on content and switches language, wrapping and light/dark themes through CodeMirror `Compartment`s driven by CSS variables.

## Testing

Tests live in `test/`, never in `src/`:

- `test/index.test.ts` — checks the root entry point exports only the public host API.
- `test/unit/*.test.ts` — node tests for events, extension resolution, converters, format IO, fixtures and bundle isolation.
- `test/dom/*.test.ts` — jsdom tests for `RichSurface`, `CodeSurface`, `Editor` mode switching/races/selection mapping and `CodeBlockNodeView` (best effort where jsdom lacks focus/selection wiring).
- `test/fixtures/*.md` — markdown roundtrip corpus (19 fixtures) covering nesting, tables, code fences, escapes, long lines, task lists and empty documents.
- `test/helpers/dom.ts` — shared jsdom environment helper for DOM tests.
- `test/helpers/conversion.ts` — starter schema and fixture loader.

`bun run check` from the repo root runs workspace lint, typecheck, test and build tasks via Turborepo. The `apps/playground` Bun HTML/bundler build plus `packages/e2e` Playwright specs exercise real browser behavior.

## Known limitations

- **Approximate cross-mode selection**: rich positions map to mdast block offsets, which include markdown/HTML syntax markers. Mapping is best effort and falls back to the start of the document when positions are unavailable.
- **Per-surface history**: each surface keeps its own undo stack; switching modes resets it. The `history` option exposes hooks for a future shared history.
- **Basic GFM tables**: rows/cells are modeled without header/body distinction, colspan or rowspan. Markdown export treats the first row as the header as GFM requires; HTML export renders `td` cells.
- **Unknown mdast nodes**: preserved as opaque placeholder nodes; their inner content is not editable. Markdown export keeps them; HTML export may not represent arbitrary unknown mdast nodes.
- **Sanitized HTML import**: scripts, styles, event handlers and non-allowlisted tags/protocols are stripped. Unsupported safe HTML may be normalized or lost.
- **HTML/markdown normalization**: markdown/HTML conversion goes through mdast, so some construct normalization can occur; switching formats or modes emits `change` only when normalized content differs.
- **Initial code mode is asynchronous**: CodeMirror is lazy-loaded; await `editor.ready` (or `setMode`) before expecting code-mode DOM.
- **jsdom coverage**: jsdom lacks real layout, focus and DOM-selection wiring. CodeMirror/node-view browser focus and selection edge cases are covered by Playwright in `packages/e2e`.

## Tooling

- Tests use Bun's built-in runner (`bun:test`); jsdom is used only for DOM test files.
- Tooling and editor dependencies come from root Bun catalogs (`catalog:`, `catalog:testing`, `catalog:editor`).
- `oxlint.config.ts` and `oxfmt.config.ts` spread the root configs so package rules stay in sync.
