#!/usr/bin/env bun
/**
 * Scaffold a new workspace package under packages/.
 *
 * Usage:
 *   bun .opencode/scripts/create-package.ts <package-name> <package-description>
 *
 * Examples:
 *   bun .opencode/scripts/create-package.ts logger "Shared logging utilities"
 *   bun .opencode/scripts/create-package.ts @acme/logger "Shared logging utilities"
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const rootDir = join(import.meta.dir, "..", "..");
const packagesDir = join(rootDir, "packages");

function fail(message: string): never {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function writeFile(filePath: string, content: string): void {
  mkdirSync(join(filePath, ".."), { recursive: true });
  writeFileSync(filePath, content.endsWith("\n") ? content : `${content}\n`, "utf8");
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function run(cmd: string[], label: string): void {
  const result = Bun.spawnSync({ cmd, cwd: rootDir, stdout: "inherit", stderr: "inherit" });
  if (result.exitCode !== 0) {
    fail(`${label} failed with exit code ${result.exitCode ?? "unknown"}`);
  }
}

const cliArgs = process.argv.slice(2);
const rawName = cliArgs[0]?.trim() ?? "";
const description = cliArgs.slice(1).join(" ").replace(/\s+/g, " ").trim();

if (!rawName || !description) {
  console.error(
    "Usage: bun .opencode/scripts/create-package.ts <package-name> <package-description>",
  );
  console.error(
    'Example: bun .opencode/scripts/create-package.ts logger "Shared logging utilities"',
  );
  process.exit(1);
}

const rootPackage = (await Bun.file(join(rootDir, "package.json")).json()) as { name?: string };
const defaultScope = (rootPackage.name ?? "ark").replace(/^@/, "").split("/")[0] ?? "ark";
const segmentPattern = /^[a-z][a-z0-9-]*$/;

function parsePackageName(input: string): { packageName: string; dirName: string } {
  if (input.startsWith("@")) {
    const match = /^@([a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)$/.exec(input);
    const scope = match?.[1];
    const name = match?.[2];
    if (!scope || !name) {
      fail(`Invalid package name "${input}". Use kebab-case, e.g. "logger" or "@scope/logger".`);
    }
    return { packageName: `@${scope}/${name}`, dirName: name };
  }

  if (!segmentPattern.test(input)) {
    fail(`Invalid package name "${input}". Use kebab-case, e.g. "logger" or "@scope/logger".`);
  }

  return { packageName: `@${defaultScope}/${input}`, dirName: input };
}

const { packageName, dirName } = parsePackageName(rawName);
const packageDir = join(packagesDir, dirName);
const packagePath = `packages/${dirName}`;

if (existsSync(packageDir)) {
  fail(`${packagePath} already exists. Choose another name or edit the existing package.`);
}

// Keep the description safe to embed in a block comment.
const safeDescription = description.replaceAll("*/", "* /");

const packageJson = {
  name: packageName,
  version: "0.0.0",
  private: true,
  description,
  type: "module",
  exports: {
    ".": "./src/index.ts",
  },
  scripts: {
    build: "tsc -p tsconfig.build.json",
    lint: "oxlint --fix && oxfmt --write && oxlint && oxfmt --check",
    test: "bun test",
    typecheck: "tsc --noEmit -p tsconfig.json",
  },
  devDependencies: {
    "@types/bun": "catalog:testing",
    oxfmt: "catalog:",
    oxlint: "catalog:",
    typescript: "catalog:",
  },
};

const tsconfigJson = {
  extends: "../../tsconfig.base.json",
  compilerOptions: {
    types: ["bun"],
  },
  include: ["src", "test", "oxlint.config.ts", "oxfmt.config.ts"],
};

const tsconfigBuildJson = {
  extends: "./tsconfig.json",
  compilerOptions: {
    noEmit: false,
    rootDir: "src",
    outDir: "dist",
    declaration: true,
    declarationMap: true,
    sourceMap: true,
  },
  include: ["src"],
  exclude: ["test"],
};

const indexTs = `/**
 * ${safeDescription}
 *
 * @module ${packageName}
 */

export function hello(name = "world"): string {
  return \`Hello, \${name}!\`;
}
`;

const indexTestTs = `import { describe, expect, test } from "bun:test";

import { hello } from "../src/index.ts";

describe("hello", () => {
  test("greets the given name", () => {
    expect(hello("ARK")).toBe("Hello, ARK!");
  });

  test("greets the world by default", () => {
    expect(hello()).toBe("Hello, world!");
  });
});
`;

const oxlintConfigTs = `import { defineConfig } from "oxlint";

import baseConfig from "../../oxlint.config.ts";

export default defineConfig({
  ...baseConfig,
});
`;

const oxfmtConfigTs = `import { defineConfig } from "oxfmt";

import baseConfig from "../../oxfmt.config.ts";

export default defineConfig({
  ...baseConfig,
});
`;

