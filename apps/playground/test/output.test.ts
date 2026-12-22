import { describe, expect, test } from "bun:test";

import { formatMdast } from "../src/output";

describe("formatMdast", () => {
  test("pretty-prints an mdast root", () => {
    const formatted = formatMdast({
      type: "root",
      children: [{ type: "paragraph", children: [{ type: "text", value: "hi" }] }],
    });
    expect(formatted).toContain('"type": "root"');
    expect(formatted).toContain('"value": "hi"');
    expect(formatted.split("\n").length).toBeGreaterThan(1);
  });
});
