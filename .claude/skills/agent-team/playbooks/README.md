# Playbooks

Short checklists the `agent-team` orchestrator reads when a task matches (`.agents/playbooks/` → `core/playbooks/` → bundled `playbooks/`).

| Checklist | File | Use when |
| :--- | :--- | :--- |
| Bug Triage & Hotfix | [`bug-hotfix.md`](./bug-hotfix.md) | Fixing a production/runtime bug |
| Pre-Release / Deploy | [`pre-release.md`](./pre-release.md) | Before merge, tag, or deploy |
| DB / API Migration | [`schema-migration.md`](./schema-migration.md) | Schema or breaking API changes |

Add project-specific checklists in `.agents/playbooks/`.
