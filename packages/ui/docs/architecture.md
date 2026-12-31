# @ark/ui architecture

UI for ARK: a React 19 UI package that combines `@ui-sdk/react` behaviors, Tailwind CSS v4 tokens and `cva` + `cn` class composition.

## Purpose

`@ark/ui` owns reusable React UI for ARK apps. `apps/playground` composes its screen from this package. `@ark/editor` remains framework-agnostic; its React wrapper lives here.

## Public subpaths

`package.json` exports typed source directly so Bun and TypeScript consume it without a build step. Build output goes to `dist/` for publishing or verification only.

| Subpath                      | Source                       | Responsibility                                                 |
| ---------------------------- | ---------------------------- | -------------------------------------------------------------- |
| `@ark/ui/react/ui/*`         | `src/react/ui/*.tsx`         | Styled composable wrappers around `@ui-sdk/react/*` primitives |
| `@ark/ui/react/components/*` | `src/react/components/*.tsx` | Custom components such as the `@ark/editor` React `Editor`     |
| `@ark/ui/react/hooks/*`      | `src/react/hooks/*.ts`       | React hooks (`useEditor`, `useTheme`)                          |
| `@ark/ui/react/libs/*`       | `src/react/libs/*.ts`        | Shared libraries (`cn` and configured `cva`)                   |
| `@ark/ui/react/style/*`      | `src/react/style/*`          | Styles, including the Tailwind entry `global.css`              |

There is no root barrel entry. Only components and parts actually used by apps are exported; `src/react/ui/*` currently includes Button, Toggle, Toolbar, SegmentedControl, Select, Tabs, Sidebar, Tree, Tooltip, Resizable, Input, Textarea, Checkbox and Dialog.

## Composition model

Every `src/react/ui/*` module wraps a ui-sdk primitive from its own entry (for example `@ui-sdk/react/select`). Multi-part wrappers export a namespace so callers compose parts like ui-sdk's own markup; single-part wrappers (`Button`, `Toggle`) export the styled component directly. Every module has both a named and a default export.

```tsx
<Select.Root>
  <Select.Label />
  <Select.Trigger>
    <Select.Value />
  </Select.Trigger>
  <Select.Content>
    <Select.Item />
  </Select.Content>
</Select.Root>
```

In namespace modules, part wrappers stay module-private and are attached to the exported namespace. Each part keeps ui-sdk's behavior, managed ARIA attributes and `data-slot`; the wrapper merges Tailwind classes through `cva`/`cn` while preserving state attributes such as `data-pressed`, `data-checked`, `data-selected`, `data-highlighted` and `data-ending-style`.

## Custom components and hooks

- `src/react/ui/sidebar.tsx` composes `@ui-sdk/react/dialog` into a shadcn-style left sheet: `Sidebar.Provider`, `Trigger`, `Backdrop`, `Content`, `Header`, `Body`, `Footer`, `Group`, `GroupLabel`, `Title`, `Description` and `Close`. It uses the sidebar tokens and keeps focus trapping, Escape, outside-press dismissal and focus return from ui-sdk.
- `src/react/ui/tree.tsx` wraps `@ui-sdk/react/tree` as `Tree.Root`, `Item`, `Group`, `ItemLabel` and `ItemIndicator` with sidebar-friendly defaults, and re-exports `TreeItemData` for navigation catalogs. Its indicator is a down chevron when expanded and rotates 90° counter-clockwise to a right chevron when collapsed.
- `src/react/ui/tooltip.tsx` wraps `@ui-sdk/react/tooltip` as `Tooltip.Root`, `Trigger`, `Content` and `Shortcut` for short hints with platform-formatted keycaps.
- `src/react/ui/resizable.tsx` wraps `@ui-sdk/react/resizable` as `Resizable.Root`, `Panel` and `Handle` with Tailwind orientation/handle styling; `input.tsx` and `textarea.tsx` wrap their ui-sdk controls; `checkbox.tsx` exposes `Checkbox.Root` and `Checkbox.Indicator`; `dialog.tsx` exposes `Dialog.Root`, `Trigger`, `Backdrop`, `Content`, `Header`, `Footer`, `Title`, `Description` and `Close` as a centered modal composition over ui-sdk Dialog.
- `src/react/components/editor.tsx` renders the host element for `@ark/editor` and delegates lifecycle management to `useEditor`. The `Editor` component is StrictMode-safe and syncs the editor theme when its `theme` prop changes. `@ark/editor/style.css` is imported by `global.css`.
- `src/react/hooks/use-editor.ts` creates one editor instance per mount, subscribes to editor events, forwards callbacks through a ref so changing callbacks do not recreate the editor, and destroys it in cleanup.
- `src/react/hooks/use-theme.ts` owns the `light`/`dark` state and toggles both `.dark` and `data-theme` on `<html>`. `.dark` drives the Tailwind theme tokens; `data-theme` drives `@ark/editor`.

