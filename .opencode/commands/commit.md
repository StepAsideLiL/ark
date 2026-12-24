---
description: Commit current changes using Conventional Commits
---

Create git commit(s) for the current changes following `docs/commit-conventions.md` (Conventional Commits 1.0.0). Do not push, tag or amend unless the user explicitly asks.

1. Inspect `git status --short`, `git diff --staged`, `git diff` and `git log --oneline -10`. If this is not a git repository, stop and say so; if there are no changes, stop and say there is nothing to commit.
2. Group the changes into logical commits. Stage files explicitly by path with `git add <path>`, including new files that belong to the change. Never stage secrets (`.env`, credentials, tokens), dependencies or generated output (`node_modules/`, `dist/`, `.turbo/`, `coverage/`). Leave unrelated or unclear changes unstaged and mention them.
3. Write each message using the header, type, scope, body and footer rules in `docs/commit-conventions.md`. Do not add AI attribution trailers unless the user asks.
4. Commit with `git commit -m "<header>" -m "<body>"` (repeat `-m` for footers). If the commit fails because the Git identity is not configured, report the error instead of editing the user's Git config.
5. Report the commit hash(es), full commit message(s) and any changes left uncommitted.
