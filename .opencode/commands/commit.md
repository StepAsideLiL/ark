---
description: Commit current changes using Conventional Commits
---

Create a git commit for the current changes following Conventional Commits 1.0.0 (https://www.conventionalcommits.org/en/v1.0.0/). Follow `docs/commit-conventions.md`.

1. Inspect the repository: `git status --short`, `git diff --staged`, `git diff`, and `git log --oneline -10` (for local style). If this is not a git repository, stop and say so. If there are no changes, stop and say there is nothing to commit.
2. Review the changes and group them into logical commits. Stage files explicitly by path with `git add <path>` (include new files that belong to the change). Never stage secrets such as `.env` files, credentials or tokens, and never stage `node_modules/`, `dist/`, `.turbo/` or `coverage/`. Leave unrelated or unclear changes unstaged and mention them.
3. Write each message:
   - Header: `<type>(<scope>): <subject>` or `<type>: <subject>`; put `!` before the colon for breaking changes.
   - `type` is one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
   - `scope` is optional: the affected package or app name, or `repo`, `docs`, `opencode`, `vscode`, `deps`.
   - `subject` is imperative, lowercase, has no trailing period and is at most 72 characters.
   - Add a body after a blank line when the change needs explanation: what changed and why, wrapped at about 72 characters.
   - Add footers after a blank line when applicable: `BREAKING CHANGE: <description>`, `Closes: #123` or `Refs: #123`.
4. Commit with `git commit -m "<header>" -m "<body>"` (repeat `-m` for footers). Do not add AI attribution trailers unless the user asks.
5. Do not push, tag or amend unless the user explicitly asks. If the commit fails because the Git user identity is not configured, report the error instead of editing the user's Git config.
6. Report the commit hash, the full commit message and any changes left uncommitted.
