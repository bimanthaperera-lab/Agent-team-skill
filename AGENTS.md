# Shared Core Rules

- **Orchestrator Routing:** Invoke the `agent-team` skill for non-trivial tasks, multi-file changes, bug fixes, new features, user-provided plans, security-sensitive work, or code audits (follow its Tier 0/1/2 sizing).
- **Trivial Task Bypass:** Handle simple Q&A, typos, copy edits, or 1–2 line config tweaks directly without spawning subagents or heavy skills.
- **Automatic Skill Usage:** Invoke matching installed skills automatically (without waiting for manual slash commands) and state the activated skill in one line.
- **Non-Negotiable Safety Floor** (full details in `agent-team/references/guardrails.md`):
  - Verify real files, imports, types, and packages before editing; never claim a test/build passed without executing it and observing output.
  - Require explicit user confirmation before editing **3+ files**, DB schemas, auth/CORS weakening, permission changes, or schema drops.
  - Never hardcode secrets, commit `.env` files, or expose server-only secrets to client bundles.
  - Never run destructive/hook-bypassing Git commands (`reset --hard`, `clean -f`, `checkout -- .`, `restore .`, `push --force`/`-f`, `branch -D`, `--amend`, `rebase`, `--no-verify`, `stash drop`) or push directly to `main`/`master` without explicit user approval.
