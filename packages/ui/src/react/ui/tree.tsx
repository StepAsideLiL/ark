"use client";

import type { ComponentProps } from "react";

import {
  Tree as SdkTree,
  TreeGroup as SdkTreeGroup,
  TreeItem as SdkTreeItem,
  TreeItemIndicator as SdkTreeItemIndicator,
  TreeItemLabel as SdkTreeItemLabel,
} from "@ui-sdk/react/tree";

import { cva } from "../libs/cn.ts";

const tree = cva({
  base: "flex min-w-0 flex-col gap-0.5",
});

const treeGroup = cva({
  base: "border-sidebar-border relative ml-3 flex flex-col gap-0.5 border-l pl-2",
});

const treeItem = cva({
  base: "min-w-0",
});

const treeItemLabel = cva({
  base: "group/tree-label text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring data-current:bg-sidebar-accent data-current:text-sidebar-accent-foreground flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 data-current:font-semibold data-disabled:cursor-not-allowed data-disabled:opacity-45",
});

const treeItemIndicator = cva({
  base: "text-sidebar-foreground/55 inline-flex size-4 shrink-0 -rotate-90 items-center justify-center transition-transform duration-150 data-expanded:rotate-0 motion-reduce:transition-none",
});

type TreeRootProps<Mode extends "single" | "multiple" | "none" = "single"> = Omit<
  ComponentProps<typeof SdkTree<Mode>>,
  "className"
> & {
  className?: string;
};

function Root<Mode extends "single" | "multiple" | "none" = "single">({
  className,
  ...props
}: TreeRootProps<Mode>) {
  return <SdkTree<Mode> {...props} className={tree({ className })} />;
}

type TreeItemProps = Omit<ComponentProps<typeof SdkTreeItem>, "className"> & {
  className?: string;
};

function Item({ className, ...props }: TreeItemProps) {
  return <SdkTreeItem {...props} className={treeItem({ className })} />;
}

type TreeGroupProps = Omit<ComponentProps<typeof SdkTreeGroup>, "className"> & {
  className?: string;
};

function Group({ className, ...props }: TreeGroupProps) {
  return <SdkTreeGroup {...props} className={treeGroup({ className })} />;
}

type TreeItemLabelProps = Omit<ComponentProps<typeof SdkTreeItemLabel>, "className"> & {
  className?: string;
};

function ItemLabel({ className, ...props }: TreeItemLabelProps) {
  return <SdkTreeItemLabel {...props} className={treeItemLabel({ className })} />;
}

type TreeItemIndicatorProps = Omit<ComponentProps<typeof SdkTreeItemIndicator>, "className"> & {
  className?: string;
};

function ItemIndicator({ className, ...props }: TreeItemIndicatorProps) {
  return <SdkTreeItemIndicator {...props} className={treeItemIndicator({ className })} />;
}

export type { TreeItemData } from "@ui-sdk/react/tree";

export const Tree = {
  Root,
  Item,
  Group,
  ItemLabel,
  ItemIndicator,
};

export default Tree;
