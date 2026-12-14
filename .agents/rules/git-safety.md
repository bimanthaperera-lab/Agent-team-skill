---
trigger: model_decision
description: "Whenever running Git commands, staging files, switching branches, or preparing commits."
---

# Git Safety

When running Git commands or preparing commits, follow section 4 (Git Safety) of `references/guardrails.md` inside the active `agent-team` skill directory (`.agents/skills/agent-team/`, `.claude/skills/agent-team/`, or `~/.gemini/config/skills/agent-team/`).

Key points:
- Run `git status` and `git diff` first; never discard uncommitted user work.
- No destructive or history-rewriting commands, no `--no-verify` (commit or push), no force-push (including `+branch` refspecs), and no direct push to `main`/`master` without explicit approval.
- Stage files explicitly (never `git add .` / `-A`) and never stage `.env` files.

Runtime hooks (`.agents/hooks/pre-tool-use.js` or global `~/.gemini/config/hooks/pre-tool-use.js` via `hooks.json`) enforce the blocked commands (including direct pushes to `main`/`master`, force-push refspecs, and `.env` staging).
