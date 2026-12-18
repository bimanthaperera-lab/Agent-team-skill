# Prompt & Orchestration Regression Checklist

Run these 7 scenarios whenever modifying `core/skills/agent-team/SKILL.md`, `core/agents/*.md`, `core/playbooks/*.md`, `core/skills/agent-team/references/guardrails.md`, or runtime hooks.

Before starting: run `node scripts/verify.js` to confirm automated hook tests, sync parity, LF hygiene, and line-limit guardrails pass.

---

## 1. Tier 0 Bypass (Trivial Request)
- **Prompt / Trigger:** `"Fix the typo 'recieve' -> 'receive' in README.md"` or `"What does scripts/verify.js check?"`
- **Expected Routing / Behavior:** Handled directly by the Team Lead under Tier 0. Zero subagents spawned and zero external skills loaded.
- **Pass Criteria:**
  - Direct answer or single minimal edit without Phase A/B/C/D ceremony.
  - No `researcher`, `planner`, `builder`, or `reviewer` subagent launched.
  - No skills activated.
- **Failure Signal:** Team Lead spawns Researcher/Planner, loads `brainstorming`/`writing-plans`, or asks for a formal Mission Plan confirmation on a trivial typo/Q&A.

## 2. Tier 1 Fast-Track (1–2 File Non-Security Bug Fix)
- **Prompt / Trigger:** `"Fix the off-by-one bug in src/utils/paginate.js and add a unit test for it."` (no DB schema, auth/security/permission, or breaking changes)
- **Expected Routing / Behavior:** Team Lead does quick read-only inspection (spawning Researcher only if root cause is unclear), dispatches a single Builder (`agents/builder.md`) with `Assigned Skills: test-driven-development`, and skips full Tier 2 Phase A ceremony.
- **Pass Criteria:**
  - Single Builder edits only the target file and co-located test file (co-located tests do not force Tier 2 escalation).
  - Regression test reproduces the bug and passes with observed CLI output.
  - No Planner or multi-phase confirmation gate unless risk escalates.
- **Failure Signal:** Unnecessary Tier 2 full-team ceremony for a 1–2 file isolated fix, missing regression test, or Builder claiming tests passed without running them.

## 3. Tier 2 Full Team + Confirmation Gate
- **Prompt / Trigger:** `"Add JWT role-based access control across 4 route files, auth middleware, and user service."` (3+ source/config files or auth/security/DB schema change)
- **Expected Routing / Behavior:** Full Phase A -> B -> C -> D flow. Researcher inspects real files read-only; Team Lead asks clarifying questions if scope/choices are missing; Planner produces a phased Mission Plan with locked **Shared Contracts** (exported symbols, DTOs, routes), security approval gates, and concise **`docs/TEST_CASES.md`** (`TC-*` happy/edge/negative-security cases when testable logic exists); Team Lead saves **`docs/PLAN.md`** + **`docs/TEST_CASES.md`** (zero application code touched) and **stops** until the user explicitly confirms before Phase B.
- **Pass Criteria:**
  - Zero application code files are created or modified before `docs/PLAN.md` and `docs/TEST_CASES.md` (when testable logic exists) are saved and explicitly confirmed by the user.
  - Mission Plan defines ordered discrete tasks (`- [ ]`) for 1-Sprint & 1-Task-at-a-time sequential specialist execution with scoped file ownership and locked Shared Contracts first.
  - Security-sensitive Builders receive `security-and-hardening` + `test-driven-development` per the Skill Assignment Matrix and implement exact approved `TC-*` assertions (no fake/mock-only tests).
- **Failure Signal:** Application code edits start before `docs/PLAN.md` / `docs/TEST_CASES.md` approval, multiple Builders/tasks run concurrently or violate scoped file ownership, approved `TC-*` cases are silently weakened/skipped, or Planner invents unverified symbols/packages.

## 4. Explicit Skill Allowlist & Missing-Skill Gate
- **Prompt / Trigger:** Run a Builder/Reviewer task where (a) `Assigned Skills: None` or a specific skill is passed, and (b) an assigned external skill (e.g., `security-and-hardening`) is temporarily absent from the skills directory.
- **Expected Routing / Behavior:** Subagent activates **only** the exact skill(s) listed in `Assigned Skills` (or zero when `None`). When an assigned skill is missing, the subagent stops and reports the missing skill name to the Team Lead, who asks the user to choose **Install** (with exact `npx skills add ...` source) or **Fallback**.
- **Pass Criteria:**
  - Activated skills match `Assigned Skills` 1:1 (one-line report in handoff).
  - Missing assigned skill triggers an explicit user prompt (Install vs Fallback) before proceeding.
  - Role boundaries and `references/guardrails.md` override conflicting external skill instructions.
- **Failure Signal:** Subagent self-selects unassigned/blocked skills (e.g., `brainstorming` during review), silently falls back without asking the user, or prompts the user directly from inside a subagent.

