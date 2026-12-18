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
| **Planner** | **Strictly Read-Only** (no write/edit/bash) | **Default / Strong ONLY** *(never Fast/Light/`flash` for diagrams or plans)* |
| **Builder** | **Read + Write + Run commands** (owned files only) | Default / Strong |
| **Reviewer** | **Read + Run verification ONLY (NO edits)** | Default / Strong |

- **Isolation:** In Antigravity, use read-only subagents (`research` / `EnableWriteTools: false`) for Researcher/Planner; for Reviewer, forbid edits **and** verify zero changes via `git status --porcelain` before/after. Claude Code enforces `tools`/`disallowedTools` via `.claude/agents/*.md`.
- **Budgets & Recovery (No Silent Parent Takeover):** Researcher packets `<= 350` words; Builder handoffs `<= 250` words (`path:line` + full error output). If any subagent (single or parallel) times out, hits model/quota errors, returns malformed output, or violates file boundaries, **STOP immediately** — **NEVER silently take over and edit/build the subagent's assigned files directly in the parent Team Lead context**, and never silently proceed or switch models; preserve `git status`, report clearly what timed out/failed, and wait for explicit user direction (retry subagent, run sequentially, switch model, or authorize direct takeover).
- **Communication & OS:** Subagents never prompt the user directly—all questions/gates route through Team Lead. Match shell syntax to the OS (on Windows PowerShell 5.1, avoid bash-only `&&`, `$(...)`, `grep`, `head`).

---

## Step 3: Tier 2 Execution Flow

### Phase A — Pre-Code Discovery, Blueprint & Plan Sign-Off (**ZERO App Code Until Approved**)

- **Hard Rule — Zero Code Before Saved Plan Sign-Off:** **NEVER** create or edit application code files until discovery questions are answered, any required diagrams/wireframes are reviewed, the planning docs (`docs/BLUEPRINT.md` + `docs/PLAN.md` for new apps; `docs/PLAN.md` for existing-repo Tier 2 tasks, plus `docs/TEST_CASES.md` whenever testable logic/APIs/auth/bugfixes exist) are saved, and the user explicitly approves them.
- **New App or Underspecified Feature -> Strictly follow `playbooks/new-project.md` (3 Hard Stops before app code):**
  1. **Gate 1 — Discovery & Stack Interview:** Fast Researcher scan if repo exists. Ask only missing decisions with 2–3 concrete options + `(Recommended)` + trade-offs (users, MVP goal, stack/libraries, scope, Figma/HTML wireframes). Wait for answers.
  2. **Gate 2 — Blueprint Approval -> Save `docs/BLUEPRINT.md` (Default / Strong Model ONLY):** Planner (running on a **Default / Strong model — never Fast/Light/`flash`**, loading `references/diagram-standards.md`) drafts Requirements, In/Out-of-Scope, User Stories + ACs, **applicable diagrams** (**SVG** for Use Case & Site Map -> Team Lead saves `docs/diagrams/*.svg` for preview; **Mermaid** for Architecture, User Flow, ER, Sequence; skip `N/A` types), and UI Wireframes (Figma or HTML/ASCII with **mandatory `frontend-design`**). Wait for approval, then Team Lead saves **`docs/BLUEPRINT.md`** alongside `docs/diagrams/*.svg` (zero app code yet).
  3. **Gate 3 — Sprint Plan & Test Cases Saved (`docs/PLAN.md` + `docs/TEST_CASES.md`):** Planner breaks approved blueprint into sequential Sprints -> Specialist Tasks (`- [ ]`) + locked Shared Contracts and drafts concise **`docs/TEST_CASES.md`** (`TC-ID | Task/AC | Type [Happy/Edge/Negative-Security] | Input/Precondition | Expected Observable Result`) when testable logic exists (skip only if pure static copy/CSS or no test runner applies); Team Lead saves both (zero app code yet) and waits for explicit user confirmation before Phase B.
- **Existing (Brownfield) App — Tier 2 Task or User Plan:**
  1. **Read-Only Discovery & Scope Interview:** Researcher inspects real code, stack, and affected surfaces. Team Lead asks the user clarifying questions for any missing scope, edge cases, or design choices (2–3 concrete options + `(Recommended)` — never guess) and waits for answers.
  2. **Plan & Save (`docs/PLAN.md` + `docs/TEST_CASES.md` — Zero Code Yet):** Planner (**Default / Strong model ONLY**) cross-checks real code, locks **Shared Contracts**, includes applicable diagrams if architecture/routes/use-cases/flow/data change (per `references/diagram-standards.md`: SVG Use Case & Site Map -> Team Lead saves `docs/diagrams/*.svg`; Mermaid for Architecture/User Flow/ER/Sequence), breaks work into ordered specialist tasks (`- [ ]`), and drafts concise **`docs/TEST_CASES.md`** (`TC-ID | Task/AC | Type [Happy/Edge/Negative-Security] | Input/Precondition | Expected Observable Result`) when testable logic/APIs/auth/bugfixes exist. Team Lead saves **`docs/PLAN.md`** and **`docs/TEST_CASES.md`** (when applicable; never touches app code yet) and waits for explicit user confirmation before Phase B.

