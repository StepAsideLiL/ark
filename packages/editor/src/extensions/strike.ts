import type { PhrasingContent } from "mdast";
import type { MarkSpec } from "prosemirror-model";

import { defineExtension } from "../core/extension.ts";

const marks: Record<string, MarkSpec> = {
  strike: {
    parseDOM: [{ tag: "s" }, { tag: "del" }, { tag: "strike" }],
    toDOM: () => ["s", 0],
  },
};

/** Strikethrough text (GFM `delete`). */
export function strikeExtension() {
  return defineExtension({
    name: "strike",
    marks,
    fromMdast: {
      delete: {
        kind: "mark",
        markType: "strike",
      },
    },
    toMdast: {
      strike: {
        kind: "mark",
        mdastType: "delete",
        wrap: (children) => ({
          type: "delete",
          children: children as PhrasingContent[],
        }),
      },
    },
  });
}
