import { dlopen, FFIType } from "bun:ffi";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import index from "./index.html";
import { createShapeApiHandler } from "./shape-server";
import { createPlaygroundPageHandler, SSR_SHELL_PATH } from "./ssr-server";

const DEFAULT_PORT = 3000;

function readPort(): number {
  const rawPort = process.env.PORT;
  if (!rawPort) {
    return DEFAULT_PORT;
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid PORT "${rawPort}". Expected an integer between 1 and 65535.`);
  }
  return port;
}

function restoreConsoleCtrlHandling(): void {
  if (process.platform !== "win32") {
    return;
  }
  try {
    const kernel32 = dlopen("kernel32.dll", {
      SetConsoleCtrlHandler: {
        args: [FFIType.ptr, FFIType.bool],
        returns: FFIType.bool,
      },
    });
    // Terminal daemons can spawn shells with "ignore Ctrl+C" inherited.
    // Passing a null handler with false restores normal Ctrl+C/Ctrl+Break delivery.
    kernel32.symbols.SetConsoleCtrlHandler(null, false);
  } catch {
    // No attached Windows console; signal and stdin handling still apply.
  }
}

restoreConsoleCtrlHandling();

const isDevelopment = process.env.NODE_ENV !== "production";

// A built server keeps Bun's HTML bundle manifest (server JS/CSS/HTML) and
// Shape migrations next to server.js; resolve those relative paths from there.
if (!isDevelopment && process.cwd() !== import.meta.dir) {
  process.chdir(import.meta.dir);
}

const placeholderPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

function resolveShapeMigrationsFolder(): string {
  const bundled = fileURLToPath(new URL("./drizzle", import.meta.url));
  if (existsSync(bundled)) {
    return bundled;
  }
  return fileURLToPath(new URL("../../packages/shape/drizzle", import.meta.url));
}

const shapeApi = createShapeApiHandler({
  migrationsFolder: resolveShapeMigrationsFolder(),
});

let productionShellHtml: Promise<string> | undefined;

const pageHandler = createPlaygroundPageHandler({
  getShellHtml: async (server) => {
    const loadShell = async (): Promise<string> => {
      const response = await fetch(new URL(SSR_SHELL_PATH, server.url));
      if (!response.ok) {
        throw new Error(`SSR shell request failed with status ${response.status}`);
      }
      return response.text();
    };

    if (isDevelopment) {
      return loadShell();
    }

    productionShellHtml ??= loadShell();
    try {
      return await productionShellHtml;
    } catch (error) {
      productionShellHtml = undefined;
      throw error;
    }
  },
});

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: readPort(),
  development: isDevelopment ? { hmr: true, console: true } : false,
  routes: {
    // Bun processes this HTML shell with its bundler (dev asset URLs and HMR in
    // development, a prebuilt manifest in production). SSR splices React markup
    // into its #root container before returning the response.
    [SSR_SHELL_PATH]: index,
    "/api/shape/*": shapeApi,
    // SSR page handler; unknown paths still render the not-found page and hydrate.
    "/*": pageHandler,
    "/favicon.ico": () => new Response(null, { status: 204 }),
    // Relative image used by the starter markdown fixtures in the playground.
    "/logo.png": () => new Response(placeholderPng, { headers: { "Content-Type": "image/png" } }),
  },
});

const stdin = process.stdin;
let rawModeEnabled = false;
let rawModeWasEnabled = false;

let stopping = false;
let parentWatch: ReturnType<typeof setInterval> | undefined;

function stop(): void {
  if (stopping) {
    return;
  }
  stopping = true;
  if (parentWatch) {
    clearInterval(parentWatch);
  }
  if (rawModeEnabled) {
    stdin.setRawMode(rawModeWasEnabled);
  }
  void server.stop(true);
  process.exit(0);
}

function watchParentProcess(): void {
  const parentPid = process.ppid;
  if (!parentPid || parentPid <= 0) {
    return;
  }
  parentWatch = setInterval(() => {
    try {
      process.kill(parentPid, 0);
    } catch {
      stop();
    }
  }, 500);
  parentWatch.unref();
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("SIGHUP", stop);
process.on("SIGBREAK", stop);

stdin.on("error", () => {
  // Stdin may be closed or detached; shutdown still works through signals.
});
stdin.on("data", (chunk: Buffer | string) => {
  const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
  for (const byte of bytes) {
    // Ctrl+C and Ctrl+X arrive as raw bytes when stdin is in raw mode or piped.
    if (byte === 0x03 || byte === 0x18) {
      stop();
      return;
    }
  }
});
stdin.resume();

if (stdin.isTTY && typeof stdin.setRawMode === "function") {
  rawModeWasEnabled = stdin.isRaw === true;
  rawModeEnabled = true;
  stdin.setRawMode(true);
}

watchParentProcess();

process.stdout.write(`ARK playground listening on ${server.url}\n`);
