#!/usr/bin/env bun
/**
 * Quick validation for skills.
 */

import { resolve } from "node:path";

const ALLOWED_PROPERTIES = new Set(["name", "description", "license", "allowed-tools", "metadata"]);

function typeName(value: unknown): string {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  return typeof value;
}

/** Basic validation of a skill directory. */
export async function validateSkill(skillPath: string): Promise<[boolean, string]> {
  const skillMd = Bun.file(resolve(skillPath, "SKILL.md"));
  if (!(await skillMd.exists())) {
    return [false, "SKILL.md not found"];
  }

  const content = await skillMd.text();
  if (!content.startsWith("---")) {
    return [false, "No YAML frontmatter found"];
  }

  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  if (!match) {
    return [false, "Invalid frontmatter format"];
  }

  const frontmatterText = match[1] ?? "";
  let parsed: unknown;
  try {
    parsed = Bun.YAML.parse(frontmatterText);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [false, `Invalid YAML in frontmatter: ${message}`];
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return [false, "Frontmatter must be a YAML dictionary"];
  }
  const frontmatter = parsed as Record<string, unknown>;

  const unexpectedKeys = Object.keys(frontmatter)
    .filter((key) => !ALLOWED_PROPERTIES.has(key))
    .toSorted();
  if (unexpectedKeys.length > 0) {
    const allowed = [...ALLOWED_PROPERTIES].toSorted().join(", ");
    return [
      false,
      `Unexpected key(s) in SKILL.md frontmatter: ${unexpectedKeys.join(", ")}. Allowed properties are: ${allowed}`,
    ];
  }

  if (!("name" in frontmatter)) {
    return [false, "Missing 'name' in frontmatter"];
  }
  if (!("description" in frontmatter)) {
    return [false, "Missing 'description' in frontmatter"];
  }

  const rawName = frontmatter.name;
  if (typeof rawName !== "string") {
    return [false, `Name must be a string, got ${typeName(rawName)}`];
  }
  const name = rawName.trim();
  if (name) {
    if (!/^[a-z0-9-]+$/.test(name)) {
      return [
        false,
        `Name '${name}' should be hyphen-case (lowercase letters, digits, and hyphens only)`,
      ];
    }
    if (name.startsWith("-") || name.endsWith("-") || name.includes("--")) {
      return [false, `Name '${name}' cannot start/end with hyphen or contain consecutive hyphens`];
    }
    if (name.length > 64) {
      return [false, `Name is too long (${name.length} characters). Maximum is 64 characters.`];
    }
  }

  const rawDescription = frontmatter.description;
  if (typeof rawDescription !== "string") {
    return [false, `Description must be a string, got ${typeName(rawDescription)}`];
  }
  const description = rawDescription.trim();
  if (description) {
    if (description.includes("<") || description.includes(">")) {
      return [false, "Description cannot contain angle brackets (< or >)"];
    }
    if (description.length > 1024) {
      return [
        false,
        `Description is too long (${description.length} characters). Maximum is 1024 characters.`,
      ];
    }
  }

  return [true, "Skill is valid!"];
}

if (import.meta.main) {
  const skillPath = process.argv[2];
  if (process.argv.length !== 3 || !skillPath) {
    console.log("Usage: bun scripts/quick_validate.ts <skill_directory>");
    process.exit(1);
  }

  const [valid, message] = await validateSkill(skillPath);
  console.log(message);
  process.exit(valid ? 0 : 1);
}
