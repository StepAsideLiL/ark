# AGENTS.md

## Commands

- All e2e tests: `bun run test` (from `packages/e2e`) or `bun run test:e2e` (from repo root; `bun run test` and `bun run check` also run this package's `test` script)
- One spec: `bun run test test/editor.spec.ts` or `bunx playwright test test/editor.spec.ts`
- UI mode: `bun run test:ui` · Headed: `bun run test:headed`
- Open last HTML report: `bun run report`
- Typecheck/lint: `bun run typecheck` · `bun run lint`
- First-time browser install (Chromium only): `bunx playwright install chromium`

## Layout

- `playwright.config.ts` — single chromium project; `webServer` starts `apps/playground` with `bun run dev` in its directory, sets `PORT` from `E2E_PORT` and reuses an existing server locally
- `test/*.spec.ts` — Playwright specs; `smoke.spec.ts` checks the playground shell, `editor.spec.ts` covers editing, modes, code blocks and HTML sanitization
- `E2E_PORT` (default `3000`) and `E2E_BASE_URL` configure the target; `baseURL` and `webServer.url` share one value
- Artifacts: `playwright-report/` (HTML), `test-results/` (traces, screenshots); both are gitignored

## Rules

- Prefer user-facing locators: `getByRole`, `getByLabel`, `getByText`; use `getByTestId` only as a fallback
- Never use `waitForTimeout` or arbitrary sleeps; rely on web-first assertions (`await expect(locator).toBeVisible()`)
- Tests must be independent: no shared state, no ordering assumptions, safe to run in parallel
- Only Chromium is installed; don't add other browsers without asking
- Run the relevant spec after any UI change; repo-wide rules and checks are in root `AGENTS.md` and `docs/workflow.md`
