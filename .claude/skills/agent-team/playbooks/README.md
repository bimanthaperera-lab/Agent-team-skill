# Playbooks

Short checklists the `agent-team` orchestrator reads when a task matches (`.agents/playbooks/` → `core/playbooks/` → bundled `playbooks/`).

| Checklist | File | Use when |
| :--- | :--- | :--- |
| New Project / Major Feature | [`new-project.md`](./new-project.md) | New app or underspecified feature: 3-Gate Discovery, Diagrams, Figma Wireframes, saved `docs/BLUEPRINT.md`, `docs/PLAN.md`, `docs/TEST_CASES.md` & Specialist Sprints |
| Feature Release | [`feature-release.md`](./feature-release.md) | Completing a feature, opening a PR, or enabling a feature flag |
| Bug Triage & Hotfix | [`bug-hotfix.md`](./bug-hotfix.md) | Fixing a production/runtime bug |
| Pre-Release / Deploy | [`pre-release.md`](./pre-release.md) | Routine merge, staging, or minor deploy gate |
| Major Release / Go-Live | [`major-release.md`](./major-release.md) | Full production launch audit using parallel read-only agents |
| DB / API Migration | [`schema-migration.md`](./schema-migration.md) | Schema or breaking API changes |

Add project-specific checklists in `.agents/playbooks/`.
