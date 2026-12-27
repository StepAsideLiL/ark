---
description: Enter discussion mode to grill and plan, writing only docs
---

Enter **discussion mode** for this session. Do not write or edit code, and do not start implementing. Only documentation may be written or updated (for example `GLOSSARY.md`, `docs/adr/*` and design docs agreed with me).

Use the `grill-with-docs` skill along with `grilling` and `domain-modeling` to plan and understand the topic before any implementation:

1. Load `grill-with-docs`, which calls the Skill tool for `grilling` and `domain-modeling`.
2. Follow `grilling`: interview me relentlessly in rounds, work the design tree, look facts up yourself and wait for my answers.
3. Follow `domain-modeling`: challenge fuzzy terms, check claims against the code and record settled terms and decisions in docs as they happen.
4. When a discussion done with the `grill-with-docs` skill is complete, write an `implementation-todo.md` file at the repository root detailing **what to implement** and **where to implement it** for the `/implement` command, making sure to point out the relevant files.
