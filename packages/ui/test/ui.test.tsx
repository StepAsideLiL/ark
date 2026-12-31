import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import { Editor } from "../src/react/components/editor.tsx";
import { Button } from "../src/react/ui/button.tsx";
import { Checkbox } from "../src/react/ui/checkbox.tsx";
import { Dialog } from "../src/react/ui/dialog.tsx";
import { Input } from "../src/react/ui/input.tsx";
import { Resizable } from "../src/react/ui/resizable.tsx";
import { SegmentedControl } from "../src/react/ui/segmented-control.tsx";
import { Select } from "../src/react/ui/select.tsx";
import { Sidebar } from "../src/react/ui/sidebar.tsx";
import { Tabs } from "../src/react/ui/tabs.tsx";
import { Textarea } from "../src/react/ui/textarea.tsx";
import { Toggle } from "../src/react/ui/toggle.tsx";
import { Toolbar } from "../src/react/ui/toolbar.tsx";
import { Tooltip } from "../src/react/ui/tooltip.tsx";
import { Tree } from "../src/react/ui/tree.tsx";

describe("ui components", () => {
  test("Button merges variant, size and caller classes", () => {
    const html = renderToStaticMarkup(
      <Button variant="outline" size="sm" className="px-4">
        Switch theme
      </Button>,
    );
    expect(html).toContain('data-slot="button"');
    expect(html).toContain('class="');
    expect(html).toContain("px-4");
    expect(html).not.toContain("px-2.5");
    expect(html).toContain("bg-card");
    expect(html).toContain("Switch theme");
  });

  test("Toggle reports pressed state", () => {
    const html = renderToStaticMarkup(
      <Toggle pressed aria-label="Bold">
        Bold
      </Toggle>,
    );
    expect(html).toContain('data-slot="toggle"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("data-pressed");
  });

  test("Toolbar exposes its composable parts", () => {
    const html = renderToStaticMarkup(
      <Toolbar.Root aria-label="Formatting toolbar">
        <Toolbar.Button>Undo</Toolbar.Button>
        <Toolbar.Separator />
      </Toolbar.Root>,
    );
    expect(html).toContain('role="toolbar"');
    expect(html).toContain('aria-label="Formatting toolbar"');
    expect(html).toContain('data-slot="toolbar-button"');
    expect(html).toContain('data-slot="toolbar-separator"');
  });

  test("SegmentedControl renders a named radiogroup with a checked item", () => {
    const html = renderToStaticMarkup(
      <SegmentedControl.Root aria-label="Editing mode" defaultValue="rich">
        <SegmentedControl.Indicator />
        <SegmentedControl.Item value="rich">Rich</SegmentedControl.Item>
        <SegmentedControl.Item value="code">Code</SegmentedControl.Item>
      </SegmentedControl.Root>,
    );
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Editing mode"');
    expect(html).toContain('role="radio"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('data-slot="segmented-control-indicator"');
  });

  test("Select renders a named trigger and selected value", () => {
    const html = renderToStaticMarkup(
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
      </Select.Root>,
    );
    expect(html).toContain('role="combobox"');
    expect(html).toContain("Sample document");
    expect(html).toContain("Alpha");
    expect(html).toContain('data-slot="select-trigger"');
  });

  test("Tabs connects its list, tabs and panel", () => {
    const html = renderToStaticMarkup(
      <Tabs.Root defaultValue="markdown">
        <Tabs.List aria-label="Output format">
          <Tabs.Tab value="markdown">Markdown</Tabs.Tab>
          <Tabs.Tab value="html">HTML</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="markdown" aria-label="Output as markdown">
          <pre>markdown</pre>
        </Tabs.Panel>
        <Tabs.Panel value="html" aria-label="Output as html">
          <pre>html</pre>
        </Tabs.Panel>
      </Tabs.Root>,
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Output format"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-label="Output as markdown"');
    expect(html).toContain('data-slot="tabs-tab"');
  });

  test("Editor renders its host before mounting in the browser", () => {
    const html = renderToStaticMarkup(
      <Editor initial={{ format: "markdown", value: "# Hello" }} testId="custom-editor" />,
    );
    expect(html).toContain('data-testid="custom-editor"');
    expect(html).toContain("editor-host");
  });

  test("Tree renders a named navigation tree with the current page", () => {
    const html = renderToStaticMarkup(
      <Tree.Root
        aria-label="Packages"
        items={[
          {
            value: "package:@ark/editor",
            label: "@ark/editor",
            children: [{ value: "terminal", label: "terminal", href: "/terminal" }],
          },
        ]}
        mode="none"
        current="terminal"
      >
        <Tree.Item value="package:@ark/editor">
          <Tree.ItemLabel>
            <Tree.ItemIndicator>›</Tree.ItemIndicator>
            @ark/editor
          </Tree.ItemLabel>
          <Tree.Group>
            <Tree.Item value="terminal">
              <Tree.ItemLabel render={<a href="/terminal" />}>terminal</Tree.ItemLabel>
            </Tree.Item>
          </Tree.Group>
        </Tree.Item>
      </Tree.Root>,
    );
    expect(html).toContain('role="tree"');
    expect(html).toContain('aria-label="Packages"');
    expect(html).toContain('role="treeitem"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("data-current");
    expect(html).toContain('href="/terminal"');
    expect(html).toContain('data-slot="tree-label"');
  });

  test("Tooltip renders a shortcut hint for its trigger", () => {
    const html = renderToStaticMarkup(
      <Tooltip.Root shortcut="p" defaultOpen>
        <Tooltip.Trigger>Pages</Tooltip.Trigger>
        <Tooltip.Content>
          Toggle pages
          <Tooltip.Shortcut />
        </Tooltip.Content>
      </Tooltip.Root>,
    );
    expect(html).toContain('role="tooltip"');
    expect(html).toContain("Toggle pages");
    expect(html).toContain("Pages");
    expect(html).toContain("aria-keyshortcuts");
    expect(html).toContain("data-slot");
  });

  test("Sidebar composes trigger, modal content, header, body, footer and close", () => {
    const html = renderToStaticMarkup(
      <Sidebar.Provider defaultOpen>
        <Sidebar.Trigger>Pages</Sidebar.Trigger>
        <Sidebar.Backdrop />
        <Sidebar.Content>
          <Sidebar.Header>
            <div>
              <Sidebar.Title>Pages</Sidebar.Title>
              <Sidebar.Description>ARK monorepo playground</Sidebar.Description>
            </div>
            <Sidebar.Close aria-label="Close sidebar">×</Sidebar.Close>
          </Sidebar.Header>
          <Sidebar.Body>
            <Sidebar.Group>
              <Sidebar.GroupLabel>Packages</Sidebar.GroupLabel>
            </Sidebar.Group>
          </Sidebar.Body>
          <Sidebar.Footer>2 packages</Sidebar.Footer>
        </Sidebar.Content>
      </Sidebar.Provider>,
    );
    expect(html).toContain('data-slot="dialog-trigger"');
    expect(html).toContain("Pages");
    expect(html).toContain('data-slot="dialog-backdrop"');
    expect(html).toContain('data-slot="dialog-content"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-label="Close sidebar"');
    expect(html).toContain("ARK monorepo playground");
    expect(html).toContain("Packages");
    expect(html).toContain("2 packages");
  });

  test("Input and Textarea forward native props with styled classes", () => {
    const inputHtml = renderToStaticMarkup(
      <Input
        aria-label="Workspace name"
        placeholder="my-workspace"
        defaultValue="notes"
        type="text"
      />,
    );
    expect(inputHtml).toContain('data-slot="input"');
    expect(inputHtml).toContain('aria-label="Workspace name"');
    expect(inputHtml).toContain('placeholder="my-workspace"');
    expect(inputHtml).toContain("rounded-md");

    const textareaHtml = renderToStaticMarkup(
      <Textarea aria-label="Markdown body" defaultValue="Hello" />,
    );
    expect(textareaHtml).toContain('data-slot="textarea"');
    expect(textareaHtml).toContain('aria-label="Markdown body"');
    expect(textareaHtml).toContain("min-h-20");
  });

  test("Checkbox wraps the sdk root and indicator", () => {
    const html = renderToStaticMarkup(
      <Checkbox.Root checked aria-label="Read">
        <Checkbox.Indicator>✓</Checkbox.Indicator>
      </Checkbox.Root>,
    );
    expect(html).toContain('data-slot="checkbox"');
    expect(html).toContain('aria-label="Read"');
    expect(html).toContain('data-slot="checkbox-indicator"');
  });

  test("Resizable exposes root, panel and handle parts", () => {
    const html = renderToStaticMarkup(
      <Resizable.Root orientation="horizontal">
        <Resizable.Panel defaultSize={30}>Sidebar</Resizable.Panel>
        <Resizable.Handle aria-label="Resize sidebar" />
        <Resizable.Panel defaultSize={70}>Editor</Resizable.Panel>
      </Resizable.Root>,
    );
    expect(html).toContain('data-slot="resizable"');
    expect(html).toContain('data-slot="resizable-panel"');
    expect(html).toContain('data-slot="resizable-handle"');
    expect(html).toContain('aria-label="Resize sidebar"');
    expect(html).toContain("Editor");
  });

  test("Dialog composes modal content and header/footer parts", () => {
    const html = renderToStaticMarkup(
      <Dialog.Root defaultOpen>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Backdrop />
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>Create Workspace</Dialog.Title>
            <Dialog.Description>Choose a directory.</Dialog.Description>
          </Dialog.Header>
          <Dialog.Footer>
            <Dialog.Close>Cancel</Dialog.Close>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Root>,
    );
    expect(html).toContain('data-slot="dialog-content"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain("Create Workspace");
    expect(html).toContain("Choose a directory.");
    expect(html).toContain("Cancel");
  });
});
