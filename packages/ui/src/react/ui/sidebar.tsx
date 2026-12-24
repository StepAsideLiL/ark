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

const sidebarTrigger = cva({
  base: "focus-visible:outline-sidebar-ring bg-sidebar-primary text-sidebar-primary-foreground border-sidebar-border data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground inline-flex size-14 cursor-pointer flex-col items-center justify-center rounded-full border text-xs font-semibold shadow-xl transition-[scale,background-color,color] duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none",
});

const sidebarBackdrop = cva({
  base: "bg-black/55 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
});

const sidebarContent = cva({
  base: "bg-sidebar text-sidebar-foreground border-sidebar-border fixed inset-y-0 right-auto left-0 z-50 m-0 flex h-dvh max-h-dvh w-80 max-w-[86vw] flex-col gap-0 overflow-hidden rounded-none border-0 border-r p-0 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] outline-none data-ending-style:-translate-x-full data-starting-style:-translate-x-full motion-reduce:transition-none",
});

const sidebarHeader = cva({
  base: "border-sidebar-border flex shrink-0 items-center justify-between gap-3 border-b px-4 py-4",
});

const sidebarBody = cva({
  base: "min-h-0 flex-1 scrollbar-thin [scrollbar-color:var(--sidebar-border)_transparent] overflow-y-auto overscroll-contain px-2 py-3",
});

const sidebarFooter = cva({
  base: "border-sidebar-border text-sidebar-foreground/70 flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3 text-xs",
});

const sidebarGroup = cva({
  base: "flex min-w-0 flex-col gap-1",
});

const sidebarGroupLabel = cva({
  base: "text-sidebar-foreground/55 px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase",
});

const sidebarTitle = cva({
  base: "m-0 text-sm leading-tight font-semibold",
});

const sidebarDescription = cva({
  base: "text-sidebar-foreground/65 m-0 mt-0.5 text-xs",
});

const sidebarClose = cva({
  base: "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
});

type ProviderProps = ComponentProps<typeof SdkDialog>;

function Provider(props: ProviderProps) {
  return <SdkDialog {...props} />;
}

type TriggerProps = Omit<ComponentProps<typeof SdkDialogTrigger>, "className"> & {
  className?: string;
};

function Trigger({ className, ...props }: TriggerProps) {
  return <SdkDialogTrigger {...props} className={sidebarTrigger({ className })} />;
}

type BackdropProps = Omit<ComponentProps<typeof SdkDialogBackdrop>, "className"> & {
  className?: string;
};

function Backdrop({ className, ...props }: BackdropProps) {
  return <SdkDialogBackdrop {...props} className={sidebarBackdrop({ className })} />;
}

type ContentProps = Omit<ComponentProps<typeof SdkDialogContent>, "className"> & {
  className?: string;
};

function Content({ className, ...props }: ContentProps) {
  return <SdkDialogContent {...props} className={sidebarContent({ className })} />;
}

type HeaderProps = Omit<ComponentProps<"div">, "className"> & {
  className?: string;
};

function Header({ className, ...props }: HeaderProps) {
  return <div {...props} className={sidebarHeader({ className })} />;
}

type BodyProps = Omit<ComponentProps<"div">, "className"> & {
  className?: string;
};

function Body({ className, ...props }: BodyProps) {
  return <div {...props} className={sidebarBody({ className })} />;
}

type FooterProps = Omit<ComponentProps<"div">, "className"> & {
  className?: string;
};

function Footer({ className, ...props }: FooterProps) {
  return <div {...props} className={sidebarFooter({ className })} />;
}

type GroupProps = Omit<ComponentProps<"div">, "className"> & {
  className?: string;
};

function Group({ className, ...props }: GroupProps) {
  return <div {...props} className={sidebarGroup({ className })} />;
}

type GroupLabelProps = Omit<ComponentProps<"div">, "className"> & {
  className?: string;
};

function GroupLabel({ className, ...props }: GroupLabelProps) {
  return <div {...props} className={sidebarGroupLabel({ className })} />;
}

type TitleProps = Omit<ComponentProps<typeof SdkDialogTitle>, "className"> & {
  className?: string;
};

function Title({ className, ...props }: TitleProps) {
  return <SdkDialogTitle {...props} className={sidebarTitle({ className })} />;
}

type DescriptionProps = Omit<ComponentProps<typeof SdkDialogDescription>, "className"> & {
  className?: string;
};

function Description({ className, ...props }: DescriptionProps) {
  return <SdkDialogDescription {...props} className={sidebarDescription({ className })} />;
}

type CloseProps = Omit<ComponentProps<typeof SdkDialogClose>, "className"> & {
  className?: string;
};

function Close({ className, ...props }: CloseProps) {
  return <SdkDialogClose {...props} className={sidebarClose({ className })} />;
}

export const Sidebar = {
  Provider,
  Trigger,
  Backdrop,
  Content,
  Header,
  Body,
  Footer,
  Group,
  GroupLabel,
  Title,
  Description,
  Close,
};

export default Sidebar;
