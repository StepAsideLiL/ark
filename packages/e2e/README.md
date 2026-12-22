# @ark/e2e

End-to-end tests for ARK apps using [Playwright Test](https://playwright.dev/docs/intro). The package is private and tested against `apps/playground` (`@ark/playground`).

## Setup

```sh
bun install
bunx playwright install chromium
```

Only Chromium is installed. Run the install command from `packages/e2e` (or any workspace directory after `bun install`).

## Running tests

| Command                            | Description                                          |
| ---------------------------------- | ---------------------------------------------------- |
| `bun run test`                     | Run all e2e tests (from `packages/e2e`)              |
| `bun run test:e2e`                 | Run all e2e tests from the repo root (via Turborepo) |
| `bun run test test/editor.spec.ts` | Run one spec file                                    |
| `bun run test:ui`                  | Open Playwright UI mode                              |
| `bun run test:headed`              | Run tests in headed Chromium                         |
| `bun run report`                   | Open the last HTML report                            |
| `bun run typecheck`                | Typecheck config and tests                           |
| `bun run lint`                     | Lint with Oxlint and format with Oxfmt               |

From a terminal inside `packages/e2e`, `bunx playwright test test/editor.spec.ts` also runs a single spec.

## How the app is started

`playwright.config.ts` defines:

- `baseURL` and `webServer.url` from one value: `E2E_BASE_URL` if set, otherwise `http://127.0.0.1:${E2E_PORT}` (`E2E_PORT` defaults to `3000`).
- `webServer.command` runs `bun run dev` in `apps/playground` with `PORT` set to the same port; the playground runs a `Bun.serve` HTML-import server.
- `reuseExistingServer` is `true` locally (so an already-running dev server is reused) and `false` on CI.
- `retries` is `0` locally and `2` on CI. Locally the reporter is `list` + `html`; on CI it is `github` + `html`.

Start the app manually when debugging:

```sh
bun run --filter @ark/playground dev
```

Then run a spec with `bun run test test/editor.spec.ts`; Playwright reuses the running server.

## Writing tests

- Put specs in `test/*.spec.ts`.
- Prefer user-facing locators (`getByRole`, `getByLabel`, `getByText`); use `getByTestId` only as a fallback.
- Use web-first assertions (`await expect(locator).toBeVisible()`, `toHaveTitle`, `toHaveURL`) instead of fixed sleeps. Never use `waitForTimeout`.
- Collect `page.on("pageerror")` and `page.on("console")` errors when asserting a clean page load, as in `test/smoke.spec.ts`.
- Keep tests independent and parallel-safe; do not rely on execution order or shared state.
- Run the relevant spec after any UI change, and `bun run check` from the repo root before finishing.

## Artifacts

| Path                 | Contents                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `playwright-report/` | HTML report (`bun run report` opens it)                                                      |
| `test-results/`      | Failure screenshots (`screenshot: "only-on-failure"`) and traces (`trace: "on-first-retry"`) |

Both folders and other Playwright caches are gitignored and excluded from Oxlint/Oxfmt.
