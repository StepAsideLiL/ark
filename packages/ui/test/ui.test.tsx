import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import { Editor } from "../src/react/components/editor.tsx";
import { Button } from "../src/react/ui/button.tsx";
import { SegmentedControl } from "../src/react/ui/segmented-control.tsx";
import { Select } from "../src/react/ui/select.tsx";
import { Tabs } from "../src/react/ui/tabs.tsx";
import { Toggle } from "../src/react/ui/toggle.tsx";
import { Toolbar } from "../src/react/ui/toolbar.tsx";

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
});
