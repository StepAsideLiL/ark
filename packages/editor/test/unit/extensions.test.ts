import type { ToMdastNodeConverter } from "../../src/core/converters.ts";

import { describe, expect, test } from "bun:test";

import { defineExtension } from "../../src/core/extension.ts";
import { ExtensionResolutionError, resolveExtensions } from "../../src/core/extensionResolver.ts";

function simpleConverter(mdastType: string): ToMdastNodeConverter {
  return {
    mdastType,
    convert: () => ({ type: "paragraph", children: [] }),
  };
}

describe("resolveExtensions", () => {
  test("orders deterministically by priority then name", () => {
    const resolved = resolveExtensions([
      defineExtension({ name: "alpha" }),
      defineExtension({ name: "zeta", priority: 10 }),
      defineExtension({ name: "beta", priority: 10 }),
      defineExtension({ name: "middle" }),
    ]);

    expect(resolved.extensions.map((extension) => extension.name)).toEqual([
      "beta",
      "zeta",
      "alpha",
      "middle",
    ]);
  });

  test("rejects duplicate extension names", () => {
    expect(() =>
      resolveExtensions([defineExtension({ name: "same" }), defineExtension({ name: "same" })]),
    ).toThrowError(ExtensionResolutionError);

    try {
      resolveExtensions([defineExtension({ name: "same" }), defineExtension({ name: "same" })]);
    } catch (error) {
      expect(error).toBeInstanceOf(ExtensionResolutionError);
      expect((error as ExtensionResolutionError).code).toBe("duplicate-name");
      expect((error as Error).message).toContain('Duplicate extension name "same"');
    }
  });

  test("rejects missing dependencies", () => {
    try {
      resolveExtensions([defineExtension({ name: "child", dependencies: ["missing"] })]);
      throw new Error("expected resolution to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ExtensionResolutionError);
      expect((error as ExtensionResolutionError).code).toBe("missing-dependency");
      expect((error as Error).message).toContain('missing extension "missing"');
    }
  });

  test("accepts resolved dependencies", () => {
    const resolved = resolveExtensions([
      defineExtension({ name: "base" }),
      defineExtension({ name: "child", dependencies: ["base"] }),
    ]);
    expect(resolved.extensions.map((extension) => extension.name)).toEqual(["base", "child"]);
  });

  test("merges converter tables and separates mark converters", () => {
    const first = defineExtension({
      name: "first",
      nodes: { thing: {} },
      toMdast: {
        thing: simpleConverter("thing"),
        strong: {
          kind: "mark",
          mdastType: "strong",
          wrap: (children) => ({ type: "strong", children: children as never[] }),
        },
      },
      fromMdast: {
        thing: { kind: "node", pmType: "thing", content: "none" },
      },
    });
    const second = defineExtension({
      name: "second",
      marks: { em: {} },
      toMdast: {
        em: {
          kind: "mark",
          mdastType: "emphasis",
          wrap: (children) => ({ type: "emphasis", children: children as never[] }),
        },
      },
      fromMdast: {
        emphasis: { kind: "mark", markType: "em" },
      },
    });

    const resolved = resolveExtensions([first, second]);
    expect(Object.keys(resolved.schemaSpec.nodes)).toEqual(["thing"]);
    expect(Object.keys(resolved.schemaSpec.marks)).toEqual(["em"]);
    expect(Object.keys(resolved.toMdastNodes)).toEqual(["thing"]);
    expect(Object.keys(resolved.toMdastMarks).toSorted()).toEqual(["em", "strong"]);
    expect(Object.keys(resolved.fromMdast).toSorted()).toEqual(["emphasis", "thing"]);
  });

  test("detects node, mark, converter, command and node view conflicts", () => {
    const cases: Array<{
      code: string;
      extensions: ReturnType<typeof defineExtension>[];
    }> = [
      {
        code: "duplicate-node",
        extensions: [
          defineExtension({ name: "a", nodes: { thing: {} } }),
          defineExtension({ name: "b", nodes: { thing: {} } }),
        ],
      },
      {
        code: "duplicate-mark",
        extensions: [
          defineExtension({ name: "a", marks: { strong: {} } }),
          defineExtension({ name: "b", marks: { strong: {} } }),
        ],
      },
      {
        code: "duplicate-converter",
        extensions: [
          defineExtension({ name: "a", toMdast: { thing: simpleConverter("thing") } }),
          defineExtension({ name: "b", toMdast: { thing: simpleConverter("thing") } }),
        ],
      },
      {
        code: "duplicate-converter",
        extensions: [
          defineExtension({
            name: "a",
            fromMdast: { thing: { kind: "node", pmType: "thing", content: "none" } },
          }),
          defineExtension({
            name: "b",
            fromMdast: { thing: { kind: "node", pmType: "thing", content: "none" } },
          }),
        ],
      },
      {
        code: "duplicate-command",
        extensions: [
          defineExtension({ name: "a", commands: { save: () => () => true } }),
          defineExtension({ name: "b", commands: { save: () => () => true } }),
        ],
      },
      {
        code: "duplicate-node-view",
        extensions: [
          defineExtension({
            name: "a",
            nodeViews: { thing: () => ({ dom: document.createElement("div") }) as never },
          }),
          defineExtension({
            name: "b",
            nodeViews: { thing: () => ({ dom: document.createElement("div") }) as never },
          }),
        ],
      },
    ];

    for (const testCase of cases) {
      try {
        resolveExtensions(testCase.extensions);
        throw new Error(`expected ${testCase.code}`);
      } catch (error) {
        expect(error).toBeInstanceOf(ExtensionResolutionError);
        expect((error as ExtensionResolutionError).code).toBe(testCase.code as never);
      }
    }
  });

  test("validates extension names and self dependencies", () => {
    expect(() => defineExtension({ name: "   " })).toThrow();
    expect(() => defineExtension({ name: "self", dependencies: ["self"] })).toThrow();
  });
});
