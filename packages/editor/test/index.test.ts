import { describe, expect, test } from "bun:test";

import { hello } from "../src/index.ts";

describe("hello", () => {
  test("greets the given name", () => {
    expect(hello("ARK")).toBe("Hello, ARK!");
  });

  test("greets the world by default", () => {
    expect(hello()).toBe("Hello, world!");
  });
});
