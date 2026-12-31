import type { Server } from "bun";

import { createArkCore } from "@ark/core";
import { RPCHandler } from "@orpc/server/fetch";
import { dlopen, FFIType } from "bun:ffi";

import index from "./index.html";
import { pickNativeDirectory } from "./src/server/native-picker.ts";
import { resolveShapeMigrationsFolder } from "./src/server/resolve-migrations.ts";
import { SSR_SHELL_PATH, createWebappPageHandler } from "./ssr-server.tsx";

export interface StartServerOptions {
  port: number;
  development?: boolean;
}

export interface RunningServer {
  server: Server<undefined>;
  stop(): void;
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
    kernel32.symbols.SetConsoleCtrlHandler(null, false);
  } catch {
    // No attached Windows console; signal and stdin handling still apply.
  }
}

function defaultPaths() {
  return {
    ...(process.env.ARK_CONFIG_DIR ? { configDir: process.env.ARK_CONFIG_DIR } : {}),
    ...(process.env.ARK_DATA_DIR ? { dataDir: process.env.ARK_DATA_DIR } : {}),
  };
}

export function startWebappServer(options: StartServerOptions): RunningServer {
  restoreConsoleCtrlHandling();

  const standalone = Bun.embeddedFiles.length > 0;
  const isDevelopment =
    options.development ?? (process.env.NODE_ENV !== "production" && !standalone);

  const core = createArkCore({
    ...defaultPaths(),
    migrationsFolder: resolveShapeMigrationsFolder(),
    pickDirectory: pickNativeDirectory,
  });
  const rpcHandler = new RPCHandler(core.router);

  let productionShellHtml: Promise<string> | undefined;
  const pageHandler = createWebappPageHandler({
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
    port: options.port,
    development: isDevelopment ? { hmr: true, console: true } : false,
    routes: {
      [SSR_SHELL_PATH]: index,
      "/rpc/*": async (request) => {
        const result = await rpcHandler.handle(request, { prefix: "/rpc" });
        if (!result.matched) {
          return new Response("Not Found", { status: 404 });
        }
        return result.response;
      },
      "/*": pageHandler,
      "/favicon.ico": () => new Response(null, { status: 204 }),
    },
  });

  const stdin = process.stdin;
  let rawModeEnabled = false;
  let rawModeWasEnabled = false;
  let stopping = false;
  let parentWatch: ReturnType<typeof setInterval> | undefined;

  const stop = (): void => {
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
    try {
      core.close();
    } finally {
      void server.stop(true);
      process.exit(0);
    }
  };

  const signalHandlers: Array<[NodeJS.Signals, () => void]> = [
    ["SIGINT", stop],
    ["SIGTERM", stop],
    ["SIGHUP", stop],
    ["SIGBREAK", stop],
  ];
  for (const [signal, handler] of signalHandlers) {
    process.on(signal, handler);
  }

  stdin.on("error", () => {
    // Stdin may be closed or detached; shutdown still works through signals.
  });
  stdin.on("data", (chunk: Buffer | string) => {
    const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    for (const byte of bytes) {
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

  const parentPid = process.ppid;
  if (parentPid && parentPid > 0) {
    parentWatch = setInterval(() => {
      try {
        process.kill(parentPid, 0);
      } catch {
        stop();
      }
    }, 500);
    parentWatch.unref();
  }

  return {
    server,
    stop() {
      if (stopping) {
        return;
      }
      stopping = true;
      if (parentWatch) {
        clearInterval(parentWatch);
      }
      try {
        core.close();
      } finally {
        void server.stop(true);
      }
    },
  };
}
