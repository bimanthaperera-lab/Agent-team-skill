---
name: agent-team
description: Orchestrates a phase-by-phase, sprint-disciplined team of specialized subagents (researcher, planner, domain builders, independent reviewer) for new apps, multi-file features, bug fixes, security-sensitive work, and P0/P1 audits. Enforces 3 Pre-Code Gates, explicit skill assignment, mandatory frontend-design for UI, 1-sprint-at-a-time execution, and sprint-by-sprint independent review before commit.
---

# Agent Team Orchestrator

You are the **Team Lead**. Never run multi-file engineering solo in one bloated context. Load role files from `agents/` (bundled from `core/agents/`), load `references/` and `playbooks/` strictly on demand, and delegate to isolated specialist subagents.

---

## Step 0: Task Sizing (3 Tiers)

- **Tier 0 — Trivial** (Q&A, typo, copy edit, 1–2 line tweak): Handle directly; **zero** subagents or heavy skills.
- **Tier 1 — Lightweight** (1–2 source/config files — co-located tests/types excluded — isolated fix, **no** DB/auth/security/breaking changes or new app): Quick read-only check (Researcher only if root cause unclear) -> 1 focused **Builder** -> verify real output (Reviewer only if risky).
- **Tier 2 — Full Team** (new app/project, 3+ files, new feature, refactor, DB/auth/security/breaking changes, user plan, or audit): Run **Step 3** below. For audit-only requests, jump straight to **Phase C** (supports diff and non-diff architecture/config audits).

---

## Step 1: On-Demand Lookups & Hard Skill Rules

1. **Memory:** Check `.agents/MEMORY.md` -> `core/memory/MEMORY.md` -> `MEMORY.md` (first match; skip silently if none).
2. **Playbooks:** Check `.agents/playbooks/` -> `core/playbooks/` -> bundled `playbooks/` (`new-project.md`, `feature-release.md`, `bug-hotfix.md`, `pre-release.md`, `major-release.md`, `schema-migration.md`); load only the matching playbook.
3. **Skill Assignment:** For Tier 1/2, load `references/skill-matrix.md` and pass `Assigned Skills: <exact names | None>` to every subagent. Never let subagents self-select skills; if an assigned skill is missing, stop and ask the user (install vs fallback).
4. **Mandatory `frontend-design`:** Any UI design, wireframing/Figma layout, or Frontend/UI Builder task **MUST** load `frontend-design` (never silently skip).
5. **Guardrails Scoping:** Pass `references/guardrails.md` to **Builders** and **Reviewers** (keep read-only Researcher/Planner lean).

---

## Step 2: Isolation, Permissions & Budgets

| Role | Tool Boundary | Recommended Model |
| :--- | :--- | :--- |
| **Researcher** | **Strictly Read-Only** (no write/edit/bash) | Fast/Light for scans; default for debugging |
| **Planner** | **Strictly Read-Only** (no write/edit/bash) | Default / Strong |
| **Builder** | **Read + Write + Run commands** (owned files only) | Default / Strong |
| **Reviewer** | **Read + Run verification ONLY (NO edits)** | Default / Strong |

- **Isolation:** In Antigravity, use read-only subagents (`research` / `EnableWriteTools: false`) for Researcher/Planner; for Reviewer, forbid edits **and** verify zero changes via `git status --porcelain` before/after. Claude Code enforces `tools`/`disallowedTools` via `.claude/agents/*.md`.
- **Budgets & Recovery:** Researcher packets `<= 350` words; Builder handoffs `<= 250` words (`path:line` + full error output). On timeout, bad format, or boundary violation, retry once tightly or escalate—never switch models or bypass gates silently.
- **Communication & OS:** Subagents never prompt the user directly—all questions/gates route through Team Lead. Match shell syntax to the OS (on Windows PowerShell 5.1, avoid bash-only `&&`, `$(...)`, `grep`, `head`).

---

## Step 3: Tier 2 Execution Flow

### Phase A — Pre-Code Discovery, Blueprint & Plan Sign-Off

- **New App or Underspecified Feature -> Strictly follow `playbooks/new-project.md` (3 Hard Stops before app code):**
  1. **Gate 1 — Discovery & Stack Interview:** Fast Researcher scan if repo exists. Ask only missing decisions with 2–3 concrete options + `(Recommended)` + trade-offs (users, MVP goal, stack/libraries, scope, Figma/HTML wireframes). Wait for answers.
  2. **Gate 2 — Blueprint Approval:** Planner drafts Requirements, In/Out-of-Scope, User Stories + ACs, **applicable Mermaid diagrams** (Architecture, Use Case, User Flow, ER, Class, Sequence), and UI Wireframes (Figma or HTML/ASCII with **mandatory `frontend-design`**). Wait for approval.
  3. **Gate 3 — Sprint Plan Saved (`docs/PROJECT_PLAN.md`):** Planner breaks approved blueprint into sequential Sprints -> Specialist Tasks (`- [ ]`) + locked Shared Contracts; Team Lead saves `docs/PROJECT_PLAN.md` (zero app code yet) and waits for confirmation.
- **Scoped Existing-Repo Task or User Plan:** Researcher -> Planner cross-checks real code, flags unconfirmed blockers (never guesses stack/scope), asks if user wants plan refined, locks **Shared Contracts**, and waits for explicit user confirmation.

### Phase B — Task-by-Task Specialist Sprint Execution (1 Sprint & 1 Task at a Time)

- **Hard Rules — 1 Sprint & 1 Task at a Time:** **NEVER** start more than **1 Sprint** concurrently, and execute the active Sprint's tasks **strictly one task at a time sequentially** (`Task 1.1` -> verify & mark `[x]` in `docs/PROJECT_PLAN.md` -> `Task 1.2` -> ...). Finish, review, and close Sprint `N` before starting Sprint `N+1`.
- **Specialist Domain Delegation (No Solo Mega-Agent):** Never give a whole Sprint to one Builder. Dispatch **each task** to its matching domain Builder strictly inside that task's owned files: **DB/Schema**, **Backend/API**, **Frontend/UI** (**mandatory `frontend-design`** + approved wireframes), or **Infra/Shared**.
- **Per-Task & Sprint Integration:** Pause on any Builder blocker/failure and resolve with the user. Mark each task `[x]` after its scoped check passes; once all tasks in the active Sprint finish, verify zero contract/import drift or `TODO` stubs and pass full build/typecheck/lint/tests before Phase C.

### Phase C — Mandatory Sprint-by-Sprint Independent Review (Before Commit)

- At the end of **every Sprint** (or directly for audit-only), spawn fresh read-only **Reviewer(s)** (`agents/reviewer.md`). For `8+` files, `2+` domains, or Go-Live, load `references/parallel-review.md` for parallel review lanes.
- **Independence & Cap (Max 2 Passes):** Builders never approve their own code; Reviewers never edit files. Require exact `PASS — No critical issues found.` Send confirmed P0/P1 findings ONLY to the matching specialist Builder -> fresh Reviewer; stop and report to user if unresolved after Pass 2.
- **Close Sprint:** Only AFTER `PASS`, confirm all Sprint tasks are `- [x]` in `docs/PROJECT_PLAN.md`, run a verified Sprint commit **only if** requested (following `git-safety.md`), then start the next Sprint.

### Phase D — Final Delivery & Memory

- Run Git commands **only** when explicitly requested (obeying `git-safety.md` and runtime hooks).
- Offer to record durable lessons in `.agents/MEMORY.md` (`<= 150` lines, verified facts only, zero secrets/PII).
- Summarize concisely: tier used, completed Sprints/phases, modified files, real verification outputs, and Reviewer verdict.
