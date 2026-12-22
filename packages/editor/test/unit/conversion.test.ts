import type { ConversionWarning } from "../../src/core/types.ts";

import { describe, expect, test } from "bun:test";

import { parse } from "../../src/convert/formatIO.ts";
import {
  parseHtml,
  parseMarkdown,
  serialize,
  stringifyHtml,
  stringifyMarkdown,
} from "../../src/convert/formatIO.ts";
import { mdastToProseMirror, proseMirrorToMdast } from "../../src/convert/index.ts";
import { createStarterSchema, loadMarkdownFixtures } from "../helpers/conversion.ts";

function roundtripOnce(source: string): string {
  const { resolved, schema } = createStarterSchema();
  const ast = parseMarkdown(source);
  const doc = mdastToProseMirror(ast, schema, resolved.converterTables);
  const back = proseMirrorToMdast(doc, schema, resolved.converterTables);
  return stringifyMarkdown(back);
}

describe("markdown conversion corpus", () => {
  const fixtures = loadMarkdownFixtures();

  test("has at least 15 fixtures", () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(15);
  });

  for (const fixture of fixtures) {
    test(`roundtrips idempotently: ${fixture.name}`, () => {
      const first = roundtripOnce(fixture.source);
      const second = roundtripOnce(first);
      expect(second).toBe(first);
    });
  }
});

describe("markdown format IO", () => {
  test("retains source positions on parsed nodes", () => {
    const root = parseMarkdown("# Title\n\nBody text");
    expect(root.children[0]?.position?.start.offset).toBe(0);
    expect(root.children[1]?.position?.start.offset).toBe(9);
  });

  test("uses stable stringify options", () => {
    const root = parseMarkdown("*italic* and __bold__\n\n* one\n* two\n");
    const output = stringifyMarkdown(root);
    expect(output).toContain("*italic*");
    expect(output).toContain("**bold**");
    expect(output).toContain("- one");
    expect(output).toContain("- two");
    expect(stringifyMarkdown(parseMarkdown(output))).toBe(output);
  });

  test("parse/serialize facade works for all formats", () => {
    const markdown = "# Hi\n\nText";
    const root = parse({ format: "markdown", value: markdown });
    expect(serialize(root, "markdown")).toBe(`${markdown}\n`);
    const html = serialize(root, "html");
    expect(html).toContain("<h1>Hi</h1>");
    const htmlRoot = parse({ format: "html", value: html });
    expect(stringifyHtml(htmlRoot)).toContain("<h1>Hi</h1>");
  });
});

describe("HTML sanitization", () => {
  test("removes scripts, event handlers and javascript URLs", () => {
    const source = [
      "<h1>Safe heading</h1>",
      "<p>Text with <strong>bold</strong> and <em>italic</em>.</p>",
      '<script>window.__pwned = true; alert("xss")</script>',
      '<img src="https://example.com/image.png" alt="ok" onerror="alert(1)">',
      '<a href="javascript:alert(1)" onclick="alert(2)">bad link</a>',
      '<a href="https://example.com" title="safe">good link</a>',
      '<p><iframe src="https://example.com"></iframe></p>',
    ].join("");

    const root = parseHtml(source);
    const rootJson = JSON.stringify(root);
    expect(rootJson).not.toContain("script");
    expect(rootJson).not.toContain("alert");
    expect(rootJson).not.toContain("javascript:");
    expect(rootJson).not.toContain("onerror");
    expect(rootJson).not.toContain("onclick");
    expect(rootJson).not.toContain("iframe");

    const html = stringifyHtml(root);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("<h1>Safe heading</h1>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('href="https://example.com"');

    const markdown = stringifyMarkdown(root);
    expect(markdown).not.toContain("javascript:");
    expect(markdown).not.toContain("alert(1)");
  });

  test("html -> mdast -> html is stable for safe content", () => {
    const source =
      '<h2>Title</h2><p>Hello <strong>world</strong> and <a href="https://example.com">link</a>.</p><ul><li>one</li><li>two</li></ul>';
    const first = stringifyHtml(parseHtml(source));
    const second = stringifyHtml(parseHtml(first));
    expect(second).toBe(first);
  });
});

describe("conversion warnings", () => {
  test("known documents emit no conversion warnings", () => {
    const warnings: ConversionWarning[] = [];
    const { resolved, schema } = createStarterSchema();
    const root = parseMarkdown("Known paragraph");
    const doc = mdastToProseMirror(root, schema, resolved.converterTables, {
      onWarn: (warning) => warnings.push(warning),
    });
    proseMirrorToMdast(doc, schema, resolved.converterTables, {
      onWarn: (warning) => warnings.push(warning),
    });
    expect(warnings).toEqual([]);
  });
});
