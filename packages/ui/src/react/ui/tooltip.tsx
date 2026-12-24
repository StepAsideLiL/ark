"use client";

import type { ComponentProps } from "react";

import {
  Tooltip as SdkTooltip,
  TooltipContent as SdkTooltipContent,
  TooltipShortcut as SdkTooltipShortcut,
  TooltipTrigger as SdkTooltipTrigger,
} from "@ui-sdk/react/tooltip";

import { cva } from "../libs/cn.ts";

const tooltipContent = cva({
  base: "border-border bg-popover text-popover-foreground z-50 inline-flex max-w-64 items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs shadow-lg transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
});

const tooltipShortcut = cva({
  base: "border-border bg-muted text-muted-foreground rounded border px-1.5 py-0.5 font-mono text-[10px] leading-none",
});

type RootProps = ComponentProps<typeof SdkTooltip>;

function Root(props: RootProps) {
  return <SdkTooltip {...props} />;
}

type TriggerProps = Omit<ComponentProps<typeof SdkTooltipTrigger>, "className"> & {
  className?: string;
};

function Trigger({ className, ...props }: TriggerProps) {
  return <SdkTooltipTrigger {...props} className={className} />;
}

type ContentProps = Omit<ComponentProps<typeof SdkTooltipContent>, "className"> & {
  className?: string;
};

function Content({ className, ...props }: ContentProps) {
  return <SdkTooltipContent {...props} className={tooltipContent({ className })} />;
}

type ShortcutProps = Omit<ComponentProps<typeof SdkTooltipShortcut>, "className"> & {
  className?: string;
};

function Shortcut({ className, ...props }: ShortcutProps) {
  return <SdkTooltipShortcut {...props} className={tooltipShortcut({ className })} />;
}

export const Tooltip = {
  Root,
  Trigger,
  Content,
  Shortcut,
};

export default Tooltip;
