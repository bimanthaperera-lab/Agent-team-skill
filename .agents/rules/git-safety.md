---
trigger: model_decision
description: "Whenever running Git commands, staging files, switching branches, or preparing commits."
---

# Git Safety

When running Git commands or preparing commits, follow section 6 (Git Safety) of `references/guardrails.md` inside the active `agent-team` skill directory (`.agents/skills/agent-team/`, `.claude/skills/agent-team/`, or `~/.gemini/config/skills/agent-team/`).

Key points:
- Run `git status` and `git diff` first; never discard uncommitted user work.
- No destructive or history-rewriting commands, no `--no-verify` (commit or push), no force-push (including `+branch` refspecs), no `git push --all` / `--mirror`, and no direct push to `main`/`master` (including bare `git push` or `git push <remote>` while on `main`/`master`) without explicit approval.
- Stage files explicitly (never `git add .` / `-A`) and never stage or directly edit `.env` files (only template files like `.env.example`).

Runtime hooks (`.agents/hooks/pre-tool-use.js` and `.agents/hooks/file-guard.js`, or global `~/.gemini/config/hooks/` via `hooks.json`) enforce blocked Git commands (including direct/bare pushes to `main`/`master`, `git push --all`/`--mirror`, force-push refspecs, and `.env` staging) and protect `.env` files from direct edits.
