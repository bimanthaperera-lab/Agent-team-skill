# Checklist: Feature Release

Follow `references/guardrails.md` (Engineering Discipline, Secrets & Security Approval Gate, and Git Safety). Use before marking a feature complete, opening a PR, or enabling a feature flag.

- [ ] All confirmed plan requirements and acceptance criteria are met; no out-of-scope changes or placeholder `TODO`/stub code.
- [ ] Happy path, error states, empty states, and key edge cases are handled and verified (real output seen).
- [ ] Feature-scoped tests pass and adjacent flows show no regressions.
- [ ] Affected UI/browser flows verified cleanly (if frontend/full-stack).
- [ ] Feature flag, default config, or safe fallback behaves correctly when toggled on/off (if applicable).
- [ ] API contracts, shared types, and relevant docs updated to match the new behavior.
- [ ] Independent Reviewer returned `PASS — No critical issues found.` (zero open P0/P1 findings).
- [ ] Run `pre-release.md` as well if this feature is going straight to a release/production deploy.
