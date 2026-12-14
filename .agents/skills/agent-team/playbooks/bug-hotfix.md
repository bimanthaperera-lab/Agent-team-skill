# Checklist: Bug Triage & Hotfix

- [ ] Capture repro signal (error, stack trace, failing test/endpoint).
- [ ] Researcher (read-only) confirms root cause with `path:line` evidence.
- [ ] 1–2 files, no DB/auth change → fast-track. Otherwise get user approval first.
- [ ] Add a regression test that reproduces the bug.
- [ ] Apply the smallest fix; no unrelated refactors or weakened validation.
- [ ] Run targeted tests + full typecheck/lint/build; record real output.
- [ ] Fresh Reviewer (no edits) verifies per `agents/reviewer.md` (mandatory for critical business logic, auth/DB, or 3+ file fixes; optional for trivial 1–2 file isolated fixes verified with real test output).
- [ ] Summarize root cause, fix, test, and commands run.
