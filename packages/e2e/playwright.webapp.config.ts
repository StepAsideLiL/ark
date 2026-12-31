import { defineConfig, devices } from "@playwright/test";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

if (process.env.NO_COLOR !== undefined) {
  delete process.env.NO_COLOR;
}

const DEFAULT_PORT = 3100;

function readPort(): number {
  const raw = process.env.E2E_WEBAPP_PORT;
  if (!raw) {
    return DEFAULT_PORT;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid E2E_WEBAPP_PORT "${raw}". Expected an integer between 1 and 65535.`);
  }
  return port;
}

const port = readPort();
const baseURL = process.env.E2E_WEBAPP_BASE_URL ?? `http://127.0.0.1:${port}`;
const stateDir = join(tmpdir(), `ark-webapp-e2e-${port}-${Date.now()}`);
mkdirSync(stateDir, { recursive: true });
if (process.env.ARK_WEBAPP_E2E_CLEANUP === "1") {
  try {
    rmSync(stateDir, { recursive: true, force: true });
  } catch {
    // Previous runs can leave SQLite files locked briefly on Windows.
  }
}

const desktopChrome = devices["Desktop Chrome"];
if (!desktopChrome) {
  throw new Error('Playwright device descriptor "Desktop Chrome" is missing.');
}

export default defineConfig({
  testDir: "./test",
  testMatch: "webapp.spec.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...desktopChrome },
    },
  ],
  webServer: {
    command: `bun apps/webapp/src/cli.ts --no-open --port ${port}`,
    cwd: "../..",
    env: {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      PORT: String(port),
      ARK_CONFIG_DIR: join(stateDir, "config"),
      ARK_DATA_DIR: join(stateDir, "data"),
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
