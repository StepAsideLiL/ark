"use client";

import type { ComponentProps } from "react";

import {
  Resizable as SdkResizable,
  ResizableHandle as SdkResizableHandle,
  ResizablePanel as SdkResizablePanel,
} from "@ui-sdk/react/resizable";

import { cva } from "../libs/cn.ts";

const resizable = cva({
  base: "flex h-full min-h-0 w-full min-w-0 data-[orientation=vertical]:flex-col",
});

const panel = cva({
  base: "min-h-0 min-w-0 overflow-hidden data-collapsed:hidden",
});

const handle = cva({
  base: "bg-border hover:bg-primary focus-visible:outline-ring relative shrink-0 cursor-col-resize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 data-[orientation=horizontal]:h-full data-[orientation=horizontal]:w-1 data-[orientation=vertical]:h-1 data-[orientation=vertical]:w-full data-[orientation=vertical]:cursor-row-resize",
});

type RootProps = Omit<ComponentProps<typeof SdkResizable>, "className"> & {
  className?: string;
};

function Root({ className, ...props }: RootProps) {
  return <SdkResizable {...props} className={resizable({ className })} />;
}

type PanelProps = Omit<ComponentProps<typeof SdkResizablePanel>, "className"> & {
  className?: string;
};

function Panel({ className, ...props }: PanelProps) {
  return <SdkResizablePanel {...props} className={panel({ className })} />;
}

type HandleProps = Omit<ComponentProps<typeof SdkResizableHandle>, "className"> & {
  className?: string;
};

function Handle({ className, ...props }: HandleProps) {
  return <SdkResizableHandle {...props} className={handle({ className })} />;
}

export const Resizable = { Root, Panel, Handle };
export default Resizable;
