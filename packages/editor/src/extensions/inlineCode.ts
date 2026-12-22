import type { RootContent } from "mdast";
import type { MarkSpec } from "prosemirror-model";

import { toString } from "mdast-util-to-string";
import { toggleMark } from "prosemirror-commands";

import { defineExtension, type KeymapBindings } from "../core/extension.ts";

const marks: Record<string, MarkSpec> = {
  code: {
    parseDOM: [{ tag: "code" }],
    toDOM: () => ["code", 0],
  },
};

/** Inline code (`code` mark). */
export function inlineCodeExtension() {
  return defineExtension({
    name: "inline-code",
    marks,
    keymap: ({ schema }): KeymapBindings => {
      const markType = schema.marks.code;
      return markType ? { "Mod-e": toggleMark(markType) } : {};
    },
    fromMdast: {
      inlineCode: {
        kind: "mark",
        markType: "code",
        convert: (node, ctx) => {
          if (node.type !== "inlineCode") {
            return null;
          }
          const text = ctx.text(node.value);
          if (!text) {
            return null;
          }
          return ctx.applyMark([text], "code");
        },
      },
    },
    toMdast: {
      code: {
        kind: "mark",
        mdastType: "inlineCode",
        wrap: (children) => ({
          type: "inlineCode",
          value: toString({ type: "root", children: children as RootContent[] }),
        }),
      },
    },
  });
}
