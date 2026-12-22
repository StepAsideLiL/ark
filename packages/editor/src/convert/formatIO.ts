import type { DocumentValue, SourceFormat } from "../core/types.ts";
import type { Root } from "mdast";

import rehypeParse from "rehype-parse";
import rehypeRemark from "rehype-remark";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import remarkStringify from "remark-stringify";
import { unified } from "unified";

import { editorSanitizeSchema } from "./sanitize.ts";

/**
 * Stable markdown stringify options.
 *
 * Keeping these explicit makes markdown output deterministic and idempotent
 * after the first normalization pass.
 */
export const markdownStringifyOptions = {
  bullet: "-",
  emphasis: "*",
  strong: "*",
  fence: "`",
  fences: true,
  incrementListMarker: true,
  listItemIndent: "one",
  quote: '"',
  rule: "-",
  ruleRepetition: 3,
  ruleSpaces: false,
  setext: false,
} as const;

/**
 * Parse markdown into mdast using remark-parse and GFM.
 *
 * Source positions are retained on every node (when provided by the parser).
 */
export function parseMarkdown(source: string): Root {
  const processor = unified().use(remarkParse).use(remarkGfm);
  return processor.parse(source) as Root;
}

/**
 * Serialize mdast back to deterministic markdown.
 */
export function stringifyMarkdown(root: Root): string {
  const processor = unified().use(remarkGfm).use(remarkStringify, markdownStringifyOptions);
  return processor.stringify(root);
}

/**
 * Parse an HTML fragment into sanitized mdast.
 *
 * Pipeline: rehype-parse (fragment mode) -> rehype-sanitize (explicit
 * allowlist) -> rehype-remark.
 */
export function parseHtml(source: string): Root {
  const processor = unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeSanitize, editorSanitizeSchema)
    .use(rehypeRemark);
  const hast = processor.parse(source);
  return processor.runSync(hast) as unknown as Root;
}

/**
 * Serialize mdast to HTML using remark-rehype and rehype-stringify.
 */
export function stringifyHtml(root: Root): string {
  const processor = unified().use(remarkRehype).use(rehypeStringify);
  const hast = processor.runSync(root as never);
  return processor.stringify(hast as never);
}

/** Parse any {@link DocumentValue} into canonical mdast. */
export function parse(value: DocumentValue): Root {
  switch (value.format) {
    case "mdast":
      return value.value;
    case "markdown":
      return parseMarkdown(value.value);
    case "html":
      return parseHtml(value.value);
  }
}

/** Serialize canonical mdast into `format`. */
export function serialize(root: Root, format: SourceFormat): string {
  return format === "markdown" ? stringifyMarkdown(root) : stringifyHtml(root);
}
