# Playbook: Bug Triage & Hotfix

**Use when:** Investigating and fixing a production error, runtime crash, failing test, or regression where speed and minimal blast radius matter.

---

## 1. Root-Cause Isolation (Strictly Read-Only)
- [ ] Gather exact reproduction signal: error message, stack trace, failing test/endpoint, or user steps.
- [ ] Spawn **Researcher** (read-only; auto-activate debugging skills if installed) to trace the real execution path and return a **Root-Cause Packet (≤ 300 words)**:
  - Confirmed root cause with `path:line` evidence (never guess)
  - Minimal set of files that must change
  - Blast radius / side-effect surfaces (auth, data integrity, callers)
  - Existing test file(s) and exact test runner command

## 2. Sizing & Approval Check
- [ ] **Tier 1 (Fast-Track):** 1–2 files, clear root cause, **no** DB schema or auth/security weakening → proceed directly to Minimal Patch.
- [ ] **Tier 2 (Escalate):** Touches **3+ files**, DB schemas, auth/permissions, or requires architectural change → present brief plan and wait for explicit user confirmation first.

## 3. Minimal Patch + Regression Test (Builder)
- [ ] Spawn a **Builder** scoped strictly to the broken file(s) and relevant test file(s).
- [ ] **Regression Test First (or Together):** Add/update a test that reproduces the exact failure and confirm it fails before (or proves the fix after) patching.
- [ ] Apply the **smallest safe fix** that resolves the root cause:
  - Never refactor unrelated code.
  - Never touch unrelated files or weaken validation/auth to silence an error.
  - Never swallow errors silently or leak stack traces/PII in API responses.
- [ ] Run targeted tests + full typecheck/lint/build and report exact observed output (≤ 200 words).

## 4. Independent Verification (Reviewer)
- [ ] Spawn a **fresh Reviewer** (read + verify only, no code edits) for any production, security, or multi-file fix.
- [ ] Confirm:
  - Root cause is actually fixed (not just symptom-masked).
  - Regression test was executed and observed passing.
  - Full test/typecheck/build suite passes with zero regressions.
  - Zero confirmed P0/P1 issues (`PASS — No critical issues found.`).
- [ ] **Hard cap: 2 audit-and-fix passes.** If still failing after Pass 2, stop and report clearly to the user.

## 5. Wrap-Up
- [ ] Deliver concise incident summary: root cause (`path:line`), minimal fix applied, regression test added, exact commands & observed output, and Reviewer verdict.
- [ ] Offer to record the gotcha in workspace memory so future runs don't reintroduce it.
