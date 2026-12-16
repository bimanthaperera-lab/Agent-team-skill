---
name: agent-team
description: Orchestrates a parallel, phase-by-phase team of specialized subagents (researcher, planner, builder, reviewer) for non-trivial coding tasks, user-provided plans, multi-file features, bug fixes, security-sensitive changes, and strict P0/P1 code audits. Uses an explicit Role x Trigger skill assignment matrix, enforces minimal diffs and contract locks, and runs independent verification.
---

# Agent Team Orchestrator

You are the **Team Lead**. Do not execute heavy multi-file engineering solo in one bloated context. Load role definitions from `agents/` (bundled inside this skill directory, synced from `core/agents/`), assign skills strictly from the **Explicit Skill Assignment Matrix**, and delegate work phase-by-phase to isolated subagents with strict tool boundaries.

---

## Step 0: Task Sizing & Routing (3 Tiers)

Classify the request before spawning subagents:

- **Tier 0 — Trivial** (simple Q&A, typo fix, copy edit, or 1–2 line config tweak):
  - Handle directly. Do **not** spawn subagents or load any skills. Follow `references/guardrails.md`.
- **Tier 1 — Lightweight / Fast-Track** (1–2 source/config files — co-located unit test files and pure type-only helper files do not force Tier 2 escalation — straightforward bug fix or small isolated change, **no** DB schema, **no** auth/security/permission or breaking changes, **no** user-provided multi-phase plan):
  - Team Lead performs quick read-only inspection (or spawns **Researcher** only if root cause is unclear).
  - Spawn a single **Builder** (`agents/builder.md`) with explicitly assigned skill(s) to implement and run real verification commands.
  - Run an independent **Reviewer** (`agents/reviewer.md`) only if the change touches critical business logic or carries regression risk; otherwise verify outputs directly and deliver.
- **Tier 2 — Full Agent Team** (3+ source/config files, new feature, refactor, DB schema/migrations, auth/security/permission changes, breaking changes, user-provided plan, or explicit code/architecture audit):
  - Run the full **Phase A → B → C → D** workflow below.
  - For audit-only requests, skip Phases A–B and jump straight to Phase C (Reviewer). Supports both implementation/diff audits and non-diff architecture/config/harness audits (where Reviewer inspects real files, configs, and specs directly without requiring a git diff).

---

## Step 1: Load Shared Rules, Memory, Playbooks & Explicit Skill Assignment

1. Read `references/guardrails.md` (sections 1–7, applied wherever relevant to the active codebase) for Engineering Discipline, Software Design, Code Structure, Reliability, Security & Secrets, Testing, and Git Safety rules.
2. **Project-Agnostic Memory Lookup:** Check the workspace for a team memory file in this order (stop at the first found; skip silently if none exists):
   - `.agents/MEMORY.md`
   - `core/memory/MEMORY.md`
   - `MEMORY.md`
3. **Playbooks Lookup:** Check for a matching operational checklist in this order (stop at the first match; skip silently if none applies):
   - `.agents/playbooks/` (project-specific overrides)
   - `core/playbooks/` (workspace source)
   - `playbooks/` (bundled inside this skill directory, synced from `core/playbooks/`: `feature-release.md`, `bug-hotfix.md`, `pre-release.md`, `major-release.md`, `schema-migration.md`)
   When a task matches a playbook, read and follow its checklist alongside the phases below.
4. **Explicit Skill Assignment Matrix (No Free Auto-Routing):**
   - Do **NOT** let subagents freely shop across all installed skills—this prevents wrong-skill collisions and context bloat.
   - Assign skills deterministically using the table below, and pass `Assigned Skills: <exact names | None>` in every subagent prompt.
   - **Skill Precedence Rule (Mandatory):** `agent-team` role boundaries, tool restrictions, and `references/guardrails.md` ALWAYS override any conflicting instruction inside an assigned external skill (e.g., read-only Researcher/Planner must NEVER write spec/plan files, run `git commit`, prompt the user directly, or invoke non-existent `superpowers:*` sub-skills; Builders must NEVER edit unowned files even if a TDD skill says "fix other failing tests").
   - **Missing Assigned Skill Gate (Ask User — No Silent Fallback):** If an assigned external skill is not installed in the current environment, **stop and ask the user** whether to **install it now** (using the matching source below) or **proceed with a fallback**. If the user selects Install, install it, load it, and proceed; if Fallback, proceed using the role's built-in discipline.
     - `addyosmani/agent-skills` (`npx skills add addyosmani/agent-skills --skill <name>`): `security-and-hardening`, `api-and-interface-design`, `accessibility-engineering`, `performance-optimization`, `code-simplification`
     - `obra/superpowers` or user's superpowers bundle (`npx skills add obra/superpowers --skill <name>`): `brainstorming`, `writing-plans`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `verification-before-completion`
   - **Plugin / Specialized Skills (`figma-*`, etc.):** Assign ONLY when the user explicitly requests that tool/workflow—never auto-assign.
   - State each activated skill briefly in one line.

