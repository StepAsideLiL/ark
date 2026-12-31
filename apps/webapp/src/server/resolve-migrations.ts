import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Locate the @ark/shape migrations in development or inside a compiled executable. */
export function resolveShapeMigrationsFolder(): string {
  const candidates = [
    join(import.meta.dir, "drizzle"),
    join(import.meta.dir, "..", "drizzle"),
    fileURLToPath(new URL("../../../../packages/shape/drizzle", import.meta.url)),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[candidates.length - 1] as string;
}
