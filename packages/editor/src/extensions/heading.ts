import type { PhrasingContent } from "mdast";
import type { NodeSpec } from "prosemirror-model";

import { textblockTypeInputRule } from "prosemirror-inputrules";

import { defineExtension } from "../core/extension.ts";

/** Options for {@link headingExtension}. */
export interface HeadingExtensionOptions {
  /** Heading levels to enable. Defaults to 1 through 6. */
  levels?: readonly number[];
}

function normalizeLevels(levels: readonly number[] | undefined): readonly number[] {
  const values = levels ?? [1, 2, 3, 4, 5, 6];
  const unique = [...new Set(values)];
  if (unique.length === 0) {
    throw new Error("headingExtension requires at least one heading level.");
  }
  for (const level of unique) {
    if (!Number.isInteger(level) || level < 1 || level > 6) {
      throw new Error(`Invalid heading level "${level}". Levels must be integers from 1 to 6.`);
    }
  }
  return unique.toSorted((a, b) => a - b);
}

/** Headings from level 1 through 6. */
export function headingExtension(options: HeadingExtensionOptions = {}) {
  const levels = normalizeLevels(options.levels);
  const levelSet = new Set(levels);

  const nodeSpec: NodeSpec = {
    attrs: { level: { default: 1 } },
    content: "inline*",
    group: "block",
    defining: true,
    parseDOM: levels.map((level) => ({
      tag: `h${level}`,
      attrs: { level },
    })),
    toDOM: (node) => {
      const level = Number(node.attrs.level);
      const safeLevel = levelSet.has(level) ? level : (levels[0] ?? 1);
      return [`h${safeLevel}`, 0];
    },
  };

  return defineExtension({
    name: "heading",
    nodes: { heading: nodeSpec },
    inputRules: ({ schema }) => {
      const nodeType = schema.nodes.heading;
      if (!nodeType) {
        return [];
      }
      return [
        textblockTypeInputRule(/^(#{1,6})\s$/, nodeType, (match) => {
          const level = match[1]?.length ?? 1;
          return { level: levelSet.has(level) ? level : (levels[0] ?? 1) };
        }),
      ];
    },
    fromMdast: {
      heading: {
        kind: "node",
        pmType: "heading",
        content: "inline",
        attrs: (node) => {
          if (node.type !== "heading") {
            return null;
          }
          return { level: node.depth };
        },
      },
    },
    toMdast: {
      heading: {
        mdastType: "heading",
        convert: (node, ctx) => ({
          type: "heading",
          depth: Math.min(6, Math.max(1, Number(node.attrs.level ?? 1))) as 1 | 2 | 3 | 4 | 5 | 6,
          children: ctx.convertChildren(node) as PhrasingContent[],
        }),
      },
    },
  });
}