## Styling and theme

`src/react/style/global.css` is the Tailwind CSS v4 entry. Its import order follows ui-sdk's Tailwind guide and includes the editor's plain CSS:

```css
@import "@ui-sdk/core/layer.css";
@import "@ark/editor/style.css";
@import "tailwindcss";
@import "@ui-sdk/core/web.css" layer(components);
```

- `layer.css` declares the `ui-sdk` cascade layer first so app styles win and server-rendered parts stay hidden until hydration.
- Tailwind v4 scans `packages/ui/src` through `@source "../../"` and the consuming app through its normal source detection.
- `@theme inline` maps the ARK CSS custom properties (`--background`, `--foreground`, `--card`, `--muted`, `--primary`, `--destructive`, `--border`, `--ring`, chart and sidebar tokens, and the `--radius` scale) into Tailwind utilities.
- `:root` holds the light tokens and `.dark` holds the dark tokens from the ARK theme. Unlayered `:root` rules also map ui-sdk's `--ui-*` tokens to the ARK tokens so the optional `web.css` default look follows the same palette.
- `@custom-variant dark (&:where(.dark, .dark *));` makes Tailwind's `dark:` variant follow the `.dark` class.

## Variants with cva and cn

`src/react/libs/cn.ts` configures `cva` through `cva/config` with `cn` from the `cn` package as the concatenator:

```ts
export const { cva, cx: cn } = defineConfig({ cx: merge });
```

`cn` merges `clsx`-style conditional classes and removes conflicting Tailwind utilities. `cva` class definitions live at module scope, use static complete Tailwind class strings, and expose `className` merging through the configured concatenator. `packages/ui/cva.config.ts` re-exports the same configured functions for cva tooling. The `cva-best-practices` skill in `.agents/skills/` documents the conventions.

## Agent context

- `packages/ui/AGENTS.md` points agents at the installed ui-sdk docs (`node_modules/@ui-sdk/react/docs/llms.txt`, and `core.md` + `rendering.md` when building a component) and at the `ui-sdk` and `cva-best-practices` skills installed in `.agents/skills/`.
- ui-sdk controls are named through visible labels, label parts or `aria-label`; state flows through change callbacks so a ui-sdk agent bridge can inspect and change them when one is connected.
- `Select`, `Tabs`, `SegmentedControl`, `Toggle`, `Button`, `Sidebar`, `Tree` and `Tooltip` use ui-sdk's ARIA, focus and keyboard behavior; avoid hand-rolled `role` attributes for those patterns.

## Testing

- `test/cn.test.ts` checks Tailwind conflict merging and configured `cva` output.
- `test/ui.test.tsx` renders the exported primitives to static markup with `react-dom/server` to check the composable namespaces, roles, labels, state attributes and merged classes, including the Sidebar and Dialog modal parts, Resizable panes, Input/Textarea/Checkbox controls, Tree navigation/current-page states and Tooltip shortcut hints.
- `test/dom/editor.test.tsx` runs in jsdom with Bun's test runner: it mounts the `Editor` component under React 19, checks that one `.ark-editor` and `.ProseMirror` mount and that theme changes sync, and verifies `useTheme` toggles `.dark` and `data-theme`.
- The playground's shell, Pages sidebar, terminal, UI pages, mode switching, code block editing and theme roundtrip are covered by Playwright specs in `packages/e2e/test`.

## Design decisions

- React 19+ (peer dependency) and `react-dom` are provided by consuming apps so there is a single React copy; `react`/`react-dom` are dev dependencies here for typechecking and tests.
- `@ui-sdk/core` and `@ui-sdk/react` are installed together so both share the same core copy.
- There is no root barrel; unused primitives are not shipped as exports until an app needs them.
- `@ark/editor/style.css` is included by `@ark/ui/react/style/global.css` so consumers get editor styling together with the theme and Tailwind layers.
- Workspace apps import TypeScript/CSS source through package subpaths; `bun run build` emits `dist/` from `src/` only and leaves workspace resolution untouched.
