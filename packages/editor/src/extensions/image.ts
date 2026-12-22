import type { NodeSpec } from "prosemirror-model";

import { defineExtension } from "../core/extension.ts";

const nodes: Record<string, NodeSpec> = {
  image: {
    inline: true,
    group: "inline",
    atom: true,
    draggable: true,
    attrs: {
      src: { default: "" },
      alt: { default: "" },
      title: { default: null },
    },
    parseDOM: [
      {
        tag: "img[src]",
        getAttrs: (dom) => {
          if (typeof dom === "string") {
            return null;
          }
          return {
            src: dom.getAttribute("src") ?? "",
            alt: dom.getAttribute("alt") ?? "",
            title: dom.getAttribute("title"),
          };
        },
      },
    ],
    toDOM: (node) => {
      const attrs: Record<string, string> = {
        src: String(node.attrs.src ?? ""),
        alt: String(node.attrs.alt ?? ""),
      };
      if (typeof node.attrs.title === "string" && node.attrs.title.length > 0) {
        attrs.title = node.attrs.title;
      }
      return ["img", attrs];
    },
  },
};

/** Inline images. */
export function imageExtension() {
  return defineExtension({
    name: "image",
    nodes,
    fromMdast: {
      image: {
        kind: "node",
        pmType: "image",
        content: "none",
        attrs: (node) => {
          if (node.type !== "image") {
            return null;
          }
          return {
            src: node.url,
            alt: node.alt ?? "",
            title: node.title ?? null,
          };
        },
      },
    },
    toMdast: {
      image: {
        mdastType: "image",
        convert: (node) => ({
          type: "image",
          url: String(node.attrs.src ?? ""),
          alt: String(node.attrs.alt ?? ""),
          title:
            typeof node.attrs.title === "string" && node.attrs.title.length > 0
              ? node.attrs.title
              : null,
        }),
      },
    },
  });
}
