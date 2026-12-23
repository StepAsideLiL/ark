"use client";

import type { ComponentProps } from "react";

import {
  Select as SdkSelect,
  SelectContent as SdkSelectContent,
  SelectItem as SdkSelectItem,
  SelectItemIndicator as SdkSelectItemIndicator,
  SelectLabel as SdkSelectLabel,
  SelectTrigger as SdkSelectTrigger,
  SelectValue as SdkSelectValue,
} from "@ui-sdk/react/select";

import { cva } from "../libs/cn.ts";

const selectLabel = cva({
  base: "text-muted-foreground block text-xs font-medium",
});

const selectTrigger = cva({
  base: "border-input bg-card text-card-foreground hover:bg-accent focus-visible:outline-ring inline-flex h-7 max-w-45 cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 data-disabled:cursor-not-allowed data-disabled:opacity-45",
});

const selectValue = cva({
  base: "truncate",
});

const selectContent = cva({
  base: "border-border bg-popover text-popover-foreground z-50 max-h-(--available-height) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-md border p-1 shadow-lg transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
});

const selectItem = cva({
  base: "data-highlighted:bg-accent data-highlighted:text-accent-foreground relative flex cursor-default scroll-my-1 items-center gap-2 rounded-sm px-2 py-1.5 text-xs outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-45 data-selected:font-medium",
});

const selectItemIndicator = cva({
  base: "ms-auto inline-flex items-center",
});

type SelectLabelProps = Omit<ComponentProps<typeof SdkSelectLabel>, "className"> & {
  className?: string;
};

function Label({ className, ...props }: SelectLabelProps) {
  return <SdkSelectLabel {...props} className={selectLabel({ className })} />;
}

type SelectTriggerProps = Omit<ComponentProps<typeof SdkSelectTrigger>, "className"> & {
  className?: string;
};

function Trigger({ className, ...props }: SelectTriggerProps) {
  return <SdkSelectTrigger {...props} className={selectTrigger({ className })} />;
}

type SelectValueProps = Omit<ComponentProps<typeof SdkSelectValue>, "className"> & {
  className?: string;
};

function Value({ className, ...props }: SelectValueProps) {
  return <SdkSelectValue {...props} className={selectValue({ className })} />;
}

type SelectContentProps = Omit<ComponentProps<typeof SdkSelectContent>, "className"> & {
  className?: string;
};

function Content({ className, ...props }: SelectContentProps) {
  return <SdkSelectContent {...props} className={selectContent({ className })} />;
}

type SelectItemProps = Omit<ComponentProps<typeof SdkSelectItem>, "className"> & {
  className?: string;
};

function Item({ className, ...props }: SelectItemProps) {
  return <SdkSelectItem {...props} className={selectItem({ className })} />;
}

type SelectItemIndicatorProps = Omit<ComponentProps<typeof SdkSelectItemIndicator>, "className"> & {
  className?: string;
};

function ItemIndicator({ className, ...props }: SelectItemIndicatorProps) {
  return <SdkSelectItemIndicator {...props} className={selectItemIndicator({ className })} />;
}

export const Select = {
  Root: SdkSelect,
  Label,
  Trigger,
  Value,
  Content,
  Item,
  ItemIndicator,
};

export default Select;