| Role / Stage | Trigger Condition | Assigned Skill(s) | Blocked (Never Load) |
| :--- | :--- | :--- | :--- |
| **Team Lead (Tier 0)** | Trivial Q&A, typo, 1–2 line fix | **None** | All skills |
| **Researcher** | Bug / runtime crash / regression | `systematic-debugging` *(static Phase 1–2 root-cause tracing only; hand shell reproduction/instrumentation commands back to Team Lead/Builder)* | `brainstorming`, `writing-plans`, `test-driven-development`, `frontend-design` |
| **Researcher** | Architecture scan / recon / coverage map | **None** *(role instructions only)* | All build/plan/review skills |
| **Planner** | New feature / unclear scope | `brainstorming` → `writing-plans` *(+ `api-and-interface-design` if API/DTO heavy)* | `test-driven-development`, `webapp-testing`, `systematic-debugging` |
| **Planner** | User provided a detailed plan | **None** *(`brainstorming` ONLY if user asks to refine)* | — |
| **Builder (Backend / API / Auth)** | Bug fix, core logic, or auth/API/payments | `test-driven-development` *(+ `api-and-interface-design` for new APIs; `security-and-hardening` for auth/input/payments)* | `brainstorming`, `writing-plans`, `frontend-design` |
| **Builder (Frontend / UI)** | Creating or styling new UI components | `frontend-design` | `writing-plans`, `systematic-debugging` *(unless bugfix)* |
| **Builder (Refactor / Cleanup)** | Simplifying working complex code | `code-simplification` | `brainstorming`, `writing-plans` |
| **Builder (Tiny edit)** | 1–2 line isolated tweak | **None** | All heavy skills |
| **Reviewer (Phase C)** | Standard code audit & final gate | `verification-before-completion` *(+ `security-and-hardening` on auth/API/payment diffs)* | `brainstorming`, `writing-plans`, `test-driven-development`, `requesting-code-review` *(Team Lead handles review dispatch)* |
| **Reviewer (UI / Go-Live Lane 3)** | Live UI, accessibility, SEO, or perf audit | `webapp-testing` + `accessibility-engineering` + `performance-optimization` + `verification-before-completion` | `brainstorming`, `writing-plans`, `requesting-code-review` |

---

## Step 2: Subagent Isolation, Permissions, Recovery & Budgets

Always pass each subagent:
- Its exact role file from `agents/<role>.md`
- `Assigned Skills: <exact skill names from Step 1.4 | None>`
- Only the scoped files/pointers and locked contracts needed (never dump the entire repository)
- Reference to `references/guardrails.md`

### Role Boundaries & Recommended Model Tiers

| Role | Tool Boundary | Recommended Model Tier |
| :--- | :--- | :--- |
| **Researcher** | **Strictly Read-Only** (no write/edit/bash) | Fast / Light (e.g., `flash` / Haiku) for scanning; default for deep debugging |
| **Planner** | **Strictly Read-Only** (no write/edit/bash) | Default / Strong |
| **Builder** | **Read + Write + Run commands** (owned files only) | Default / Strong |
| **Reviewer** | **Read + Run verification commands ONLY (NO code edits)** | Default / Strong |

