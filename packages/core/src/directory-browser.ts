import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";

import {
  DirectoryUnavailableError,
  WorkspaceConflictError,
  WorkspaceValidationError,
} from "./errors.ts";

export interface DirectoryListing {
  current: string;
  parent: string | null;
  directories: Array<{ name: string; path: string }>;
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/** Validate a value that will become a single directory name. */
export function validateDirectoryName(rawName: string): string {
  const name = rawName.trim();
  if (name.length === 0) {
    throw new WorkspaceValidationError("Directory name is required.");
  }
  if (
    name === "." ||
    name === ".." ||
    /[/\\\0]/.test(name) ||
    /[<>:"|?*]/.test(name) ||
    name.endsWith(".") ||
    name.endsWith(" ") ||
    WINDOWS_RESERVED.test(name)
  ) {
    throw new WorkspaceValidationError(
      `"${rawName}" is not a valid directory name. Avoid path separators and reserved characters.`,
    );
  }
  return name;
}

export function browseDirectories(defaultDir: string, directory?: string): DirectoryListing {
  const current = directory === undefined ? resolve(defaultDir) : resolve(directory);
  if (!isAbsolute(current)) {
    throw new DirectoryUnavailableError("Directory path must be absolute.");
  }
  try {
    if (!statSync(current).isDirectory()) {
      throw new DirectoryUnavailableError(`"${current}" is not a directory.`);
    }
    const directories = readdirSync(current, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({ name: entry.name, path: join(current, entry.name) }))
      .toSorted((left, right) =>
        left.name.localeCompare(right.name, undefined, { sensitivity: "base" }),
      );
    const parent = dirname(current);
    return { current, parent: parent === current ? null : parent, directories };
  } catch (error) {
    if (error instanceof DirectoryUnavailableError) {
      throw error;
    }
    throw new DirectoryUnavailableError(
      `Could not read directory "${current}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export function createSubdirectory(parent: string, rawName: string): string {
  if (!isAbsolute(parent)) {
    throw new WorkspaceValidationError("Parent directory must be absolute.");
  }
  if (!existsSync(parent) || !statSync(parent).isDirectory()) {
    throw new DirectoryUnavailableError(`Parent directory "${parent}" does not exist.`);
  }
  const name = validateDirectoryName(rawName);
  const target = resolve(parent, name);
  if (dirname(target) !== resolve(parent)) {
    throw new WorkspaceValidationError("Directory name must not contain path separators.");
  }
  if (existsSync(target)) {
    throw new WorkspaceConflictError(`"${target}" already exists.`);
  }
  try {
    mkdirSync(target);
    return target;
  } catch (error) {
    throw new DirectoryUnavailableError(
      `Could not create directory "${target}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
