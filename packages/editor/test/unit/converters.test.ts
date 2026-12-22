import type { ConversionWarning } from "../../src/core/types.ts";
import type { Root } from "mdast";

import { describe, expect, test } from "bun:test";

import { mdastToProseMirror, proseMirrorToMdast } from "../../src/convert/index.ts";
import { createStarterSchema } from "../helpers/conversion.ts";

describe("mdast to ProseMirror conversion rules", () => {
  test("merges adjacent text with identical marks and never emits empty text", () => {
    const { resolved, schema } = createStarterSchema();
    const root: Root = {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            { type: "text", value: "hello " },
            { type: "text", value: "" },
            {
              type: "strong",
              children: [
                { type: "text", value: "bold" },
                { type: "text", value: "ed" },
              ],
            },
            {
              type: "strong",
              children: [{ type: "text", value: " again" }],
            },
          ],
        },
      ],
    };

    const doc = mdastToProseMirror(root, schema, resolved.converterTables);
    const paragraph = doc.child(0);
    expect(paragraph.childCount).toBe(2);
    expect(paragraph.child(0).text).toBe("hello ");
    expect(paragraph.child(1).text).toBe("bolded again");
    expect(paragraph.child(1).marks.map((mark) => mark.type.name)).toEqual(["strong"]);

    let sawEmptyText = false;
    doc.descendants((node) => {
      if (node.isText && (node.text?.length ?? 0) === 0) {
        sawEmptyText = true;
      }
    });
    expect(sawEmptyText).toBe(false);

    const back = proseMirrorToMdast(doc, schema, resolved.converterTables);
    const paragraphBack = back.children[0];
    expect(paragraphBack?.type).toBe("paragraph");
    if (paragraphBack?.type === "paragraph") {
      expect(paragraphBack.children).toEqual([
        { type: "text", value: "hello " },
        {
          type: "strong",
          children: [{ type: "text", value: "bolded again" }],
        },
      ]);
    }
  });

  test("preserves unknown mdast nodes in unknown_block and unknown_inline", () => {
    const { resolved, schema } = createStarterSchema();
    const warnings: ConversionWarning[] = [];
    const unknownBlock = {
      type: "customBlock",
      payload: { nested: [1, 2, 3] },
    } as unknown as Root["children"][number];
    const unknownInline = {
      type: "customInline",
      value: "mystery",
    } as unknown as never;
    const root: Root = {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [{ type: "text", value: "before " }, unknownInline],
        },
        unknownBlock,
        { type: "paragraph", children: [{ type: "text", value: "after" }] },
      ],
    };

    const doc = mdastToProseMirror(root, schema, resolved.converterTables, {
      onWarn: (warning) => warnings.push(warning),
    });
    expect(doc.childCount).toBe(3);
    expect(doc.child(0).child(1).type.name).toBe("unknown_inline");
    expect(doc.child(1).type.name).toBe("unknown_block");
    expect(doc.child(1).attrs.mdast).toEqual(unknownBlock);
    expect(warnings.filter((warning) => warning.code === "unknown-mdast-node")).toHaveLength(2);

    const back = proseMirrorToMdast(doc, schema, resolved.converterTables);
    expect(back.children[0]).toEqual({
      type: "paragraph",
      children: [{ type: "text", value: "before " }, unknownInline],
    });
    expect(back.children[1]).toEqual(unknownBlock);
    expect(back.children[2]).toEqual({
      type: "paragraph",
      children: [{ type: "text", value: "after" }],
    });
  });

  test("keeps nested list and blockquote structure", () => {
    const { resolved, schema } = createStarterSchema();
    const root: Root = {
      type: "root",
      children: [
        {
          type: "blockquote",
          children: [
            {
              type: "list",
              ordered: false,
              start: null,
              spread: false,
              children: [
                {
                  type: "listItem",
                  spread: false,
                  checked: null,
                  children: [
                    {
                      type: "paragraph",
                      children: [{ type: "text", value: "quoted item" }],
                    },
                    {
                      type: "blockquote",
                      children: [
                        {
                          type: "paragraph",
                          children: [{ type: "text", value: "deep" }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const doc = mdastToProseMirror(root, schema, resolved.converterTables);
    expect(doc.child(0).type.name).toBe("blockquote");
    expect(doc.child(0).child(0).type.name).toBe("bullet_list");
    expect(doc.child(0).child(0).child(0).type.name).toBe("list_item");
    expect(doc.child(0).child(0).child(0).child(1).type.name).toBe("blockquote");

    const back = proseMirrorToMdast(doc, schema, resolved.converterTables);
    expect(back).toEqual(root);
  });
});
