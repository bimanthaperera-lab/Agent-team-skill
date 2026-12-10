---
trigger: model_decision
description: "Whenever running Git commands, staging files, switching branches, or preparing commits."
---

# Git Safety

When running Git commands or preparing commits, follow the **Git Safety** section of `agent-team/references/guardrails.md`.

Key points:
- Run `git status` and `git diff` first; never discard uncommitted user work.
- No destructive or history-rewriting commands, no `--no-verify`, no force-push, and no direct push to `main`/`master` without explicit approval.
- Stage files explicitly (never `git add .` / `-A`) and never stage `.env` files.

Runtime hooks (`.agents/hooks/pre-tool-use.js`) enforce the blocked commands.
