"use client";

import type { ComponentProps } from "react";

import {
  SegmentedControl as SdkSegmentedControl,
  SegmentedControlIndicator as SdkSegmentedControlIndicator,
  SegmentedControlItem as SdkSegmentedControlItem,
} from "@ui-sdk/react/segmented-control";

import { cva } from "../libs/cn.ts";

const segmentedControl = cva({
  base: "border-border bg-muted relative isolate inline-flex rounded-lg border p-0.5",
});

const segmentedControlIndicator = cva({
  base: "bg-card pointer-events-none absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) z-0 hidden h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-md shadow-sm transition-[top,left,width,height] duration-200 data-visible:block data-[activation-direction=none]:transition-none motion-reduce:transition-none",
});

const segmentedControlItem = cva({
  base: "text-muted-foreground hover:text-foreground focus-visible:outline-ring data-checked:text-foreground relative z-10 inline-flex h-7 cursor-pointer items-center justify-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 data-disabled:cursor-not-allowed data-disabled:opacity-45",
});

type SegmentedControlRootProps = Omit<ComponentProps<typeof SdkSegmentedControl>, "className"> & {
  className?: string;
};

function Root({ className, ...props }: SegmentedControlRootProps) {
  return <SdkSegmentedControl {...props} className={segmentedControl({ className })} />;
}

type SegmentedControlItemProps = Omit<
  ComponentProps<typeof SdkSegmentedControlItem>,
  "className"
> & {
  className?: string;
};

function Item({ className, ...props }: SegmentedControlItemProps) {
  return <SdkSegmentedControlItem {...props} className={segmentedControlItem({ className })} />;
}

type SegmentedControlIndicatorProps = Omit<
  ComponentProps<typeof SdkSegmentedControlIndicator>,
  "className"
> & {
  className?: string;
};

function Indicator({ className, ...props }: SegmentedControlIndicatorProps) {
  return (
    <SdkSegmentedControlIndicator {...props} className={segmentedControlIndicator({ className })} />
  );
}

export const SegmentedControl = { Root, Item, Indicator };

export default SegmentedControl;
