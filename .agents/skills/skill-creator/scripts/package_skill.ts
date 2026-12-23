#!/usr/bin/env bun
/**
 * Skill Packager - Creates a distributable .skill file of a skill folder.
 *
 * Usage:
 *   bun scripts/package_skill.ts <path/to/skill-folder> [output-directory]
 *
 * Example:
 *   bun scripts/package_skill.ts skills/public/my-skill
 *   bun scripts/package_skill.ts skills/public/my-skill ./dist
 */

import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

import { validateSkill } from "./quick_validate.ts";

function collectFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

/** Package a skill folder into a .skill file. Returns the created path or null. */
export async function packageSkill(
  skillPathInput: string,
  outputDir?: string,
): Promise<string | null> {
  const skillPath = resolve(skillPathInput);

  if (!existsSync(skillPath)) {
    console.log(`❌ Error: Skill folder not found: ${skillPath}`);
    return null;
  }
  if (!statSync(skillPath).isDirectory()) {
    console.log(`❌ Error: Path is not a directory: ${skillPath}`);
    return null;
  }

  const skillMd = Bun.file(join(skillPath, "SKILL.md"));
  if (!(await skillMd.exists())) {
    console.log(`❌ Error: SKILL.md not found in ${skillPath}`);
    return null;
  }

  console.log("🔍 Validating skill...");
  const [valid, message] = await validateSkill(skillPath);
  if (!valid) {
    console.log(`❌ Validation failed: ${message}`);
    console.log("   Please fix the validation errors before packaging.");
    return null;
  }
  console.log(`✅ ${message}\n`);

  const outputPath = outputDir ? resolve(outputDir) : process.cwd();
  if (outputDir) {
    mkdirSync(outputPath, { recursive: true });
  }
  const skillFilename = join(outputPath, `${basename(skillPath)}.skill`);

  try {
    const files: Record<string, Blob> = {};
    const parent = dirname(skillPath);
    for (const filePath of collectFiles(skillPath).toSorted()) {
      const arcname = relative(parent, filePath).split(sep).join("/");
      files[arcname] = Bun.file(filePath);
      console.log(`  Added: ${arcname}`);
    }

    await Bun.Archive.write(skillFilename, files, { format: "zip" });
    console.log(`\n✅ Successfully packaged skill to: ${skillFilename}`);
    return skillFilename;
  } catch (error) {
    const messageText = error instanceof Error ? error.message : String(error);
    console.log(`❌ Error creating .skill file: ${messageText}`);
    return null;
  }
}

if (import.meta.main) {
  const skillPath = process.argv[2];
  const outputDir = process.argv[3];
  if (!skillPath) {
    console.log("Usage: bun scripts/package_skill.ts <path/to/skill-folder> [output-directory]");
    console.log("\nExample:");
    console.log("  bun scripts/package_skill.ts skills/public/my-skill");
    console.log("  bun scripts/package_skill.ts skills/public/my-skill ./dist");
    process.exit(1);
  }

  console.log(`📦 Packaging skill: ${skillPath}`);
  if (outputDir) {
    console.log(`   Output directory: ${outputDir}`);
  }
  console.log();

  const result = await packageSkill(skillPath, outputDir);
  process.exit(result ? 0 : 1);
}
