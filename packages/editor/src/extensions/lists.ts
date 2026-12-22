import type { BlockContent, ListContent } from "mdast";
import type { NodeSpec } from "prosemirror-model";

import { wrappingInputRule, type InputRule } from "prosemirror-inputrules";
import { liftListItem, sinkListItem, splitListItem } from "prosemirror-schema-list";

import { defineExtension, type KeymapBindings } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  bullet_list: {
    content: "list_item+",
    group: "block",
    attrs: { spread: { default: false } },
    parseDOM: [{ tag: "ul" }],
    toDOM: () => ["ul", 0],
  },
  ordered_list: {
    content: "list_item+",
    group: "block",
    attrs: {
      order: { default: 1 },
      spread: { default: false },
    },
    parseDOM: [{ tag: "ol" }],
    toDOM: (node) => ["ol", { start: Number(node.attrs.order ?? 1) }, 0],
  },
  list_item: {
    content: "block+",
    defining: true,
    attrs: {
      checked: { default: null },
      spread: { default: false },
    },
    parseDOM: [
      {
        tag: "li",
        getAttrs: (dom) => {
          if (typeof dom === "string") {
            return null;
          }
          const checked = dom.getAttribute("data-checked");
          return {
            checked: checked === null ? null : checked === "true",
            spread: false,
          };
        },
      },
    ],
    toDOM: (node) => {
      const checked = node.attrs.checked;
      const attrs =
        checked === true || checked === false
          ? { "data-checked": String(checked), class: "task-list-item" }
          : {};
      return ["li", attrs, 0];
    },
  },
};

/** Bullet, ordered, and GFM task lists. */
export function listsExtension() {
  return defineExtension({
    name: "lists",
    nodes,
    keymap: ({ schema }): KeymapBindings => {
      const itemType = schema.nodes.list_item;
      if (!itemType) {
        return {};
      }
      return {
        Enter: splitListItem(itemType),
        Tab: sinkListItem(itemType),
        "Shift-Tab": liftListItem(itemType),
      };
    },
    inputRules: ({ schema }) => {
      const rules: InputRule[] = [];
      const bullet = schema.nodes.bullet_list;
      const ordered = schema.nodes.ordered_list;
      if (bullet) {
        rules.push(wrappingInputRule(/^\s*([-+*])\s$/, bullet));
      }
      if (ordered) {
        rules.push(
          wrappingInputRule(/^(\d+)\.\s$/, ordered, (match) => ({
            order: Number(match[1] ?? 1),
            spread: false,
          })),
        );
      }
      return rules;
    },
    fromMdast: {
      list: {
        kind: "node",
        pmType: (node) => {
          if (node.type !== "list") {
            return "bullet_list";
          }
          return node.ordered ? "ordered_list" : "bullet_list";
        },
        content: "block",
        attrs: (node) => {
          if (node.type !== "list") {
            return null;
          }
          if (node.ordered) {
            return {
              order: node.start ?? 1,
              spread: node.spread ?? false,
            };
          }
          return { spread: node.spread ?? false };
        },
      },
      listItem: {
        kind: "node",
        pmType: "list_item",
        content: "block",
        attrs: (node) => {
          if (node.type !== "listItem") {
            return null;
          }
          return {
            checked: node.checked ?? null,
            spread: node.spread ?? false,
          };
        },
      },
    },
    toMdast: {
      bullet_list: {
        mdastType: "list",
        convert: (node, ctx) => ({
          type: "list",
          ordered: false,
          start: null,
          spread: Boolean(node.attrs.spread),
          children: ctx.convertChildren(node) as ListContent[],
        }),
      },
      ordered_list: {
        mdastType: "list",
        convert: (node, ctx) => ({
          type: "list",
          ordered: true,
          start: Number(node.attrs.order ?? 1),
          spread: Boolean(node.attrs.spread),
          children: ctx.convertChildren(node) as ListContent[],
        }),
      },
      list_item: {
        mdastType: "listItem",
        convert: (node, ctx) => {
          const checked = node.attrs.checked;
          return {
            type: "listItem",
            checked: checked === true || checked === false ? checked : null,
            spread: Boolean(node.attrs.spread),
            children: ctx.convertChildren(node) as BlockContent[],
          };
        },
      },
    },
  });
}
