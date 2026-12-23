"use client";

import type { ComponentProps } from "react";

import {
  Tabs as SdkTabs,
  TabsList as SdkTabsList,
  TabsPanel as SdkTabsPanel,
  TabsTab as SdkTabsTab,
} from "@ui-sdk/react/tabs";

import { cva } from "../libs/cn.ts";

const tabs = cva({
  base: "flex min-h-0 flex-1 flex-col overflow-hidden",
});

const tabsList = cva({
  base: "border-border bg-muted/40 flex border-b",
});

const tabsTab = cva({
  base: "text-muted-foreground hover:text-foreground focus-visible:outline-ring data-selected:border-primary data-selected:text-foreground h-auto flex-1 cursor-pointer border-b-2 border-transparent px-3 py-2 text-xs transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 data-disabled:cursor-not-allowed data-disabled:opacity-45 data-selected:font-semibold",
});

const tabsPanel = cva({
  base: "flex min-h-0 flex-1 flex-col",
});

type TabsRootProps = Omit<ComponentProps<typeof SdkTabs>, "className"> & {
  className?: string;
};

function Root({ className, ...props }: TabsRootProps) {
  return <SdkTabs {...props} className={tabs({ className })} />;
}

type TabsListProps = Omit<ComponentProps<typeof SdkTabsList>, "className"> & {
  className?: string;
};

function List({ className, ...props }: TabsListProps) {
  return <SdkTabsList {...props} className={tabsList({ className })} />;
}

type TabsTabProps = Omit<ComponentProps<typeof SdkTabsTab>, "className"> & {
  className?: string;
};

function Tab({ className, ...props }: TabsTabProps) {
  return <SdkTabsTab {...props} className={tabsTab({ className })} />;
}

type TabsPanelProps = Omit<ComponentProps<typeof SdkTabsPanel>, "className"> & {
  className?: string;
};

function Panel({ className, ...props }: TabsPanelProps) {
  return <SdkTabsPanel {...props} className={tabsPanel({ className })} />;
}

export const Tabs = { Root, List, Tab, Panel };

export default Tabs;
