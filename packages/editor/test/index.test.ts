import { expect, test } from "bun:test";

import * as entry from "../src/index.ts";

test("core entry point exports only the app-facing host API", () => {
  expect(typeof entry.createEditor).toBe("function");
  expect(typeof entry.Editor).toBe("function");
  expect(typeof entry.EditorCommands).toBe("function");
  expect(Object.keys(entry).toSorted()).toEqual(["Editor", "EditorCommands", "createEditor"]);
});
