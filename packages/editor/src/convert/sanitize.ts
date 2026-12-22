import type rehypeSanitize from "rehype-sanitize";

type SanitizeSchema = NonNullable<Parameters<typeof rehypeSanitize>[0]>;

/**
 * Explicit allowlist schema for HTML imported into the editor.
 *
 * Only harmless document semantics are allowed; scripts, event handlers and
 * dangerous URL protocols are stripped before HTML becomes mdast.
 */
export const editorSanitizeSchema: SanitizeSchema = {
  ancestors: {
    tbody: ["table"],
    td: ["table"],
    th: ["table"],
    thead: ["table"],
    tr: ["table"],
  },
  attributes: {
    a: ["href", "title"],
    blockquote: ["cite"],
    code: [["className", /^language-./]],
    del: ["cite"],
    img: ["src", "alt", "title"],
    input: [
      ["type", "checkbox"],
      ["checked", true],
      ["disabled", true],
    ],
    li: [["className", "task-list-item"]],
    ol: ["start"],
    pre: [["className", /^language-./]],
    td: ["align", "colSpan", "rowSpan"],
    th: ["align", "colSpan", "rowSpan"],
    "*": ["id", "lang", "title"],
  },
  clobber: ["id", "name"],
  clobberPrefix: "user-content-",
  protocols: {
    cite: ["http", "https"],
    href: ["http", "https", "mailto", "tel"],
    src: ["http", "https"],
  },
  strip: ["script", "style", "noscript", "template"],
  tagNames: [
    "a",
    "b",
    "blockquote",
    "br",
    "code",
    "del",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "i",
    "img",
    "input",
    "kbd",
    "li",
    "ol",
    "p",
    "pre",
    "s",
    "samp",
    "strike",
    "strong",
    "sub",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "ul",
    "var",
  ],
};
