"use client";

import type { ButtonProps as SdkButtonProps } from "@ui-sdk/react/button";
import type { VariantProps } from "cva";

import { Button as SdkButton } from "@ui-sdk/react/button";

import { cva } from "../libs/cn.ts";

const button = cva({
  base: "focus-visible:outline-ring inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50",
  variants: {
    variant: {
      default: "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
      outline:
        "border-border bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground",
      ghost:
        "text-foreground hover:bg-accent hover:text-accent-foreground border-transparent bg-transparent",
    },
    size: {
      default: "h-8 px-3",
      sm: "h-7 px-2.5 text-xs",
      icon: "size-8 p-0",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});

export interface ButtonProps
  extends Omit<SdkButtonProps, "className">, VariantProps<typeof button> {
  className?: string;
}

export function Button({ variant, size, className, ...props }: ButtonProps) {
  return <SdkButton {...props} className={button({ variant, size, className })} />;
}

export default Button;