const agentsMd = `# AGENTS.md

## Commands

- Typecheck: \`bun run typecheck\` · from repo root: \`bun run --filter ${packageName} typecheck\`
- Lint and format: \`bun run lint\` · from repo root: \`bun run --filter ${packageName} lint\`
- Test: \`bun run test\` · from repo root: \`bun run --filter ${packageName} test\`
- Build: \`bun run build\` · from repo root: \`bun run --filter ${packageName} build\`
- Unified check from repo root: \`bun run check\`

## Layout

- \`src/index.ts\` is the public entry point; everything exported here is public API
- \`src/\` holds production code only; \`test/*.test.ts\` holds Bun tests (\`bun:test\`)
- \`docs/architecture.md\` explains this package's design and public API
- \`tsconfig.json\` typechecks the package; \`tsconfig.build.json\` emits \`dist/\`
- \`oxlint.config.ts\` and \`oxfmt.config.ts\` extend the shared root configs
- Shared dependency versions come from the Bun catalogs in the root \`package.json\`

## Rules

- Import other workspace packages only through their public entry point
- Dependencies flow apps → packages; this package must not import from \`apps/*\`
- Use \`catalog:\` versions for shared dependencies; ask before adding new dependencies or catalog entries
- Never create new packages or apps without an explicit user message or command
- Put tests in \`test/*.test.ts\`, never in \`src/\`
- Don't edit \`dist/\`, \`node_modules/\` or other generated files; change \`src/\` instead
- Keep this \`AGENTS.md\` to the \`Commands\`, \`Layout\` and \`Rules\` sections
- Update \`README.md\` and \`docs/architecture.md\` when the public API changes
- Run \`bun run check\` from the repo root before finishing
- See \`docs/architecture.md\` for design decisions and the root \`docs/workflow.md\` for workflows
`;

const readmeMd = `# ${packageName}

${description}

## Usage

\`\`\`ts
import { hello } from "${packageName}";

hello("ARK");
\`\`\`

## Scripts

| Script           | Description                                         |
| ---------------- | --------------------------------------------------- |
| \`bun run typecheck\` | Typecheck the package with TypeScript             |
| \`bun run lint\`      | Lint with Oxlint and format with Oxfmt            |
| \`bun run test\`      | Run the Bun test suite                            |
| \`bun run build\`     | Emit JavaScript and declarations to \`dist/\`       |

## Documentation

See [\`docs/architecture.md\`](./docs/architecture.md) for the package design.
`;

const architectureMd = `# ${packageName} architecture

${description}

## Purpose

Describe what this package is responsible for and what belongs elsewhere.

## Public API

The public entry point is \`src/index.ts\`, exposed through the \`exports\` field in \`package.json\`:

\`\`\`json
{
  "exports": {
    ".": "./src/index.ts"
  }
}
\`\`\`

Consumers import only \`${packageName}\`; deep imports into \`src/\` are not part of the API.

## Structure

- \`src/index.ts\` — public entry point (replace the placeholder \`hello\` function)
- \`src/\` — production code only
- \`test/index.test.ts\` — Bun tests
- \`docs/\` — package documentation
- \`tsconfig.build.json\` — emits \`dist/\` from \`src/\` when running \`bun run build\`

## Design decisions

- Exports TypeScript source directly so Bun and TypeScript consume \`src/index.ts\` without a build step.
- \`build\` emits \`dist/\` for packaging and verification, but workspace consumers never import from \`dist/\`.
- Tests live in \`test/\`, separate from production code in \`src/\`; \`tsconfig.json\` typechecks both, while \`tsconfig.build.json\` compiles only \`src/\`.
- Tests use Bun's built-in test runner; no test framework dependency is required.
- Tooling versions come from the root Bun catalogs (\`catalog:\` and \`catalog:testing\`).
- \`oxlint.config.ts\` and \`oxfmt.config.ts\` spread the root configs so package rules stay in sync with the monorepo.
`;

const files: Array<[string, string]> = [
  ["AGENTS.md", agentsMd],
  ["package.json", json(packageJson)],
  ["oxlint.config.ts", oxlintConfigTs],
  ["oxfmt.config.ts", oxfmtConfigTs],
  ["README.md", readmeMd],
  ["tsconfig.json", json(tsconfigJson)],
  ["tsconfig.build.json", json(tsconfigBuildJson)],
  ["docs/architecture.md", architectureMd],
  ["src/index.ts", indexTs],
  ["test/index.test.ts", indexTestTs],
];

for (const [relativePath, content] of files) {
  writeFile(join(packageDir, relativePath), content);
}

// Format the generated files with the repository's Oxfmt setup.
run([process.execPath, "x", "oxfmt", "--write", relative(rootDir, packageDir)], "Oxfmt");

// Register the new workspace and update bun.lock.
run([process.execPath, "install"], "bun install");

console.log(`\nCreated ${packageName} in ${packagePath}/:\n`);
for (const [relativePath] of files) {
  console.log(`  ${packagePath}/${relativePath}`);
}
console.log(`\nNext steps:`);
console.log(
  `  1. Implement the package in ${packagePath}/src/index.ts and update its tests in ${packagePath}/test/ and docs.`,
);
console.log(`  2. Run "bun run check" from the repository root.`);