### Phase B — Task-by-Task Specialist Sprint Execution (1 Sprint & 1 Task at a Time)

- **Hard Rules — 1 Sprint & 1 Task at a Time:** **NEVER** start more than **1 Sprint** concurrently, and execute the active Sprint's tasks **strictly one task at a time sequentially** (`Task 1.1` -> verify & mark `[x]` in `docs/PLAN.md` -> `Task 1.2` -> ...). Finish, review, and close Sprint `N` before starting Sprint `N+1`.
- **Specialist Domain Delegation (No Solo Mega-Agent):** Never give a whole Sprint to one Builder. Dispatch **each task** to its matching domain Builder strictly inside that task's owned files: **DB/Schema**, **Backend/API**, **Frontend/UI** (**mandatory `frontend-design`** + approved wireframes), or **Infra/Shared**. When `docs/TEST_CASES.md` exists, Builders must implement the exact approved `TC-*` cases with real behavior assertions (no fake/mock-only tests; never silently delete, skip, or weaken an approved `TC-*` to pass).
- **Per-Task & Sprint Integration:** On any Builder timeout, failure, or blocker, **stop immediately without silently taking over the Builder's edits in the parent context**, preserve `git status`, and ask the user how to proceed. Mark each task `[x]` after its scoped check passes; if any approved task changes an agreed API route, DTO, exported symbol, DB schema, or `TC-*` case, update **Locked Shared Contracts** in `docs/PLAN.md` (and `docs/TEST_CASES.md` / `docs/BLUEPRINT.md` as applicable) so future Sprints never read stale docs. Once all tasks in the active Sprint finish, verify zero contract/import drift or `TODO` stubs and pass full build/typecheck/lint/tests before Phase C.

### Phase C — Mandatory Sprint-by-Sprint Independent Review (Before Commit)

- At the end of **every Sprint** (or directly for audit-only), spawn fresh read-only **Reviewer(s)** (`agents/reviewer.md`). For `8+` files, `2+` domains, or Go-Live, load `references/parallel-review.md` for parallel review lanes. When `docs/TEST_CASES.md` exists, Reviewer(s) cross-check implemented tests 1:1 against approved `TC-*` cases and flag missing `TC-*`, skipped/weakened assertions, or mock-only fake tests as `P1`.
- **Independence & Cap (Max 2 Passes):** Builders never approve their own code; Reviewers never edit files. Require exact `PASS — No critical issues found.`; stop and report to user if unresolved after Pass 2.
- **Mandatory User Approval Before Fixing ANY Review Findings (`P0`/`P1`/`P2`):** Whenever Reviewer(s) report **any** findings (`P0`, `P1`, or noted `P2`/minor issues), **STOP immediately — NEVER silently auto-fix or dispatch a Builder without asking the user**. Present deduplicated findings clearly (severity, `path:line`, impact, evidence, minimal fix option) and wait for explicit user approval on which items to fix; only after approval dispatch the matching specialist Builder for ONLY the user-approved items, then re-run fresh Reviewer(s) (hard cap: 2 passes).
- **Close Sprint & Fresh-Chat Handover:** Only AFTER `PASS`, ensure any changed API routes, DTOs, exported symbols, DB schemas, or approved `TC-*` cases are synced into **Locked Shared Contracts** in `docs/PLAN.md` (and `docs/TEST_CASES.md` / `docs/BLUEPRINT.md` as applicable) so future Sprints never read stale docs, confirm all Sprint tasks are `- [x]` in `docs/PLAN.md`, and run a verified Sprint commit **only if** requested (following `git-safety.md`). Then offer to record durable gotchas/conventions in `.agents/MEMORY.md` (`<= 150` lines) and print a **ready-to-paste Next-Sprint Handover Prompt** recommending a **fresh conversation** for Sprint `N+1` (e.g., `"Read docs/PLAN.md, docs/TEST_CASES.md (if present), (and docs/BLUEPRINT.md as needed) + .agents/MEMORY.md, and start Sprint N+1"` — avoiding context bloat and drift across Sprints).

### Phase D — Final Delivery & Memory

- Run Git commands **only** when explicitly requested (obeying `git-safety.md` and runtime hooks).
- Offer to record durable lessons in `.agents/MEMORY.md` (`<= 150` lines, verified facts only, zero secrets/PII).
- Summarize concisely: tier used, completed Sprints/phases, modified files, real verification outputs, and Reviewer verdict.