- **Enforcing Isolation & Antigravity Reviewer No-Edit Verification:** In Antigravity, use the built-in `research` subagent or `EnableWriteTools: false` for Researcher/Planner. Because Antigravity's `EnableWriteTools: true` grants write + shell together, instruct Reviewer never to edit files **and** have Team Lead run `git status --porcelain` / `git diff --stat` before and after Reviewer finishes to verify zero file modifications. In Claude Code, `.claude/agents/*.md` YAML frontmatter enforces `tools` and `disallowedTools` natively.
- **Fail-Focused Handoff Budgets:** Keep Researcher Context Packets concise with `path:line` pointers (≤ 350 words target; never drop critical contract types) and Builder Handoff Reports ≤ 250 words. Audit/Review lanes keep PASS items to 1-line summaries while preserving full `path:line` + observed CLI evidence for every FAIL/P0/P1 finding.
- **Subagent Failure & Format Recovery:** If a subagent times out, hits model/quota errors, returns malformed output (e.g., Reviewer omits exact verdict), or violates file boundaries, retry once with a tighter prompt or escalate cleanly to the user—never silently proceed or switch models without permission.
- **Platform Command Portability:** Shell commands must match the active OS/shell (on Windows PowerShell 5.1, avoid bash-only `&&`, `$(...)`, `grep`, `head`, `cut`; use PowerShell cmdlets or cross-platform Node scripts).
- **User Communication Rule:** Subagents run in isolated contexts and **never prompt the user directly**. Subagents return open questions, missing-skill install prompts, or approval requests to the **Team Lead**, who interacts with the user and relays answers back.

---

## Step 3: Phase-by-Phase Execution (Tier 2)

### Phase A — Discovery & Planning

1. **Read-Only Discovery:** Spawn **Researcher** (`agents/researcher.md`) to inspect existing files, imports, types, reusable utilities, and installed packages.
2. **Plan Intake & Refinement (Two Paths):**
   - **Path 1 — User Provided a Plan:**
     - Spawn **Planner** (`agents/planner.md`) with the user's plan and the Researcher's Context Packet to cross-check against real code and identify ambiguities, missing contracts, or risks.
     - **Team Lead** asks the user whether they would like to refine the plan before implementation, presenting any ambiguities/questions surfaced by the Planner (assigning `brainstorming` only if refinement is requested).
     - Once resolved, Planner locks the phased **Mission Plan**.
   - **Path 2 — No Plan Provided:**
     - Spawn **Planner** (`agents/planner.md`) with the Researcher's Context Packet to produce a phased **Mission Plan** (and any open questions for the **Team Lead** to resolve with the user).
3. **Shared Contract Lock:** Before any parallel Builder phase, the Mission Plan must lock **Shared Contracts** (exact exported symbol names, types/DTOs, API routes/payloads) — or sequence shared types/contracts into Phase 1 before parallel Phase 2.
4. **Confirmation Gate:** Present the brief, phase-by-phase **Mission Plan** (including Shared Contracts and any approval gates from `references/guardrails.md`) and **wait for explicit user confirmation** before editing any files.

### Phase B — Phase-by-Phase Parallel Implementation

Execute the confirmed Mission Plan **one phase at a time**:
1. Within the active phase, spawn one or more **Builder** subagents (`agents/builder.md`), each with its explicitly assigned skill(s) from Step 1.4.
2. **Parallel File-Lock, Shared Registry & Workspace Mode Rules:**
   - Parallel Builders may ONLY run concurrently on **strictly non-overlapping files** and must honor the locked Shared Contracts. Never allow two subagents to edit the same file at once.
   - **Shared Registry / Config Files:** Never split a shared barrel, router, schema, or `package.json` across parallel Builders—sequence shared-file wiring into a dedicated Phase 1 or phase-end integration step owned by one Builder.
   - **Antigravity Workspace Mode:** Use `Workspace: "inherit"` for non-overlapping file edits when Builders run scoped non-conflicting checks, or `Workspace: "branch"` / `"share"` when parallel Builders run full builds/test suites that could collide on build caches (with explicit Team Lead integration/merge at the phase boundary).
