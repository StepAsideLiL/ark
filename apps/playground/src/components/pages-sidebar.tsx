import type { PageTreeNode } from "../page-tree";
import type { PlaygroundPage } from "../routes";
import type { Theme } from "@ark/ui/react/hooks/use-theme";

import { Button } from "@ark/ui/react/ui/button";
import { Sidebar } from "@ark/ui/react/ui/sidebar";
import { Tooltip } from "@ark/ui/react/ui/tooltip";
import { Tree } from "@ark/ui/react/ui/tree";
import { useCallback, useEffect, useState } from "react";

import {
  pageForTreeNode,
  pageTreeItems,
  pageTreePackageValues,
  pageTreePackages,
} from "../page-tree";
import { playgroundRoutes } from "../routes";

export interface PagesSidebarProps {
  current: PlaygroundPage | null;
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (page: PlaygroundPage) => void;
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-3.5">
      <path
        d="m3 6 5 5 5-5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ThemeIcon({ theme }: { theme: Theme }) {
  if (theme === "light") {
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-4 shrink-0">
        <path
          d="M13.2 9.8A5.6 5.6 0 0 1 6.2 2.8a5.6 5.6 0 1 0 7 7Z"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-4 shrink-0">
      <circle cx="8" cy="8" r="2.75" stroke="currentColor" strokeWidth="1.25" />
      <path
        d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.58 3.58l1.06 1.06M11.36 11.36l1.06 1.06M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(
      "input, textarea, select, [contenteditable='true'], [contenteditable='plaintext-only'], [role='textbox'], [role='combobox'], [role='listbox'], [role='menu']",
    ) !== null
  );
}

function PackageIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-4 shrink-0">
      <path
        d="M2.5 4.5 8 1.75l5.5 2.75v7L8 14.25l-5.5-2.75v-7Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M2.75 4.75 8 7.5l5.25-2.75M8 7.5v6.5"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PageIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-4 shrink-0">
      <path
        d="M4 2.25h5l3 3v8.5H4V2.25Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path d="M9 2.5v3h3" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-4">
      <path
        d="m3.5 3.5 9 9m0-9-9 9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TreeItems({ items, depth = 0 }: { items: readonly PageTreeNode[]; depth?: number }) {
  return (
    <>
      {items.map((item) => {
        const isPackage = item.children !== undefined;
        const connectorClass =
          depth > 0
            ? "relative before:bg-sidebar-border before:absolute before:top-1/2 before:-left-2 before:h-px before:w-2 before:-translate-y-1/2"
            : undefined;
        const labelClass = [
          "font-mono text-[13px]",
          isPackage ? "font-semibold tracking-tight" : undefined,
          connectorClass,
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <Tree.Item key={item.value} value={item.value}>
            <Tree.ItemLabel
              render={item.href ? <a href={item.href} /> : undefined}
              className={labelClass}
            >
              {isPackage ? (
                <>
                  <Tree.ItemIndicator>
                    <ChevronDownIcon />
                  </Tree.ItemIndicator>
                  <PackageIcon />
                </>
              ) : (
                <PageIcon />
              )}
              <span className="truncate">{item.label}</span>
            </Tree.ItemLabel>
            {item.children ? (
              <Tree.Group>
                <TreeItems items={item.children} depth={depth + 1} />
              </Tree.Group>
            ) : null}
          </Tree.Item>
        );
      })}
    </>
  );
}

export function PagesSidebar({ current, theme, onToggleTheme, onNavigate }: PagesSidebarProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [current]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.key.toLowerCase() !== "p" ||
        isEditableTarget(event.target)
      ) {
        return;
      }
      event.preventDefault();
      setOpen((currentOpen) => !currentOpen);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const selectPage = useCallback(
    (page: PlaygroundPage) => {
      setOpen(false);
      onNavigate(page);
    },
    [onNavigate],
  );

  return (
    <Sidebar.Provider open={open} onOpenChange={setOpen}>
      <Tooltip.Root shortcut="p">
        <Tooltip.Trigger render={<Sidebar.Trigger className="fixed bottom-5 left-5 z-40" />}>
          Pages
        </Tooltip.Trigger>
        <Tooltip.Content side="top" align="start">
          Toggle pages
          <Tooltip.Shortcut />
        </Tooltip.Content>
      </Tooltip.Root>
      <Sidebar.Backdrop />
      <Sidebar.Content>
        <Sidebar.Header>
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-sidebar-primary text-sidebar-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold shadow-sm">
              &gt;_
            </span>
            <div className="min-w-0">
              <Sidebar.Title>Pages</Sidebar.Title>
              <Sidebar.Description>ARK monorepo playground</Sidebar.Description>
            </div>
          </div>
          <Sidebar.Close aria-label="Close sidebar">
            <CloseIcon />
          </Sidebar.Close>
        </Sidebar.Header>

        <Sidebar.Body>
          <Sidebar.Group>
            <Sidebar.GroupLabel>Packages</Sidebar.GroupLabel>
            <Tree.Root
              aria-label="Package pages"
              items={pageTreeItems}
              mode="none"
              current={current}
              defaultExpanded={[...pageTreePackageValues]}
              onAction={(value, details) => {
                const page = pageForTreeNode(value);
                if (!page) {
                  return;
                }
                details.event?.preventDefault();
                selectPage(page);
              }}
            >
              <TreeItems items={pageTreeItems} />
            </Tree.Root>
          </Sidebar.Group>
        </Sidebar.Body>

        <Sidebar.Footer className="flex-col items-stretch gap-2.5">
          <Button
            variant="ghost"
            size="sm"
            className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground w-full justify-start gap-2"
            onClick={onToggleTheme}
          >
            <ThemeIcon theme={theme} />
            {theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          </Button>
          <div className="text-sidebar-foreground/65 flex items-center justify-between gap-2 text-[11px]">
            <span>
              {pageTreePackages.length} packages · {playgroundRoutes.length} pages
            </span>
            <span className="text-sidebar-foreground/55 font-mono">P</span>
          </div>
        </Sidebar.Footer>
      </Sidebar.Content>
    </Sidebar.Provider>
  );
}

export default PagesSidebar;
