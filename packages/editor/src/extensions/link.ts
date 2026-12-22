import type { PhrasingContent } from "mdast";
import type { MarkSpec } from "prosemirror-model";

import { defineExtension } from "../core/extension.ts";

const marks: Record<string, MarkSpec> = {
  link: {
    attrs: {
      href: { default: "" },
      title: { default: null },
    },
    inclusive: false,
    parseDOM: [
      {
        tag: "a[href]",
        getAttrs: (dom) => {
          if (typeof dom === "string") {
            return null;
          }
          return {
            href: dom.getAttribute("href") ?? "",
            title: dom.getAttribute("title"),
          };
        },
      },
    ],
    toDOM: (mark) => {
      const attrs: Record<string, string> = { href: String(mark.attrs.href ?? "") };
      if (typeof mark.attrs.title === "string" && mark.attrs.title.length > 0) {
        attrs.title = mark.attrs.title;
      }
      return ["a", attrs, 0];
    },
  },
};

/** Hyperlinks (`link` mark with `href` and `title`). */
export function linkExtension() {
  return defineExtension({
    name: "link",
    marks,
    fromMdast: {
      link: {
        kind: "mark",
        markType: "link",
        attrs: (node) => {
          if (node.type !== "link") {
            return null;
          }
          return {
            href: node.url,
            title: node.title ?? null,
          };
        },
      },
    },
    toMdast: {
      link: {
        kind: "mark",
        mdastType: "link",
        wrap: (children, mark) => ({
          type: "link",
          url: String(mark.attrs.href ?? ""),
          title:
            typeof mark.attrs.title === "string" && mark.attrs.title.length > 0
              ? mark.attrs.title
              : null,
          children: children as PhrasingContent[],
        }),
      },
    },
  });
}
