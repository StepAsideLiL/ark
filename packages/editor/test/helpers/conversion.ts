import type { Root } from "mdast";

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Schema } from "prosemirror-model";

import { resolveExtensions } from "../../src/core/extensionResolver.ts";
import { starterKit } from "../../src/extensions/index.ts";

export interface FixtureFile {
  name: string;
  source: string;
}

const fixturesDir = join(import.meta.dir, "..", "fixtures");

export function loadMarkdownFixtures(): FixtureFile[] {
  return readdirSync(fixturesDir)
    .filter((name) => name.endsWith(".md"))
    .toSorted()
    .map((name) => ({
      name,
      source: readFileSync(join(fixturesDir, name), "utf8").replaceAll("\r\n", "\n"),
    }));
}

export function createStarterSchema() {
  const resolved = resolveExtensions(starterKit());
  return {
    resolved,
    schema: new Schema(resolved.schemaSpec),
  };
}

export const emptyRoot: Root = { type: "root", children: [] };
