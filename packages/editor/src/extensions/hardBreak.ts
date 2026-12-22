import type { NodeSpec } from "prosemirror-model";

import { defineExtension } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  hard_break: {
    inline: true,
    group: "inline",
    selectable: false,
    parseDOM: [{ tag: "br" }],
    toDOM: () => ["br"],
  },
};

/** Hard line breaks (`<br>` / markdown trailing `\\`). */
export function hardBreakExtension() {
  return defineExtension({
    name: "hard-break",
    nodes,
    fromMdast: {
      break: {
        kind: "node",
        pmType: "hard_break",
        content: "none",
      },
    },
    toMdast: {
      hard_break: {
        mdastType: "break",
        convert: () => ({ type: "break" }),
      },
    },
  });
}
