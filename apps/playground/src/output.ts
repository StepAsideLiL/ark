import type { Root } from "@ark/editor";

/** Format an mdast tree for display in the playground side panel. */
export function formatMdast(root: Root): string {
  return JSON.stringify(root, null, 2);
}
