@AGENTS.md

## Claude Code Adapter Notes
- Subagent definitions (with YAML frontmatter tool restrictions) are synced to `.claude/agents/` and the orchestrator skill is synced to `.claude/skills/agent-team/`.
- Spawn isolated subagents for Researcher, Planner, Builder, and Independent Reviewer phases as defined in `.claude/skills/agent-team/SKILL.md`.
- Runtime safety guardrails in `.claude/hooks/` enforce destructive Git and `.env` staging protections automatically.
