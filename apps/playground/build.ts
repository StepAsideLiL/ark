import tailwindPlugin from "bun-plugin-tailwind";
import { cpSync, rmSync } from "node:fs";
import { join } from "node:path";

const appDir = import.meta.dir;
const outdir = join(appDir, "dist");
rmSync(outdir, { recursive: true, force: true });

// Bundle the fullstack server; Bun embeds the processed index.html manifest and
// its client JS/CSS assets so `bun dist/server.js` serves SSR with no runtime bundling.
const result = await Bun.build({
  entrypoints: [join(appDir, "server.ts")],
  outdir,
  target: "bun",
  minify: true,
  plugins: [tailwindPlugin],
});

if (!result.success) {
  throw new AggregateError(result.logs, "Failed to build the playground.");
}

// @ark/shape reads SQL migrations from disk; ship them next to the bundled server.
cpSync(join(appDir, "../../packages/shape/drizzle"), join(outdir, "drizzle"), {
  recursive: true,
});
