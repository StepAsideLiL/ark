"use client";

import type { ComponentProps } from "react";

import { Textarea as SdkTextarea } from "@ui-sdk/react/textarea";

import { cva } from "../libs/cn.ts";

const textarea = cva({
  base: "border-input bg-background text-foreground placeholder:text-muted-foreground focus-visible:outline-ring flex min-h-20 w-full min-w-0 resize-y rounded-md border px-2.5 py-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
});

export type TextareaProps = Omit<ComponentProps<typeof SdkTextarea>, "className"> & {
  className?: string;
};

export function Textarea({ className, ...props }: TextareaProps) {
  return <SdkTextarea {...props} className={textarea({ className })} />;
}

export default Textarea;
