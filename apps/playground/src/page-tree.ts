import type { PlaygroundPackage, PlaygroundPage } from "./routes";
import type { TreeItemData } from "@ark/ui/react/ui/tree";

import { playgroundRoutes } from "./routes";

export interface PageTreeNode extends TreeItemData {
  page?: PlaygroundPage;
}

export const pageTreePackages: readonly PlaygroundPackage[] = [
  "@ark/editor",
  "@ark/shape",
  "@ark/ui",
];

export const pageTreePackageValues: readonly string[] = pageTreePackages.map(
  (packageName) => `package:${packageName}`,
);

export const pageTreeItems: PageTreeNode[] = pageTreePackages.map((packageName) => ({
  value: `package:${packageName}`,
  label: packageName,
  children: playgroundRoutes
    .filter((route) => route.package === packageName)
    .map((route): PageTreeNode => ({
      value: route.id,
      label: route.label,
      href: route.path,
      page: route.id,
    })),
}));

export function pageForTreeNode(value: string): PlaygroundPage | null {
  return playgroundRoutes.find((route) => route.id === value)?.id ?? null;
}
