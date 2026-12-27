import { dlopen, FFIType } from "bun:ffi";

import index from "./index.html";
import { createShapeApiHandler } from "./shape-server";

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

const placeholderPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const shapeApi = createShapeApiHandler();

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: readPort(),
  development: isDevelopment,
  routes: {
    "/": index,
    "/terminal": index,
    "/terminal/": index,
    "/editor": index,
    "/editor/": index,
    "/api/shape/*": shapeApi,
    // Client-side router fallback so unknown paths render the playground's not-found page.
    "/*": index,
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
