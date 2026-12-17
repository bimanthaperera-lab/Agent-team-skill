# Shared Core Rules

- **Orchestrator Routing:** Invoke the `agent-team` skill for non-trivial tasks, multi-file changes, bug fixes, new features, user-provided plans, security-sensitive work, or code audits (follow its Tier 0/1/2 sizing).
- **Trivial Task Bypass:** Handle simple Q&A, typos, copy edits, or 1–2 line config tweaks directly without spawning subagents or loading any skills.
- **Explicit Skill Assignment (No Free Auto-Routing):** Use the fixed Role × Trigger skill assignment matrix inside `agent-team/SKILL.md` so subagents load only explicitly assigned skills. If an assigned external skill is missing, ask the user whether to install it or use a fallback instead of failing or substituting silently.
- **Non-Negotiable Safety Floor** (full details in `references/guardrails.md` inside the active `agent-team` skill directory — `.agents/skills/agent-team/`, `.claude/skills/agent-team/`, or `~/.gemini/config/skills/agent-team/`):
  - Verify real files, imports, types, and packages before editing; never claim a test/build passed without executing it and observing output.
  - Require explicit user confirmation before editing **3+ source/config files**, DB schemas, auth/CORS weakening, permission changes, or schema drops.
  - Never hardcode secrets, commit `.env` files, or expose server-only secrets to client bundles.
  - Never silently take over a timed-out/failed subagent's edits in the parent context, and never silently auto-fix Reviewer findings (`P0`/`P1`/`P2`)—always stop, report clearly, and wait for explicit user approval.
  - Never run destructive/hook-bypassing Git commands (`reset --hard`, `clean -f`, `checkout -- .`, `restore .`, `push --force`/`-f`, `branch -D`, `--amend`, `rebase`, `--no-verify`, `stash drop`) or push directly to `main`/`master` without explicit user approval.
