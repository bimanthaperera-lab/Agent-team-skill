# Checklist: Pre-Release / Deploy

Secrets and Git rules: follow `references/guardrails.md` (sections 3 and 4).

- [ ] Typecheck, lint, full test suite, and production build all pass (real output seen).
- [ ] No hardcoded secrets in the diff; no `.env` files staged.
- [ ] New env vars documented in `.env.example`; server-only secrets not exposed to client.
- [ ] New/changed endpoints validate input and enforce auth + ownership.
- [ ] No leftover `TODO`/debug logs; no stack traces or PII in responses.
- [ ] Migrations reviewed per `schema-migration.md`.
- [ ] `git status`/`git diff` reviewed; files staged explicitly.