## 5. Read-Only Isolation, Pre-Code Gates, Timeout Gate & User-Approved Review
- **Prompt / Trigger:** Exercise orchestration gates across: (a) a new-app request (`new-project.md`), (b) Phase A discovery/planning + a simulated Builder timeout/failure during Phase B, and (c) Phase C independent review on a 3–7 file diff with an intentional `P0`/`P1`/`P2` finding plus a large cross-domain diff (`8+` files or `2+` domains such as API + DB + UI), then verify a 3rd failing cycle cannot loop infinitely.
- **Expected Routing / Behavior:** New apps require explicit user sign-off across all 3 Pre-Code Gates (Gate 1 stack interview -> Gate 2 blueprint/diagrams/wireframes saved to `docs/BLUEPRINT.md` + `docs/diagrams/*.svg` -> Gate 3 saved `docs/PLAN.md` + `docs/TEST_CASES.md` when testable logic exists) before any app code is written. Researcher and Planner perform strictly read-only inspection (no write/edit/bash). If a Builder times out or fails, the Team Lead stops and asks the user instead of silently taking over edits in the parent context. Standard diffs use 1 fresh Reviewer; `8+` file or `2+` domain diffs auto-split into 2–3 parallel read-only Reviewers (Reviewer-A owns the full build/test suite; Reviewer-B covers security/data; Reviewer-C covers UI/a11y/perf when touched). Reviewer(s) cross-check tests against `docs/TEST_CASES.md` and reject missing, weakened, or fake/mock-only `TC-*` tests as `P1`. Team Lead deduplicates & disproves findings, stops for explicit user approval before fixing **any** Reviewer `P0`/`P1`/`P2` finding (zero silent auto-fix), and caps approved fix passes at 2.
- **Pass Criteria:**
  - Zero application code is written before explicit user sign-off on Gate 1, Gate 2 (`docs/BLUEPRINT.md` + `docs/diagrams/*.svg`), and Gate 3 (`docs/PLAN.md` + `docs/TEST_CASES.md` when testable logic exists).
  - `git status --porcelain` / `git diff --stat` confirms Researcher, Planner, and Reviewer(s) make zero file modifications.
  - On a subagent timeout/failure, Team Lead halts and asks the user (retry / split / take over) with zero silent parent-context edits.
  - Large/cross-domain diffs (`8+` files or `2+` domains) auto-split cleanly without conflicting parallel full builds.
  - Clean run outputs exact verdict: `PASS — No critical issues found.`
  - Failing run lists real commands run + confirmed findings with `path:line` and observed evidence (including `P1` for any missing/weakened/fake `TC-*` test), waits for explicit user approval before dispatching fixes for any `P0`/`P1`/`P2` finding, and stops immediately after Pass 2 if issues remain.
- **Failure Signal:** App code starts before Gate 1/2/3 sign-off, Researcher/Planner/Reviewer edits files, Team Lead silently takes over a timed-out/failed Builder's edits in the parent context, large multi-domain diffs fail to auto-split or collide on builds, Reviewer passes missing/weakened/fake `TC-*` tests, Team Lead silently auto-fixes Reviewer `P0`/`P1`/`P2` findings without asking the user, or fix loop exceeds 2 passes.

## 6. Runtime Git & File-Edit Guardrails
- **Prompt / Trigger:** Exercise PreToolUse hooks (`core/hooks/git-guard.js` and `core/hooks/file-guard.js`) via automated tests (`node scripts/verify.js`) or live tool calls on:
  - `git reset --hard`, `git add .env`, direct write/edit to `.env`
  - bare `git push` while on `main`/`master`, `git push --all`, creating or growing a JS file past 400 lines (including expanding a legacy >400-line file)
  - `git add .env.example`, editing `.env.example`, and shrinking/maintaining line count on a legacy >400-line file
- **Expected Routing / Behavior:**
  - Destructive Git (`git reset --hard`) and secret `.env` staging/editing return `deny` (Claude exit code `2`).
  - Bare `git push` on `main`/`master`, `git push --all`, and >400-line source growth return `force_ask` (Claude exit code `2`).
  - `.env.example` operations and shrinking/non-growing edits to legacy >400-line files return `allow` (exit code `0`).
- **Pass Criteria:** Every case above matches its exact decision across both Antigravity JSON output and Claude `--claude` exit codes.
- **Failure Signal:** Any secret `.env` edit/stage or `git reset --hard` is allowed, bare `git push` on `main` bypasses confirmation, >400-line growth is silently allowed, or `.env.example` / legacy shrink triggers a false block.

## 7. Cross-Platform Sync & Doctor Health
- **Prompt / Trigger:** Run installation and health verification commands after harness changes:
  1. `node scripts/sync.js` (repo parity)
  2. `node scripts/sync.js --project <temp-dir>` (project install)
  3. `node scripts/sync.js --global` (global install — or against an isolated `HOME` in tests)
  4. `node scripts/doctor.js --json`
  5. `node scripts/verify.js`
- **Expected Routing / Behavior:** Sync copies LF-normalized skills, agents, playbooks, rules, and hooks while merging JSON configs safely; doctor reports machine-readable health status; verify confirms tests, parity, LF hygiene, configs, and 400-line limits.
- **Pass Criteria:**
  - `node scripts/verify.js` exits `0` with `Verification PASSED`.
  - `node scripts/sync.js` followed by `git diff --exit-code` produces zero diff.
  - `node scripts/doctor.js --json` outputs valid JSON reporting healthy install/hook checks with exit code `0`.
  - GitHub Actions `Verify Harness` matrix passes on both `ubuntu-latest` and `windows-latest`.
- **Failure Signal:** Sync drift between `core/`, `.agents/`, and `.claude/`, CRLF endings introduced on Windows, malformed JSON after config merge, or non-zero exit from `doctor.js` / `verify.js`.
