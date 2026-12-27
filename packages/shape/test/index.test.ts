import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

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

  test("accepts an explicit migrations folder for bundled servers", () => {
    const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));
    const store = openShapeStore({ file: ":memory:", migrationsFolder });
    try {
      expect(store.listShapes().map((shape) => shape.key)).toEqual(["note"]);
    } finally {
      store.close();
    }
  });
});
