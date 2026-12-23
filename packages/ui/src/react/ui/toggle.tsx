"use client";

import type { ComponentProps } from "react";

import { Toggle as SdkToggle } from "@ui-sdk/react/toggle";

import { cva } from "../libs/cn.ts";

const toggle = cva({
  base: "text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring data-pressed:border-primary/40 data-pressed:bg-primary/10 data-pressed:text-foreground inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 data-disabled:cursor-not-allowed data-disabled:opacity-45",
});

export interface ToggleProps extends Omit<ComponentProps<typeof SdkToggle>, "className"> {
  className?: string;
}

export function Toggle({ className, ...props }: ToggleProps) {
  return <SdkToggle {...props} className={toggle({ className })} />;
}

export default Toggle;
