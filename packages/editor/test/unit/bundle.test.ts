import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const packageDir = resolve(import.meta.dir, "..", "..");
const srcDir = join(packageDir, "src");
const distDir = join(packageDir, "dist");

function listTsFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listTsFiles(path));
    } else if (entry.name.endsWith(".ts")) {
      files.push(path);
    }
  }
  return files;
}

const RUNTIME_IMPORT =
  /^\s*import\s+(?!type\b).*from\s+["'](prosemirror-[^"']+|@codemirror\/[^"']+)["']/;
const RUNTIME_SIDE_EFFECT_IMPORT = /^\s*import\s+["'](prosemirror-[^"']+|@codemirror\/[^"']+)["']/;

describe("bundle isolation", () => {
  test("src/core has no runtime ProseMirror or CodeMirror imports", () => {
    const coreFiles = listTsFiles(join(srcDir, "core"));
    for (const file of coreFiles) {
      const source = readFileSync(file, "utf8");
      for (const line of source.split("\n")) {
        expect(line).not.toMatch(RUNTIME_IMPORT);
        expect(line).not.toMatch(RUNTIME_SIDE_EFFECT_IMPORT);
      }
    }
  });

  test("dist/index.js core graph contains no CodeMirror imports", () => {
    const build = Bun.spawnSync({
      cmd: [process.execPath, "x", "tsc", "-p", "tsconfig.build.json"],
      cwd: packageDir,
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(build.exitCode).toBe(0);

    const visited = new Set<string>();
    const queue = [join(distDir, "index.js")];
    const contents: Array<{ file: string; source: string }> = [];

    while (queue.length > 0) {
      const file = queue.shift();
      if (!file || visited.has(file)) {
        continue;
      }
      visited.add(file);
      const source = readFileSync(file, "utf8");
      contents.push({ file, source });
      const importPattern = /(?:from\s+|import\s*\(\s*)["'](\.[^"']+)["']/g;
      for (const match of source.matchAll(importPattern)) {
        const specifier = match[1];
        if (!specifier) {
          continue;
        }
        const target = resolve(dirname(file), specifier);
        if (target.startsWith(join(distDir, "code"))) {
          continue;
        }
        if (target.startsWith(distDir) && statSync(target).isFile()) {
          queue.push(target);
        }
      }
    }

    for (const { source } of contents) {
      expect(source).not.toContain("@codemirror/");
      expect(source).not.toMatch(/from\s+["'][^"']*\/code\//);
    }
    const indexSource = readFileSync(join(distDir, "index.js"), "utf8");
    expect(indexSource).not.toContain("@codemirror");
  });
});
