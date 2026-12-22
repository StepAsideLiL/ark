import type { BlockContent } from "mdast";
import type { NodeSpec } from "prosemirror-model";

import { wrappingInputRule } from "prosemirror-inputrules";

import { defineExtension } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  blockquote: {
    content: "block+",
    group: "block",
    defining: true,
    parseDOM: [{ tag: "blockquote" }],
    toDOM: () => ["blockquote", 0],
  },
};

/** Block quotes. */
export function blockquoteExtension() {
  return defineExtension({
    name: "blockquote",
    nodes,
    inputRules: ({ schema }) => {
      const nodeType = schema.nodes.blockquote;
      return nodeType ? [wrappingInputRule(/^\s*>\s$/, nodeType)] : [];
    },
    fromMdast: {
      blockquote: {
        kind: "node",
        pmType: "blockquote",
        content: "block",
      },
    },
    toMdast: {
      blockquote: {
        mdastType: "blockquote",
        convert: (node, ctx) => ({
          type: "blockquote",
          children: ctx.convertChildren(node) as BlockContent[],
        }),
      },
    },
  });
}
