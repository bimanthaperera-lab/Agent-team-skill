# Playbook: Pre-Release & Merge Checklist

Use this checklist as an additional gate before merging a major feature, tagging a release, or deploying to production. Do not duplicate or override `references/guardrails.md` or role rules.

## 1. Diff & Branch Hygiene
- [ ] Follow the **Git Safety** section of `references/guardrails.md`.
- [ ] Run `git status` and `git diff` against the target branch; confirm no untracked temp files, stray edits, or unintended dependency changes.
- [ ] Verify no leftover debug artifacts (`console.log`, `debugger`, hardcoded test flags, or unaddressed `TODO` / placeholder stubs) in modified files.
- [ ] Confirm target branch policy (do not merge/push directly to `main`/`master` without explicit user approval).

## 2. Build & Verification Proof
- [ ] Production build succeeds cleanly (not just dev mode).
- [ ] Typecheck, linter, and full relevant test suite executed with real observed passing output.
- [ ] Independent Reviewer verdict is `PASS — No critical issues found.` (zero open P0/P1 findings).

## 3. Config, Secrets & Environment Parity
- [ ] Follow the **Secrets & Security Approval Gate** section of `references/guardrails.md`.
- [ ] Scan staged/changed files for accidental API keys, tokens, credentials, or `.env` files.
- [ ] If new environment variables were introduced, verify `.env.example` (or deployment docs) is updated and server-only variables are not leaked to client bundles.
- [ ] Confirm feature flags, CORS origins, and external endpoints match the target environment.

## 4. Compatibility & Rollback Readiness
- [ ] If DB schemas or public API contracts changed, confirm migrations are safe/backward-compatible and a rollback step is documented (see `schema-migration.md`).
- [ ] Run a quick smoke check on critical user paths against the built app (auth, core CRUD, payment/webhook flows if touched).

## Output Format
Report a concise **Release Readiness Gate**:
- **Status:** `READY FOR RELEASE` or `BLOCKED`
- **Executed Checks:** Exact commands run + observed results
- **Blockers / Follow-ups:** Concrete items to resolve before shipping (if `BLOCKED`)
