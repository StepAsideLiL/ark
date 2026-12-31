"use client";

import type { ComponentProps } from "react";

import {
  Checkbox as SdkCheckbox,
  CheckboxIndicator as SdkCheckboxIndicator,
} from "@ui-sdk/react/checkbox";

import { cva } from "../libs/cn.ts";

const checkbox = cva({
  base: "border-input bg-background text-primary-foreground focus-visible:outline-ring data-checked:border-primary data-checked:bg-primary data-indeterminate:border-primary data-indeterminate:bg-primary inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50",
});

const indicator = cva({
  base: "text-primary-foreground inline-flex items-center justify-center text-[10px] leading-none",
});

type CheckboxProps = Omit<ComponentProps<typeof SdkCheckbox>, "className"> & {
  className?: string;
};

function Root({ className, ...props }: CheckboxProps) {
  return <SdkCheckbox {...props} className={checkbox({ className })} />;
}

type IndicatorProps = Omit<ComponentProps<typeof SdkCheckboxIndicator>, "className"> & {
  className?: string;
};

function Indicator({ className, ...props }: IndicatorProps) {
  return <SdkCheckboxIndicator {...props} className={indicator({ className })} />;
}

export const Checkbox = { Root, Indicator };
export default Checkbox;
