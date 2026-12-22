import type { PhrasingContent } from "mdast";
import type { MarkSpec } from "prosemirror-model";

import { toggleMark } from "prosemirror-commands";

import { defineExtension, type KeymapBindings } from "../core/extension.ts";

const marks: Record<string, MarkSpec> = {
  strong: {
    parseDOM: [{ tag: "strong" }, { tag: "b" }],
    toDOM: () => ["strong", 0],
  },
};

/** Bold text (`strong` mark). */
export function boldExtension() {
  return defineExtension({
    name: "bold",
    marks,
    keymap: ({ schema }): KeymapBindings => {
      const markType = schema.marks.strong;
      return markType ? { "Mod-b": toggleMark(markType) } : {};
    },
    fromMdast: {
      strong: {
        kind: "mark",
        markType: "strong",
      },
    },
    toMdast: {
      strong: {
        kind: "mark",
        mdastType: "strong",
        wrap: (children) => ({
          type: "strong",
          children: children as PhrasingContent[],
        }),
      },
    },
  });
}
