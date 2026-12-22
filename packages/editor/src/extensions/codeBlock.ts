import type { NodeSpec } from "prosemirror-model";

import { textblockTypeInputRule } from "prosemirror-inputrules";

import { defineExtension } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  code_block: {
    content: "text*",
    marks: "",
    group: "block",
    code: true,
    defining: true,
    attrs: {
      language: { default: null },
      meta: { default: null },
    },
    parseDOM: [
      {
        tag: "pre",
        preserveWhitespace: "full",
        getAttrs: (dom) => {
          if (typeof dom === "string") {
            return null;
          }
          const code = dom.querySelector("code");
          const className = code?.getAttribute("class") ?? dom.getAttribute("class") ?? "";
          const match = /language-([^\s]+)/.exec(className);
          return {
            language: match?.[1] ?? null,
            meta: null,
          };
        },
      },
    ],
    toDOM: (node) => {
      const language = node.attrs.language;
      const attrs =
        typeof language === "string" && language.length > 0
          ? { class: `language-${language}` }
          : {};
      return ["pre", ["code", attrs, 0]];
    },
  },
};

/** Fenced code blocks with a `language` attribute. */
export function codeBlockExtension() {
  return defineExtension({
    name: "code-block",
    nodes,
    inputRules: ({ schema }) => {
      const nodeType = schema.nodes.code_block;
      if (!nodeType) {
        return [];
      }
      return [
        textblockTypeInputRule(/^```$/, nodeType, () => ({
          language: null,
          meta: null,
        })),
      ];
    },
    fromMdast: {
      code: {
        kind: "node",
        pmType: "code_block",
        content: "none",
        attrs: (node) => {
          if (node.type !== "code") {
            return null;
          }
          return {
            language: node.lang ?? null,
            meta: node.meta ?? null,
          };
        },
        convert: (node, ctx) => {
          if (node.type !== "code") {
            return null;
          }
          const text = ctx.text(node.value);
          return ctx.node(
            "code_block",
            { language: node.lang ?? null, meta: node.meta ?? null },
            text ? [text] : [],
          );
        },
      },
    },
    toMdast: {
      code_block: {
        mdastType: "code",
        convert: (node) => ({
          type: "code",
          lang: typeof node.attrs.language === "string" ? node.attrs.language : null,
          meta: typeof node.attrs.meta === "string" ? node.attrs.meta : null,
          value: node.textContent,
        }),
      },
    },
  });
}
