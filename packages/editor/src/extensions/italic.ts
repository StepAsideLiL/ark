import type { PhrasingContent } from "mdast";
import type { MarkSpec } from "prosemirror-model";

import { toggleMark } from "prosemirror-commands";

import { defineExtension, type KeymapBindings } from "../core/extension.ts";

const marks: Record<string, MarkSpec> = {
  em: {
    parseDOM: [{ tag: "em" }, { tag: "i" }],
    toDOM: () => ["em", 0],
  },
};

/** Italic text (`em` mark). */
export function italicExtension() {
  return defineExtension({
    name: "italic",
    marks,
    keymap: ({ schema }): KeymapBindings => {
      const markType = schema.marks.em;
      return markType ? { "Mod-i": toggleMark(markType) } : {};
    },
    fromMdast: {
      emphasis: {
        kind: "mark",
        markType: "em",
      },
    },
    toMdast: {
      em: {
        kind: "mark",
        mdastType: "emphasis",
        wrap: (children) => ({
          type: "emphasis",
          children: children as PhrasingContent[],
        }),
      },
    },
  });
}
