# Playbook: Pre-Release / Deploy Checklist

**Use when:** Preparing to merge into a release/main branch, cut a version tag, or deploy to staging/production.

---

## 1. Automated Quality Gate (Real Execution Required)
Never mark a check passed without executing it and observing real output:
- [ ] **Typecheck:** Run full project typecheck (e.g., `tsc --noEmit`, `mypy`/`pyright`).
- [ ] **Lint & Format:** Run configured linter/formatter checks (ESLint, Ruff, etc.).
- [ ] **Test Suite:** Run full unit + integration (+ E2E if configured) test suites.
- [ ] **Production Build:** Run the real production build command (`npm run build`, etc.) and verify zero fatal errors.

## 2. Secrets, Config & Security Audit (Fresh Reviewer)
- [ ] Verify zero hardcoded API keys, tokens, passwords, or private keys in diff (`git diff`).
- [ ] Verify no `.env` or secret files are staged/tracked (only `.env.example`/`.sample`/`.template`).
- [ ] Confirm every new environment variable is documented in `.env.example` and server-only secrets are never exposed to client bundles.
- [ ] Confirm all new/modified endpoints enforce server-side input validation, authentication, authorization, and resource ownership (anti-IDOR).
- [ ] Confirm no raw stack traces, secrets, or sensitive PII leak into logs or client responses.

## 3. Database, Migrations & Backward Compatibility
- [ ] Check whether any DB schema, seed, or migration files changed.
- [ ] If migrations exist, confirm they follow [`schema-migration.md`](./schema-migration.md) (approved breaking changes, rollback plan verified, zero-downtime order if applicable).
- [ ] Confirm no leftover `TODO`, `FIXME`, debug `console.log`, or stubbed handlers remain in changed files.

## 4. Safe Git & PR Hygiene (Only When Requested by User)
- [ ] Run `git status` and `git diff` to verify working tree has no stray/temp/unintended edits.
- [ ] Stage **only** intentional release/task files explicitly (never `git add .` or `git add -A`).
- [ ] Review `git diff --staged` before committing; write a clear, focused commit message; never use `--no-verify` / `-n`.
- [ ] Never force-push (`--force` / `-f`), rewrite pushed history, or push directly to `main`/`master` without explicit user approval.

## 5. Release Readiness Verdict
- [ ] Report exact commands executed + observed pass/fail output, Reviewer P0/P1 verdict (`PASS — No critical issues found.`), and any remaining deployment notes (env vars, migration steps, rollout order).
