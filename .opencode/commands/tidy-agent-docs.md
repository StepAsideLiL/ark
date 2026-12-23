---
description: Review agent-facing docs against the code and tighten them
---

Review the agent-facing documentation in this repository and make it accurate, consistent and concise.

Scope: all instruction and architecture text written for coding agents, such as AGENTS.md, nested package-level versions of these, and any docs they link to. Search the whole repo so none are missed.

1. Read all of these files, then check their claims against the actual code: package layout, dependencies and their direction, data flow, naming, commands, and file paths. Agents act on these docs without question, so a wrong statement does more harm than a missing one.

2. Fix inconsistencies. Where docs disagree with the code, treat the code as the current state and update the docs. If the code looks like it violates an intended design rule (rather than the doc being outdated), don't rewrite the rule to match. Leave it and flag it for me.

3. Tighten long text:
   - State each fact once, in the most relevant file, and link to it from elsewhere.
   - Put repo-wide guidance in the root file and package-specific guidance next to that package.
   - Cut filler, outdated history, and anything an agent can easily learn from the code itself.
   - Keep what it can't infer: the reasons behind decisions, constraints, gotchas, and commands for building and testing.
   - Use clear headings, short paragraphs and plain sentences. Use lists only where the content is a list.

Don't drop a rule or constraint just to make a file shorter. Change documentation only, not code.

When you finish, give me a short summary of what you changed, anything you removed that I might want back, and any conflicts between docs and code that need my decision.
