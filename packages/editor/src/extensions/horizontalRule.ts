import type { NodeSpec } from "prosemirror-model";

import { defineExtension } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  horizontal_rule: {
    group: "block",
    atom: true,
    selectable: true,
    parseDOM: [{ tag: "hr" }],
    toDOM: () => ["hr"],
  },
};

/** Thematic breaks / horizontal rules. */
export function horizontalRuleExtension() {
  return defineExtension({
    name: "horizontal-rule",
    nodes,
    fromMdast: {
      thematicBreak: {
        kind: "node",
        pmType: "horizontal_rule",
        content: "none",
      },
    },
    toMdast: {
      horizontal_rule: {
        mdastType: "thematicBreak",
        convert: () => ({ type: "thematicBreak" }),
      },
    },
  });
}
