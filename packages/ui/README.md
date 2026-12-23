# @ark/ui

UI for ARK. React 19 components built with [`@ui-sdk/react`](https://ui-sdk.dev), styled with Tailwind CSS v4 and [`cva`](https://cva.style) + [`cn`](https://www.npmjs.com/package/cn).

## Setup

Import the global stylesheet once in the app entry. It includes the ui-sdk cascade layer, `@ark/editor/style.css`, Tailwind CSS, the ui-sdk default look, and the ARK light/dark theme tokens.

```ts
import "@ark/ui/react/style/global.css";
```

Components are unstyled behaviors from ui-sdk wrapped with the ARK theme. They compose through namespaces:

```tsx
import { Select } from "@ark/ui/react/ui/select";

export function SamplePicker() {
  return (
    <Select.Root items={[{ value: "a", label: "Alpha" }]} defaultValue="a">
      <Select.Label>Sample document</Select.Label>
      <Select.Trigger>
        <Select.Value />
      </Select.Trigger>
      <Select.Content>
        <Select.Item value="a">
          Alpha
          <Select.ItemIndicator />
        </Select.Item>
      </Select.Content>
    </Select.Root>
  );
}
```

## Entry points

| Entry point                          | Source                               | Contents                                                                             |
| ------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------ |
| `@ark/ui/react/ui/button`            | `src/react/ui/button.tsx`            | Styled `Button` with `variant` and `size` variants                                   |
| `@ark/ui/react/ui/toggle`            | `src/react/ui/toggle.tsx`            | Styled `Toggle`                                                                      |
| `@ark/ui/react/ui/toolbar`           | `src/react/ui/toolbar.tsx`           | `Toolbar.Root`, `Toolbar.Button`, `Toolbar.Separator`                                |
| `@ark/ui/react/ui/segmented-control` | `src/react/ui/segmented-control.tsx` | `SegmentedControl.Root`, `.Item`, `.Indicator`                                       |
| `@ark/ui/react/ui/select`            | `src/react/ui/select.tsx`            | `Select.Root`, `.Label`, `.Trigger`, `.Value`, `.Content`, `.Item`, `.ItemIndicator` |
| `@ark/ui/react/ui/tabs`              | `src/react/ui/tabs.tsx`              | `Tabs.Root`, `.List`, `.Tab`, `.Panel`                                               |
| `@ark/ui/react/components/editor`    | `src/react/components/editor.tsx`    | React `Editor` component around `@ark/editor`                                        |
| `@ark/ui/react/hooks/use-editor`     | `src/react/hooks/use-editor.ts`      | `useEditor` lifecycle hook for `@ark/editor`                                         |
| `@ark/ui/react/hooks/use-theme`      | `src/react/hooks/use-theme.ts`       | `useTheme` hook syncing `.dark` and `data-theme`                                     |
| `@ark/ui/react/libs/cn`              | `src/react/libs/cn.ts`               | Tailwind conflict-merging `cn` and configured `cva`                                  |
| `@ark/ui/react/style/global.css`     | `src/react/style/global.css`         | Tailwind v4 + ARK theme tokens and ui-sdk layers                                     |

Only primitives used by ARK apps are included. Add a new wrapper in `src/react/ui/*` when an app needs another ui-sdk component.

## Editor component

```tsx
import { Editor } from "@ark/ui/react/components/editor";
import { useTheme } from "@ark/ui/react/hooks/use-theme";

export function EditorDemo() {
  const { theme } = useTheme();
  return (
    <Editor initial={{ format: "markdown", value: "# Hello" }} theme={theme} ariaLabel="Editor" />
  );
}
```

`Editor` mounts one editor per instance, is StrictMode-safe, and updates the editor theme when the `theme` prop changes. `@ark/editor/style.css` is included by `global.css`. Use `onEditor`, `onSnapshot`, `onError`, `onChange`, `onModeChange` and `onSourceFormatChange` to wire host state.

## Theme and variants

- `src/react/style/global.css` maps the ARK CSS variables (`--background`, `--foreground`, `--card`, ... ) into Tailwind tokens such as `bg-background`, `text-foreground`, `border-border`, `bg-card`.
- `useTheme` toggles `.dark` and `data-theme` on `<html>`. `data-theme` also drives `@ark/editor`'s theme.
- Define variants with `cva` from `@ark/ui/react/libs/cn`; `cn` resolves conflicting Tailwind classes.

## Scripts

| Script              | Description                                 |
| ------------------- | ------------------------------------------- |
| `bun run typecheck` | Typecheck the package with TypeScript       |
| `bun run lint`      | Lint with Oxlint and format with Oxfmt      |
| `bun run test`      | Run the Bun test suite                      |
| `bun run build`     | Emit JavaScript and declarations to `dist/` |

## Documentation

See [`docs/architecture.md`](./docs/architecture.md) for the package design and [`AGENTS.md`](./AGENTS.md) for agent context on ui-sdk and cva.
