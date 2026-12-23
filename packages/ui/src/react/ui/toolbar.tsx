"use client";

import type { ComponentProps } from "react";

import {
  Toolbar as SdkToolbar,
  ToolbarButton as SdkToolbarButton,
  ToolbarSeparator as SdkToolbarSeparator,
} from "@ui-sdk/react/toolbar";

import { cva } from "../libs/cn.ts";

const toolbar = cva({
  base: "flex flex-wrap items-center gap-1",
});

const toolbarButton = cva({
  base: "text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 data-disabled:cursor-not-allowed data-disabled:opacity-45",
});

const toolbarSeparator = cva({
  base: "bg-border mx-1 h-5 w-px self-center",
});

interface ToolbarRootProps extends Omit<ComponentProps<typeof SdkToolbar>, "className"> {
  className?: string;
}

function Root({ className, ...props }: ToolbarRootProps) {
  return <SdkToolbar {...props} className={toolbar({ className })} />;
}

interface ToolbarButtonProps extends Omit<ComponentProps<typeof SdkToolbarButton>, "className"> {
  className?: string;
}

function Button({ className, ...props }: ToolbarButtonProps) {
  return <SdkToolbarButton {...props} className={toolbarButton({ className })} />;
}

interface ToolbarSeparatorProps extends Omit<
  ComponentProps<typeof SdkToolbarSeparator>,
  "className"
> {
  className?: string;
}

function Separator({ className, ...props }: ToolbarSeparatorProps) {
  return <SdkToolbarSeparator {...props} className={toolbarSeparator({ className })} />;
}

export const Toolbar = { Root, Button, Separator };

export default Toolbar;
