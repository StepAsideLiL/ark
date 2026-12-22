import type { Content as MdastContent, PhrasingContent, RootContent } from "mdast";
import type { MarkSpec, NodeSpec } from "prosemirror-model";

import { defineExtension } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  doc: {
    content: "block+",
  },
  paragraph: {
    content: "inline*",
    group: "block",
    parseDOM: [{ tag: "p" }],
    toDOM: () => ["p", 0],
  },
  text: {
    group: "inline",
  },
  unknown_block: {
    group: "block",
    atom: true,
    selectable: true,
    attrs: { mdast: { default: null } },
    parseDOM: [{ tag: "div[data-ark-unknown-block]" }],
    toDOM: (node) => [
      "div",
      { "data-ark-unknown-block": "true", class: "ark-unknown-block" },
      `[Unsupported block: ${String((node.attrs.mdast as { type?: string } | null)?.type ?? "unknown")}]`,
    ],
  },
  unknown_inline: {
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    attrs: { mdast: { default: null } },
    parseDOM: [{ tag: "span[data-ark-unknown-inline]" }],
    toDOM: (node) => [
      "span",
      { "data-ark-unknown-inline": "true", class: "ark-unknown-inline" },
      `[Unsupported inline: ${String((node.attrs.mdast as { type?: string } | null)?.type ?? "unknown")}]`,
    ],
  },
};

const marks: Record<string, MarkSpec> = {};

/**
 * Core document structure: `doc`, `paragraph`, `text`, and generic unknown
 * block/inline preservation nodes.
 */
export function documentExtension() {
  return defineExtension({
    name: "document",
    priority: 1000,
    nodes,
    marks,
    fromMdast: {
      root: {
        kind: "node",
        pmType: "doc",
        content: "block",
      },
      paragraph: {
        kind: "node",
        pmType: "paragraph",
        content: "inline",
      },
      text: {
        kind: "node",
        pmType: "text",
        convert: (node, ctx) => {
          if (node.type !== "text") {
            return null;
          }
          return ctx.text(node.value);
        },
      },
    },
    toMdast: {
      doc: {
        mdastType: "root",
        convert: (_node, ctx) => {
          return {
            type: "root",
            children: ctx.convertChildren(_node) as RootContent[],
          };
        },
      },
      paragraph: {
        mdastType: "paragraph",
        convert: (node, ctx) => ({
          type: "paragraph",
          children: ctx.convertChildren(node) as PhrasingContent[],
        }),
      },
      text: {
        mdastType: "text",
        convert: (node) => ({
          type: "text",
          value: node.text ?? "",
        }),
      },
      unknown_block: {
        mdastType: "unknown_block",
        convert: (node) => {
          const mdast = node.attrs.mdast as MdastContent | null;
          return mdast ?? null;
        },
      },
      unknown_inline: {
        mdastType: "unknown_inline",
        convert: (node) => {
          const mdast = node.attrs.mdast as MdastContent | null;
          return mdast ?? null;
        },
      },
    },
  });
}
