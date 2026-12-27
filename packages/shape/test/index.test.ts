import { describe, expect, test } from "bun:test";

import { openShapeStore } from "../src/index.ts";

describe("openShapeStore", () => {
  test("seeds the built-in note shape", () => {
    const store = openShapeStore({ file: ":memory:" });
    try {
      const shape = store.getShape("note");
      expect(shape.key).toBe("note");
      expect(shape.builtIn).toBe(true);
      expect(shape.fields).toEqual([]);
    } finally {
      store.close();
    }
  });
});