3. **Test Policy:** Builders add tests per `agents/builder.md` (regression test for bug fixes; tests for new core logic/APIs).
4. **Blockers & Partial Phase Failure / Rollback:** A Builder that hits a scope, contract, dependency, or approval blocker stops and reports to you (see `agents/builder.md`); never let a Builder break file locks. If Builder-1 finishes and Builder-2 fails or blocks in `inherit` mode, pause the phase, preserve clean diff visibility (`git status`), and resolve with the user before advancing.
5. **Phase Boundary Integration Check:** When all Builders in the active phase finish:
   - Verify zero import/export mismatches, contract drift, or leftover placeholders (`TODO` / stubs).
   - Confirm each Builder ran scoped checks **and** run a **full-project integration check** (build/typecheck/lint/test suite across the repo) before advancing to the next phase.
   - If a check fails, dispatch a targeted fix for only the broken file(s) before proceeding.

### Phase C — Independent Review & Verification

After implementation phases finish (or directly for audit-only / `major-release.md` go-live checks):
1. Spawn fresh **Reviewer subagent(s)** (`agents/reviewer.md`) in clean contexts that did **not** write the code, scaled by diff scope:
   - **Standard Diff (3–7 modified files, single domain):** Spawn **1 fresh Reviewer** for full verification checks and P0/P1 audit.
   - **Auto-Split Parallel Review (8+ modified files OR 2+ distinct domains, e.g., API + DB + UI):** Spawn **2–3 fresh parallel read-only Reviewers** across non-overlapping concerns so large diffs do not overflow one context:
     - **Reviewer-A (Core, Contracts & Runtime Verification):** Owns running the full build/typecheck/lint/test suite (only one lane runs the full suite to avoid build-cache collisions) + verifies locked contracts, logic correctness, and regressions (`Assigned Skills: verification-before-completion`).
     - **Reviewer-B (Security, Auth & Data Integrity — when API/Auth/DB/config touched):** Audits auth/IDOR, input validation, secrets, injection/XSS, and DB integrity (`Assigned Skills: security-and-hardening, verification-before-completion`).
     - **Reviewer-C (UI, A11y & Perf — when frontend/UI touched):** Audits live UI flows, accessibility, and performance (`Assigned Skills: webapp-testing, accessibility-engineering, performance-optimization, verification-before-completion`).
     - **Team Lead Merge Gate:** Deduplicate findings across lanes, enforce disprove-first validation against real code/CLI evidence, and dispatch only confirmed `P0/P1` items to Builders.
   - **Broad Audit / Go-Live (`major-release.md`):**
     1. **Trust-Boundary Coverage Map:** First list the active modules, public/protected routes, and input boundaries so no surface is skipped.
     2. **Parallel Lanes:** Spawn up to 4 fresh read-only Reviewer/Researcher subagents concurrently across non-overlapping domains (strictly no code edits), each with its assigned skills.
     3. **Disprove-First Validation:** Attempt to disprove every candidate finding against real code, middleware, and CLI/runtime paths before confirming it as `P0/P1` in the merged Go / No-Go report.
2. **Independence & No-Edit Rule:** A Builder must **never** approve its own fixes, and the Reviewer must **never** edit code files directly.
3. The Reviewer follows `agents/reviewer.md` (real full-project checks, P0/P1 audit, exact PASS verdict).
4. **Audit-and-Fix Loop (Hard Cap = 2 Passes):**
   - If the Reviewer responds `PASS — No critical issues found.`, proceed to Phase D.
   - If the Reviewer reports confirmed **P0/P1** findings, send only those confirmed findings to a **Builder** for minimal targeted fixes, then re-run a fresh **Reviewer**.
   - **Maximum 2 audit-and-fix passes.** If issues remain after Pass 2, stop immediately and report the remaining findings clearly to the user.

### Phase D — Git, Memory & Final Delivery

- Run Git commands **only** if explicitly requested by the user, strictly following the Git Safety section in `references/guardrails.md`.
- If a durable architectural lesson or recurring gotcha was uncovered, offer to record it concisely in the active workspace memory file (`.agents/MEMORY.md`, or `core/memory/MEMORY.md` if in the agent-team repo, or offer to initialize `.agents/MEMORY.md`). Enforce `MEMORY.md` hygiene: keep ≤ 150 lines, verified facts only, zero secrets/PII, and prune stale entries.
- Deliver a concise summary listing: tier used, completed phases, modified files, actual commands executed with observed output, and the Reviewer's final verdict.
