import type { AlignType, PhrasingContent, TableCell, TableRow } from "mdast";
import type { NodeSpec } from "prosemirror-model";

import { defineExtension } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  table: {
    content: "table_row+",
    group: "block",
    isolating: true,
    attrs: { align: { default: null } },
    parseDOM: [{ tag: "table" }],
    toDOM: () => ["table", ["tbody", 0]],
  },
  table_row: {
    content: "table_cell+",
    parseDOM: [{ tag: "tr" }],
    toDOM: () => ["tr", 0],
  },
  table_cell: {
    content: "inline*",
    attrs: { align: { default: null } },
    parseDOM: [
      {
        tag: "td",
        getAttrs: (dom) => (typeof dom === "string" ? null : { align: dom.getAttribute("align") }),
      },
      {
        tag: "th",
        getAttrs: (dom) => (typeof dom === "string" ? null : { align: dom.getAttribute("align") }),
      },
    ],
    toDOM: (node) => {
      const align = node.attrs.align;
      const attrs = typeof align === "string" && align.length > 0 ? { align } : {};
      return ["td", attrs, 0];
    },
  },
};

/** Basic GFM tables. */
export function tableExtension() {
  return defineExtension({
    name: "table",
    nodes,
    fromMdast: {
      table: {
        kind: "node",
        pmType: "table",
        content: "block",
        attrs: (node) => {
          if (node.type !== "table") {
            return null;
          }
          return { align: node.align ?? null };
        },
      },
      tableRow: {
        kind: "node",
        pmType: "table_row",
        content: "block",
      },
      tableCell: {
        kind: "node",
        pmType: "table_cell",
        content: "inline",
      },
    },
    toMdast: {
      table: {
        mdastType: "table",
        convert: (node, ctx) => ({
          type: "table",
          align: (node.attrs.align as AlignType[] | null) ?? null,
          children: ctx.convertChildren(node) as TableRow[],
        }),
      },
      table_row: {
        mdastType: "tableRow",
        convert: (node, ctx) => ({
          type: "tableRow",
          children: ctx.convertChildren(node) as TableCell[],
        }),
      },
      table_cell: {
        mdastType: "tableCell",
        convert: (node, ctx) => ({
          type: "tableCell",
          children: ctx.convertChildren(node) as PhrasingContent[],
        }),
      },
    },
  });
}
