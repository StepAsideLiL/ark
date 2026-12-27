export type PlaygroundPackage = "@ark/editor" | "@ark/shape" | "@ark/ui";

export type UiPageId = "button" | "segmented-control" | "select" | "tabs" | "toggle" | "toolbar";

export type PlaygroundPage = "editor" | "terminal" | "shape" | `ui/${UiPageId}`;

export interface PlaygroundRoute {
  id: PlaygroundPage;
  package: PlaygroundPackage;
  label: string;
  title: string;
  path: `/${PlaygroundPage}`;
}

export const playgroundRoutes: readonly PlaygroundRoute[] = [
  {
    id: "editor",
    package: "@ark/editor",
    label: "editor/",
    title: "Editor",
    path: "/editor",
  },
  {
    id: "terminal",
    package: "@ark/editor",
    label: "terminal",
    title: "Terminal",
    path: "/terminal",
  },
  {
    id: "shape",
    package: "@ark/shape",
    label: "shape",
    title: "Shape",
    path: "/shape",
  },
  {
    id: "ui/button",
    package: "@ark/ui",
    label: "button",
    title: "Button",
    path: "/ui/button",
  },
  {
    id: "ui/segmented-control",
    package: "@ark/ui",
    label: "segmented-control",
    title: "Segmented Control",
    path: "/ui/segmented-control",
  },
  {
    id: "ui/select",
    package: "@ark/ui",
    label: "select",
    title: "Select",
    path: "/ui/select",
  },
  {
    id: "ui/tabs",
    package: "@ark/ui",
    label: "tabs",
    title: "Tabs",
    path: "/ui/tabs",
  },
  {
    id: "ui/toggle",
    package: "@ark/ui",
    label: "toggle",
    title: "Toggle",
    path: "/ui/toggle",
  },
  {
    id: "ui/toolbar",
    package: "@ark/ui",
    label: "toolbar",
    title: "Toolbar",
    path: "/ui/toolbar",
  },
];

export function isUiPage(page: PlaygroundPage): page is `ui/${UiPageId}` {
  return page.startsWith("ui/");
}

export function routeForPage(page: PlaygroundPage): PlaygroundRoute {
  const route = playgroundRoutes.find((item) => item.id === page);
  if (!route) {
    throw new Error(`Unknown playground page: ${page}`);
  }
  return route;
}

export const NOT_FOUND_TITLE = "Page not found · ARK Playground";

export function titleForPage(page: PlaygroundPage): string {
  const route = routeForPage(page);
  return `${route.title} · ${route.package} · ARK Playground`;
}

export function titleForPathname(pathname: string): string {
  const page = resolvePlaygroundPage(pathname);
  return page ? titleForPage(page) : NOT_FOUND_TITLE;
}

/** Map a pathname to a playground page; `/` is the terminal landing page. */
export function resolvePlaygroundPage(pathname: string): PlaygroundPage | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/") {
    return "terminal";
  }
  return playgroundRoutes.find((route) => route.path === normalized)?.id ?? null;
}

/** Canonical path for a playground page. */
export function pathForPage(page: PlaygroundPage): `/${PlaygroundPage}` {
  return `/${page}`;
}

/** Canonical URL path for a known page; unknown paths are left untouched. */
export function canonicalPathname(pathname: string): string {
  const page = resolvePlaygroundPage(pathname);
  return page ? pathForPage(page) : pathname;
}
