import tailwindPlugin from "bun-plugin-tailwind";
import { rmSync } from "node:fs";
import { join } from "node:path";

const appDir = import.meta.dir;
const outdir = join(appDir, "dist");
rmSync(outdir, { recursive: true, force: true });

const outfile = join(outdir, process.platform === "win32" ? "ark.exe" : "ark");

const result = await Bun.build({
  entrypoints: [join(appDir, "src/cli.ts")],
  target: "bun",
  minify: true,
  plugins: [tailwindPlugin],
  compile: {
    outfile,
    assets: [join(appDir, "../../packages/shape/drizzle")],
  },
});

if (!result.success) {
  throw new AggregateError(result.logs, "Failed to build the webapp executable.");
}

process.stdout.write(`Built ${outfile}\n`);
