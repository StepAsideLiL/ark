# Commit conventions

ARK follows [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/). The `/commit` OpenCode command and every human contributor use the same rules.

## Message structure

```text
<header>
<blank line>
<body>
<blank line>
<footer(s)>
```

The header is required. The body and footers are optional and separated from the previous section by one blank line.

### Header

```text
<type>[optional scope][optional !]: <description>
```

- **type**: one of the types in the table below, lowercase.
- **scope**: optional noun describing the affected area, in parentheses, for example `(editor)`, `(playground)`, `(repo)` or `(opencode)`. Use the package directory name, app name, or one of the repository areas `repo`, `docs`, `opencode`, `vscode`, `deps`.
- **`!`**: placed immediately before the colon (after the scope, if present) when the commit introduces a breaking change.
- **description**: short summary in the imperative mood, lowercase first letter, no trailing period, at most 72 characters.

### Body

Use the body when the change is not obvious from the header. Explain **what** changed and **why**, wrapped at about 72 characters per line. Use blank lines between paragraphs.

### Footers

Footers go after a blank line, one token per line in the form `Token: value` or `Token #value`.

- Breaking changes: `BREAKING CHANGE: <description>` (uppercase) or the `!` in the header, or both. The footer must explain what changed and how to migrate.
- Issue references: `Refs: #123` or `Closes: #123`.

## Types

| Type       | Use for                                                                       |
| ---------- | ----------------------------------------------------------------------------- |
| `feat`     | A new feature or capability                                                   |
| `fix`      | A bug fix                                                                     |
| `docs`     | Documentation only changes                                                    |
| `style`    | Formatting or whitespace changes with no effect on behavior                   |
| `refactor` | Code restructuring that neither fixes a bug nor adds a feature                |
| `perf`     | A change that improves performance                                            |
| `test`     | Adding or correcting tests                                                    |
| `build`    | Build system, bundler, TypeScript config or dependency changes                |
| `ci`       | CI/CD configuration changes                                                   |
| `chore`    | Maintenance that does not fit elsewhere (tooling, scripts, repo housekeeping) |
| `revert`   | Reverting a previous commit; reference the reverted commit hash in the body   |

## Examples

```text
feat(logger): add structured JSON formatter
```

```text
fix(logger): avoid dropping fields when context is nested

The formatter previously flattened only the first level of context, which
lost nested fields. Flatten recursively and cover the case with a test.

Closes: #42
```

```text
docs(repo): document package creation workflow
```

```text
feat(api)!: require an options object for createClient

BREAKING CHANGE: createClient(url) is now createClient(url, options).
Pass an empty object to keep the previous defaults.
```

```text
revert: let users override the default port

This reverts commit 1a2b3c4d5e6f.

Refs: #128
```

## Rules for automated commits (`/commit`)

1. Inspect `git status --short`, `git diff --staged`, `git diff` and `git log --oneline -10` before writing a message.
2. One logical change per commit. Split unrelated changes into separate commits.
3. Stage files explicitly by path (`git add <path>`), including new files that belong to the change. Never commit `.env` files, credentials, `node_modules/`, `dist/`, `.turbo/` or other generated output.
4. Leave unrelated changes uncommitted and report them.
5. Use `git commit -m "<header>" -m "<body>"` (repeat `-m` for footers). Do not add AI attribution trailers unless the user asks. If the commit fails because the Git identity is not configured, report the error instead of changing the user's global Git config.
6. Do not push, tag or amend unless the user explicitly asks.
7. Report the resulting commit hash, the full commit message and any remaining uncommitted files.
