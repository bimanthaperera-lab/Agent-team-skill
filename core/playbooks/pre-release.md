# Checklist: Pre-Release / Deploy

- [ ] Typecheck, lint, full test suite, and production build all pass (real output seen).
- [ ] No hardcoded secrets in the diff; no `.env` files staged (only `.env.example`).
- [ ] New env vars documented; server-only secrets not exposed to client.
- [ ] New/changed endpoints validate input and enforce auth + ownership.
- [ ] No stack traces or PII in logs/responses; no leftover `TODO`/debug logs.
- [ ] Migrations reviewed per `schema-migration.md`.
- [ ] `git status`/`git diff` reviewed; stage files explicitly (no `git add .`).
- [ ] No `--no-verify`, force-push, or direct push to `main` without approval.
