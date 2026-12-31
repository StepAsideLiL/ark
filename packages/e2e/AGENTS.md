# AGENTS.md

## Commands

- All e2e tests: `bun run test:e2e` from the repo root (or `bun run test` in `packages/e2e`; root `bun run test` and `bun run check` also run this package's test script)
- Webapp e2e: `bun run test:e2e:webapp` in `packages/e2e` (`playwright test -c playwright.webapp.config.ts`; isolated temp `ARK_CONFIG_DIR`/`ARK_DATA_DIR`)
- One spec: `bun run test test/editor.spec.ts` or `bunx playwright test test/editor.spec.ts`
- UI mode: `bun run test:ui` · Headed: `bun run test:headed`
- Open last HTML report: `bun run report`
- Typecheck/lint: `bun run typecheck` · `bun run lint`
- First-time browser install (Chromium only): `bunx playwright install chromium`

## Layout

- `playwright.config.ts` — single chromium project; `webServer` starts the playground from the repo root with `bun run dev:playground`, sets `PORT` from `E2E_PORT` and reuses an existing server locally
- `playwright.webapp.config.ts` — single chromium project for `@ark/webapp`; starts `bun apps/webapp/src/cli.ts --no-open --port <E2E_WEBAPP_PORT>` with isolated temp config/data directories; `test/webapp.spec.ts` covers SSR, Workspace creation, Note/Shape editing, explicit save/reload and layout toggles
- `test/*.spec.ts` — Playwright specs: `smoke.spec.ts` (raw SSR response, landing/not-found), `sidebar.spec.ts` (Pages button, tooltip, `P` shortcut, close/Escape, chevron rotation, theme switch, tree navigation), `terminal.spec.ts` (commands, completion, history, shortcuts, page navigation), `editor.spec.ts` (editing, modes, theme via sidebar, code blocks, HTML sanitization) and `shape.spec.ts` (Shape playground note creation, search and deletion)
- `E2E_PORT` (default `3000`) and `E2E_BASE_URL` configure the target; `baseURL` and `webServer.url` share one value
- `playwright-report/` and `test-results/` are gitignored artifacts

## Rules

- Prefer user-facing locators: `getByRole`, `getByLabel`, `getByText`; use `getByTestId` only as a fallback
- Never use `waitForTimeout` or arbitrary sleeps; rely on web-first assertions (`await expect(locator).toBeVisible()`)
- Tests must be independent: no shared state, no ordering assumptions, safe to run in parallel
- Only Chromium is installed; don't add other browsers without asking
- Run the relevant spec after any UI change; repo-wide rules and checks are in root `AGENTS.md` and `docs/workflow.md`
