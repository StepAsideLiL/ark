"use client";

import type { ComponentProps } from "react";

import {
  Dialog as SdkDialog,
  DialogBackdrop as SdkDialogBackdrop,
  DialogClose as SdkDialogClose,
  DialogContent as SdkDialogContent,
  DialogDescription as SdkDialogDescription,
  DialogTitle as SdkDialogTitle,
  DialogTrigger as SdkDialogTrigger,
} from "@ui-sdk/react/dialog";

import { cva } from "../libs/cn.ts";

const dialogBackdrop = cva({
  base: "fixed inset-0 z-40 bg-black/50 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
});

const dialogContent = cva({
  base: "bg-popover text-popover-foreground border-border fixed top-1/2 left-1/2 z-50 m-0 flex max-h-[85vh] w-[min(34rem,92vw)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-lg border p-5 shadow-2xl transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
});

const dialogHeader = cva({
  base: "flex flex-col gap-1",
});

const dialogFooter = cva({
  base: "flex flex-wrap items-center justify-end gap-2",
});

const dialogTitle = cva({
  base: "m-0 text-sm leading-tight font-semibold",
});

const dialogDescription = cva({
  base: "text-muted-foreground m-0 text-xs",
});

const dialogTrigger = cva({
  base: "focus-visible:outline-ring inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
});

const dialogClose = cva({
  base: "text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
});

type RootProps = ComponentProps<typeof SdkDialog>;
function Root(props: RootProps) {
  return <SdkDialog {...props} />;
}

type TriggerProps = Omit<ComponentProps<typeof SdkDialogTrigger>, "className"> & {
  className?: string;
};
function Trigger({ className, ...props }: TriggerProps) {
  return <SdkDialogTrigger {...props} className={dialogTrigger({ className })} />;
}

type BackdropProps = Omit<ComponentProps<typeof SdkDialogBackdrop>, "className"> & {
  className?: string;
};
function Backdrop({ className, ...props }: BackdropProps) {
  return <SdkDialogBackdrop {...props} className={dialogBackdrop({ className })} />;
}

type ContentProps = Omit<ComponentProps<typeof SdkDialogContent>, "className"> & {
  className?: string;
};
function Content({ className, ...props }: ContentProps) {
  return <SdkDialogContent {...props} className={dialogContent({ className })} />;
}

type HeaderProps = Omit<ComponentProps<"div">, "className"> & { className?: string };
function Header({ className, ...props }: HeaderProps) {
  return <div {...props} className={dialogHeader({ className })} />;
}

type FooterProps = Omit<ComponentProps<"div">, "className"> & { className?: string };
function Footer({ className, ...props }: FooterProps) {
  return <div {...props} className={dialogFooter({ className })} />;
}

type TitleProps = Omit<ComponentProps<typeof SdkDialogTitle>, "className"> & {
  className?: string;
};
function Title({ className, ...props }: TitleProps) {
  return <SdkDialogTitle {...props} className={dialogTitle({ className })} />;
}

type DescriptionProps = Omit<ComponentProps<typeof SdkDialogDescription>, "className"> & {
  className?: string;
};
function Description({ className, ...props }: DescriptionProps) {
  return <SdkDialogDescription {...props} className={dialogDescription({ className })} />;
}

type CloseProps = Omit<ComponentProps<typeof SdkDialogClose>, "className"> & {
  className?: string;
};
function Close({ className, ...props }: CloseProps) {
  return <SdkDialogClose {...props} className={dialogClose({ className })} />;
}

export const Dialog = {
  Root,
  Trigger,
  Backdrop,
  Content,
  Header,
  Footer,
  Title,
  Description,
  Close,
};
export default Dialog;
