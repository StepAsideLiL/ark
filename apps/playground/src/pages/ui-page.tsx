import type { UiPageId } from "../routes";
import type { ReactNode } from "react";

import { Button } from "@ark/ui/react/ui/button";
import { SegmentedControl } from "@ark/ui/react/ui/segmented-control";
import { Select } from "@ark/ui/react/ui/select";
import { Tabs } from "@ark/ui/react/ui/tabs";
import { Toggle } from "@ark/ui/react/ui/toggle";
import { Toolbar } from "@ark/ui/react/ui/toolbar";
import { useState } from "react";

import { PageShell } from "../components/page-shell";
import { routeForPage } from "../routes";

export interface UiPageProps {
  page: UiPageId;
}

const descriptions: Record<UiPageId, string> = {
  button: "Actions, variants and sizes from @ark/ui, backed by @ui-sdk/react/button.",
  "segmented-control":
    "A compact single-choice control with an animated indicator, backed by @ui-sdk/react/segmented-control.",
  select: "A popup list with keyboard navigation, backed by @ui-sdk/react/select.",
  tabs: "Switch between panels with roving focus, backed by @ui-sdk/react/tabs.",
  toggle: "Pressable formatting controls with on and off states, backed by @ui-sdk/react/toggle.",
  toolbar: "Grouped actions and separators with one tab stop, backed by @ui-sdk/react/toolbar.",
};

const distros = [
  { value: "ubuntu", label: "Ubuntu 24.04 LTS" },
  { value: "debian", label: "Debian 13" },
  { value: "fedora", label: "Fedora 43" },
  { value: "arch", label: "Arch Linux" },
];

function UiPageShell({ page, children }: { page: UiPageId; children: ReactNode }) {
  const route = routeForPage(`ui/${page}`);

  return (
    <PageShell
      breadcrumb={`${route.package} / ${route.label}`}
      title={route.title}
      description={descriptions[page]}
    >
      <section
        aria-label={`${route.title} example`}
        className="border-border bg-card text-card-foreground w-full rounded-xl border p-4 shadow-sm md:p-6"
      >
        {children}
      </section>
    </PageShell>
  );
}

function ButtonDemo() {
  const [clicks, setClicks] = useState(0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => setClicks((count) => count + 1)}>Primary</Button>
        <Button variant="outline" onClick={() => setClicks((count) => count + 1)}>
          Outline
        </Button>
        <Button variant="ghost" onClick={() => setClicks((count) => count + 1)}>
          Ghost
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setClicks((count) => count + 1)}>
          Small
        </Button>
        <Button variant="outline" size="sm" onClick={() => setClicks((count) => count + 1)}>
          Small outline
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Add item"
          onClick={() => setClicks((count) => count + 1)}
        >
          +
        </Button>
      </div>
      <p className="text-muted-foreground m-0 text-sm">
        Pressed <strong className="text-foreground font-semibold">{clicks}</strong>{" "}
        {clicks === 1 ? "time" : "times"}.
      </p>
    </div>
  );
}

function SegmentedControlDemo() {
  const [mode, setMode] = useState("rich");

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl.Root
        aria-label="Editing mode"
        value={mode}
        onValueChange={(next) => {
          if (next === "rich" || next === "code") {
            setMode(next);
          }
        }}
      >
        <SegmentedControl.Indicator />
        <SegmentedControl.Item value="rich">Rich</SegmentedControl.Item>
        <SegmentedControl.Item value="code">Code</SegmentedControl.Item>
      </SegmentedControl.Root>
      <p className="text-muted-foreground m-0 text-sm">
        Selected mode: <strong className="text-foreground font-semibold">{mode}</strong>
      </p>
    </div>
  );
}

