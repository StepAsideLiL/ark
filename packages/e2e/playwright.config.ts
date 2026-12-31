import { defineConfig, devices } from "@playwright/test";

// Node warns when both NO_COLOR and FORCE_COLOR are set in worker environments.
if (process.env.NO_COLOR !== undefined) {
  delete process.env.NO_COLOR;
}

const DEFAULT_PORT = 3000;

function readPort(): number {
  const rawPort = process.env.E2E_PORT;
  if (!rawPort) {
    return DEFAULT_PORT;
  }

  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid E2E_PORT "${rawPort}". Expected an integer between 1 and 65535.`);
  }

  return port;
}

function toEnvRecord(env: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

const port = readPort();
// Single source of truth for the app URL: used by both `use.baseURL` and `webServer.url`.
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;
const isCI = Boolean(process.env.CI);
const desktopChrome = devices["Desktop Chrome"];

if (!desktopChrome) {
  throw new Error('Playwright device descriptor "Desktop Chrome" is missing.');
}

export default defineConfig({
  testDir: "./test",
  testIgnore: /webapp\.spec\.ts/,
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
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
    command: "bun run dev:playground",
    cwd: "../..",
    env: {
      ...toEnvRecord(process.env),
      PORT: String(port),
    },
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
