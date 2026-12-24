---
description: Leave discussion mode and implement the agreed plan
---

Exit discussion mode and implement the plan we agreed on in this session.

Before doing anything, verify from this conversation that a completed discussion took place in this session: `/discussion` was invoked and I explicitly confirmed we share an understanding. Do not use state or marker files. If that is not true — including when no discussion ran, the discussion was not confirmed, or you cannot verify it due to compaction — do not write or edit any files or run implementing commands. Ask me to enter or finish discussion mode with `/discussion` instead.

Once eligibility is confirmed:

1. Implement the agreed plan following `AGENTS.md` and the repo conventions. Follow any docs written during the discussion, such as ADRs or design docs.
2. Run `bun run check` and fix any failures before reporting back.
3. Report what changed and the result of the checks.

If I passed anything after `/implement`, treat it as additional scope or instructions for this implementation.