function SelectDemo() {
  const [distro, setDistro] = useState("ubuntu");

  return (
    <div className="flex flex-col gap-4">
      <Select.Root
        items={distros}
        value={distro}
        onValueChange={(next) => {
          if (next) {
            setDistro(next);
          }
        }}
      >
        <Select.Label>Distribution</Select.Label>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Content>
          {distros.map((item) => (
            <Select.Item key={item.value} value={item.value}>
              {item.label}
              <Select.ItemIndicator />
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
      <p className="text-muted-foreground m-0 text-sm">
        Selected distribution:{" "}
        <strong className="text-foreground font-semibold">
          {distros.find((item) => item.value === distro)?.label ?? distro}
        </strong>
      </p>
    </div>
  );
}

function TabsDemo() {
  const [tab, setTab] = useState("preview");

  return (
    <Tabs.Root
      value={tab}
      onValueChange={(next) => {
        if (next) {
          setTab(next);
        }
      }}
      className="border-border rounded-lg border"
    >
      <Tabs.List aria-label="Document view">
        <Tabs.Tab value="preview">Preview</Tabs.Tab>
        <Tabs.Tab value="markdown">Markdown</Tabs.Tab>
        <Tabs.Tab value="html">HTML</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="preview" aria-label="Preview" className="p-4">
        <h2 className="m-0 text-base font-semibold">One document, three views</h2>
        <p className="text-muted-foreground m-0 mt-2 text-sm leading-6">
          Tabs keep every panel connected to the same mdast document.
        </p>
      </Tabs.Panel>
      <Tabs.Panel value="markdown" aria-label="Markdown" className="p-4">
        <pre className="m-0 font-mono text-xs whitespace-pre-wrap">
          {"# One document, three views\n\nTabs keep every panel connected."}
        </pre>
      </Tabs.Panel>
      <Tabs.Panel value="html" aria-label="HTML" className="p-4">
        <pre className="m-0 font-mono text-xs whitespace-pre-wrap">
          {"<h1>One document, three views</h1>\n<p>Tabs keep every panel connected.</p>"}
        </pre>
      </Tabs.Panel>
      <p className="text-muted-foreground border-border m-0 border-t px-4 py-2 text-xs">
        Active panel: {tab}
      </p>
    </Tabs.Root>
  );
}

function ToggleDemo() {
  const [marks, setMarks] = useState({ bold: true, italic: false, code: false });
  const toggleMark = (mark: keyof typeof marks) => {
    setMarks((current) => ({ ...current, [mark]: !current[mark] }));
  };
  const active = Object.entries(marks)
    .filter(([, pressed]) => pressed)
    .map(([mark]) => mark);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Toggle pressed={marks.bold} onPressedChange={() => toggleMark("bold")}>
          Bold
        </Toggle>
        <Toggle pressed={marks.italic} onPressedChange={() => toggleMark("italic")}>
          Italic
        </Toggle>
        <Toggle pressed={marks.code} onPressedChange={() => toggleMark("code")}>
          Inline code
        </Toggle>
      </div>
      <p className="text-muted-foreground m-0 text-sm">
        Active marks:{" "}
        <strong className="text-foreground font-semibold">
          {active.length > 0 ? active.join(", ") : "none"}
        </strong>
      </p>
    </div>
  );
}

function ToolbarDemo() {
  const [lastAction, setLastAction] = useState("None");

  return (
    <div className="flex flex-col gap-4">
      <div className="border-border bg-muted/40 inline-flex self-start rounded-lg border p-1">
        <Toolbar.Root aria-label="Example toolbar">
          <Toolbar.Button onClick={() => setLastAction("Undo")}>Undo</Toolbar.Button>
          <Toolbar.Button onClick={() => setLastAction("Redo")}>Redo</Toolbar.Button>
          <Toolbar.Separator />
          <Toolbar.Button onClick={() => setLastAction("Cut")}>Cut</Toolbar.Button>
          <Toolbar.Button onClick={() => setLastAction("Copy")}>Copy</Toolbar.Button>
          <Toolbar.Button onClick={() => setLastAction("Paste")}>Paste</Toolbar.Button>
          <Toolbar.Separator />
          <Toolbar.Button disabled onClick={() => setLastAction("Clear formatting")}>
            Clear formatting
          </Toolbar.Button>
        </Toolbar.Root>
      </div>
      <p className="text-muted-foreground m-0 text-sm">
        Last action: <strong className="text-foreground font-semibold">{lastAction}</strong>
      </p>
    </div>
  );
}

export function UiPage({ page }: UiPageProps) {
  if (page === "button") {
    return (
      <UiPageShell page={page}>
        <ButtonDemo />
      </UiPageShell>
    );
  }
  if (page === "segmented-control") {
    return (
      <UiPageShell page={page}>
        <SegmentedControlDemo />
      </UiPageShell>
    );
  }
  if (page === "select") {
    return (
      <UiPageShell page={page}>
        <SelectDemo />
      </UiPageShell>
    );
  }
  if (page === "tabs") {
    return (
      <UiPageShell page={page}>
        <TabsDemo />
      </UiPageShell>
    );
  }
  if (page === "toggle") {
    return (
      <UiPageShell page={page}>
        <ToggleDemo />
      </UiPageShell>
    );
  }
  return (
    <UiPageShell page={page}>
      <ToolbarDemo />
    </UiPageShell>
  );
}

export default UiPage;
