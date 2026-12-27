import { describe, expect, test } from "bun:test";

import {
  coerceDraftFields,
  draftToShapeInput,
  emptyFieldDraft,
  emptyShapeDraft,
  initialNoteValues,
  parseOptionsText,
} from "../src/shape-demo";

describe("shape demo helpers", () => {
  test("parses option text with separators", () => {
    expect(parseOptionsText("scifi=Sci-Fi, essay: Essay\nreading")).toEqual([
      { key: "scifi", label: "Sci-Fi" },
      { key: "essay", label: "Essay" },
      { key: "reading", label: "reading" },
    ]);
    expect(parseOptionsText("   ")).toEqual([]);
  });

  test("builds shape input from drafts", () => {
    const draft = emptyShapeDraft();
    draft.key = "book";
    draft.label = "Book";
    draft.fields = [
      { ...emptyFieldDraft("text"), key: "isbn", label: "ISBN", required: true },
      {
        ...emptyFieldDraft("select"),
        key: "status",
        label: "Status",
        optionsText: "reading=Reading, finished=Finished",
      },
    ];
    expect(draftToShapeInput(draft)).toEqual({
      key: "book",
      label: "Book",
      fields: [
        { key: "isbn", label: "ISBN", kind: "text", required: true },
        {
          key: "status",
          label: "Status",
          kind: "select",
          required: false,
          options: [
            { key: "reading", label: "Reading" },
            { key: "finished", label: "Finished" },
          ],
        },
      ],
    });
  });

  test("creates defaults and coerces field values", () => {
    const shape = {
      key: "book",
      label: "Book",
      builtIn: false,
      createdAt: "now",
      updatedAt: "now",
      fields: [
        { key: "isbn", label: "ISBN", kind: "text" as const, required: true },
        { key: "pages", label: "Pages", kind: "number" as const, required: false },
        {
          key: "read",
          label: "Read",
          kind: "boolean" as const,
          required: false,
          defaultValue: false,
        },
        {
          key: "genres",
          label: "Genres",
          kind: "multiSelect" as const,
          required: false,
          options: [
            { key: "scifi", label: "Sci-Fi" },
            { key: "essay", label: "Essay" },
          ],
        },
      ],
    };
    const initial = initialNoteValues(shape);
    expect(initial).toEqual({ isbn: "", pages: "", read: false, genres: [] });
    expect(
      coerceDraftFields(shape, { isbn: "123", pages: "412", read: true, genres: ["scifi"] }),
    ).toEqual({ isbn: "123", pages: 412, read: true, genres: ["scifi"] });
    expect(() => coerceDraftFields(shape, { isbn: "123", pages: "many" })).toThrow(
      "Pages must be a finite number",
    );
  });
});
