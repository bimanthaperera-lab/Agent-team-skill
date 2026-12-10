# Playbooks

Repeatable, step-by-step operational runbooks automatically checked by the `agent-team` orchestrator (`.agents/playbooks/` → `core/playbooks/` → bundled `playbooks/`).

| Playbook | File | When to Use |
| :--- | :--- | :--- |
| **Feature Delivery** | [`feature-delivery.md`](./feature-delivery.md) | New features or user-provided implementation plans (end-to-end intake → plan refinement → phased build → P0/P1 review). |
| **Bug Triage & Hotfix** | [`bug-hotfix.md`](./bug-hotfix.md) | Production/runtime bugs needing fast root-cause isolation, minimal patch, regression test, and independent verification. |
| **Pre-Release / Deploy** | [`pre-release.md`](./pre-release.md) | Final checklist before merging to release branches, tagging, or deploying (checks, security/secrets, migrations, safe Git). |
| **DB / API Migration** | [`schema-migration.md`](./schema-migration.md) | Database schema changes or breaking API evolutions requiring approval gates, rollback plans, and backward-compatible phases. |

> Add project-specific playbooks in `.agents/playbooks/` (overrides or extends bundled playbooks without modifying this repo).
