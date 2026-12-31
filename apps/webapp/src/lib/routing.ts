export type AppRoute =
  | { kind: "chooser" }
  | { kind: "workspace"; workspaceId: string }
  | { kind: "not-found" };

export function parsePathname(pathname: string): AppRoute {
  if (pathname === "/" || pathname === "") {
    return { kind: "chooser" };
  }
  const match = /^\/w\/([^/]+)\/?$/.exec(pathname);
  if (match?.[1]) {
    try {
      return { kind: "workspace", workspaceId: decodeURIComponent(match[1]) };
    } catch {
      return { kind: "not-found" };
    }
  }
  return { kind: "not-found" };
}

export function workspacePath(workspaceId: string): string {
  return `/w/${encodeURIComponent(workspaceId)}`;
}

export function titleForPathname(pathname: string): string {
  const route = parsePathname(pathname);
  if (route.kind === "workspace") {
    return "Workspace · ARK";
  }
  if (route.kind === "not-found") {
    return "Not found · ARK";
  }
  return "ARK";
}
