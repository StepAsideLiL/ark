"use client";

import type { ComponentProps } from "react";

import { Input as SdkInput } from "@ui-sdk/react/input";

import { cva } from "../libs/cn.ts";

const input = cva({
  base: "border-input bg-background text-foreground placeholder:text-muted-foreground focus-visible:outline-ring flex h-8 w-full min-w-0 rounded-md border px-2.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
});

export type InputProps = Omit<ComponentProps<typeof SdkInput>, "className"> & {
  className?: string;
};

export function Input({ className, ...props }: InputProps) {
  return <SdkInput {...props} className={input({ className })} />;
}

export default Input;
