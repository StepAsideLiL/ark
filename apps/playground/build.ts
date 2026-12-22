import tailwindPlugin from "bun-plugin-tailwind";
import { rmSync } from "node:fs";
import { join } from "node:path";

const appDir = import.meta.dir;
const outdir = join(appDir, "dist");
rmSync(outdir, { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: [join(appDir, "index.html")],
  outdir,
  minify: true,
  plugins: [tailwindPlugin],
});

if (!result.success) {
  throw new AggregateError(result.logs, "Failed to build the playground.");
}
