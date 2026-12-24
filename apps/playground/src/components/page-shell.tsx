import type { ReactNode } from "react";

export interface PageShellProps {
  breadcrumb: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function PageShell({ breadcrumb, title, description, children }: PageShellProps) {
  return (
    <div className="bg-background text-foreground min-h-screen">
      <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 pt-6 pb-24 md:px-8 md:pt-8">
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground m-0 font-mono text-xs">{breadcrumb}</p>
          <h1 className="m-0 text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          <p className="text-muted-foreground m-0 max-w-3xl text-sm leading-6">{description}</p>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4">{children}</div>
      </main>
    </div>
  );
}

export default PageShell;
