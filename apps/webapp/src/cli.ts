#!/usr/bin/env bun

import { startWebappServer } from "../server.ts";

export interface CliOptions {
  port: number;
  openBrowser: boolean;
}

const DEFAULT_PORT = 3000;

function readEnvPort(): number {
  const raw = process.env.PORT;
  if (!raw) {
    return DEFAULT_PORT;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid PORT "${raw}". Expected an integer between 1 and 65535.`);
  }
  return port;
}

export function parseCliArgs(argv: string[]): CliOptions {
  let port = readEnvPort();
  let openBrowser = true;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? "";
    if (arg === "--no-open") {
      openBrowser = false;
      continue;
    }
    if (arg === "--port") {
      const next = argv[index + 1];
      if (!next) {
        throw new Error("--port requires a value.");
      }
      index += 1;
      port = parsePort(next);
      continue;
    }
    if (arg.startsWith("--port=")) {
      port = parsePort(arg.slice("--port=".length));
      continue;
    }
    throw new Error(`Unknown argument "${arg}". Usage: ark [--port <number>] [--no-open]`);
  }
  return { port, openBrowser };
}

function parsePort(raw: string): number {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid port "${raw}". Expected an integer between 1 and 65535.`);
  }
  return port;
}

export function openUrl(url: string): void {
  const command =
    process.platform === "win32"
      ? ["cmd", "/c", "start", "", url]
      : process.platform === "darwin"
        ? ["open", url]
        : ["xdg-open", url];
  try {
    const child = Bun.spawn({ cmd: command, stdout: "ignore", stderr: "ignore", stdin: "ignore" });
    child.unref();
  } catch {
    // Opening the browser is best-effort; the URL is printed regardless.
  }
}

function main(): void {
  let options: CliOptions;
  try {
    options = parseCliArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
  try {
    const running = startWebappServer({ port: options.port });
    const url = running.server.url.href.replace(/\/$/, "");
    process.stdout.write(`ARK listening on ${url}\n`);
    if (options.openBrowser) {
      openUrl(url);
    }
  } catch (error) {
    process.stderr.write(
      `Could not start ARK: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}

if (import.meta.main) {
  main();
}
