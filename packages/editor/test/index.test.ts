import { expect, test } from "bun:test";

import { createEditor, Editor, parseMarkdown, RichSurface } from "../src/index.ts";

test("core entry point exports the public host and converter API", () => {
  expect(typeof createEditor).toBe("function");
  expect(typeof Editor).toBe("function");
  expect(typeof RichSurface).toBe("function");
  expect(typeof parseMarkdown).toBe("function");
});
