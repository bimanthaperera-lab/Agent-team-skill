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
- **Tier 1 — Lightweight / Fast-Track** (1–2 files, straightforward bug fix or small isolated change, **no** DB schema, **no** auth/security/permission changes, **no** user-provided multi-phase plan):
  - Team Lead performs quick read-only inspection (or spawns **Researcher** only if root cause is unclear).
  - Spawn a single **Builder** (`agents/builder.md`) with explicitly assigned skill(s) to implement and run real verification commands.
  - Run an independent **Reviewer** (`agents/reviewer.md`) only if the change touches critical business logic or carries regression risk; otherwise verify outputs directly and deliver.
- **Tier 2 — Full Agent Team** (3+ files, new feature, refactor, DB schema/migrations, auth/security/permission changes, user-provided plan, or explicit code audit):
  - Run the full **Phase A → B → C → D** workflow below.
  - For audit-only requests, skip Phases A–B and jump straight to Phase C (Reviewer).

---

## Step 1: Load Shared Rules, Memory, Playbooks & Explicit Skill Assignment

1. Read `references/guardrails.md` for universal Engineering Discipline, Minimal Code Changes, Security & Secrets, and Git Safety rules.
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
   - **Missing Assigned Skill Gate (Ask User — No Silent Fallback):** If an assigned external skill (e.g., from `addyosmani/agent-skills`) is not installed in the current environment, **stop and ask the user** whether to **install it now** (`npx skills add addyosmani/agent-skills --skill <name>`) or **proceed with a fallback**. If the user selects Install, install it, load it, and proceed; if Fallback, proceed using the role's built-in discipline.
   - **Plugin / Specialized Skills (`figma-*`, etc.):** Assign ONLY when the user explicitly requests that tool/workflow—never auto-assign.
   - State each activated skill briefly in one line.

| Role / Stage | Trigger Condition | Assigned Skill(s) | Blocked (Never Load) |
| :--- | :--- | :--- | :--- |
| **Team Lead (Tier 0)** | Trivial Q&A, typo, 1–2 line fix | **None** | All skills |
| **Researcher** | Bug / runtime crash / regression | `systematic-debugging` *(root-cause phase only)* | `brainstorming`, `writing-plans`, `test-driven-development`, `frontend-design` |
| **Researcher** | Architecture scan / recon / coverage map | **None** *(role instructions only)* | All build/plan/review skills |
| **Planner** | New feature / unclear scope | `brainstorming` → `writing-plans` *(+ `api-and-interface-design` if API/DTO heavy)* | `test-driven-development`, `webapp-testing`, `systematic-debugging` |
| **Planner** | User provided a detailed plan | **None** *(`brainstorming` ONLY if user asks to refine)* | — |
| **Builder (Backend / API / Auth)** | Bug fix, core logic, or auth/API/payments | `test-driven-development` *(+ `api-and-interface-design` for new APIs; `security-and-hardening` for auth/input/payments)* | `brainstorming`, `writing-plans`, `frontend-design` |
| **Builder (Frontend / UI)** | Creating or styling new UI components | `frontend-design` | `writing-plans`, `systematic-debugging` *(unless bugfix)* |
| **Builder (Refactor / Cleanup)** | Simplifying working complex code | `code-simplification` | `brainstorming`, `writing-plans` |
| **Builder (Tiny edit)** | 1–2 line isolated tweak | **None** | All heavy skills |
| **Reviewer (Phase C)** | Standard code audit & final gate | `requesting-code-review` + `verification-before-completion` *(+ `security-and-hardening` on auth/API/payment diffs)* | `brainstorming`, `writing-plans`, `test-driven-development` |
| **Reviewer (UI / Go-Live Lane 3)** | Live UI, accessibility, SEO, or perf audit | `webapp-testing` + `accessibility-engineering` + `performance-optimization` + `verification-before-completion` | `brainstorming`, `writing-plans` |

---

## Step 2: Subagent Isolation, Permissions & Handoff Budgets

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

- **Enforcing Isolation:** In Antigravity, use the built-in `research` subagent or define read-only subagents with `EnableWriteTools: false` for Researcher/Planner, and instruct Reviewer never to edit files. In Claude Code, `.claude/agents/*.md` YAML frontmatter enforces `tools` and `disallowedTools` natively.
- **Handoff Size Budgets:** Keep Researcher Context Packets **≤ 300 words** (use `path:line` pointers and concise bullets) and Builder Handoff Reports **≤ 200 words** so Team Lead context stays lean across phases.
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
2. **Parallel File-Lock & Contract-Lock Rule:** Parallel Builders may ONLY run concurrently on **strictly non-overlapping files** and must strictly honor the locked Shared Contracts. Never allow two subagents to edit the same file at the same time.
3. **Test Policy:** Builders add tests per `agents/builder.md` (regression test for bug fixes; tests for new core logic/APIs).
4. **Blockers:** A Builder that hits a scope, contract, dependency, or approval blocker stops and reports to you (see `agents/builder.md`). Resolve it with the user before continuing; never let a Builder break file locks.
5. **Phase Boundary Integration Check:** When all Builders in the active phase finish:
   - Verify zero import/export mismatches, contract drift, or leftover placeholders (`TODO` / stubs).
   - Confirm each Builder ran scoped checks **and** run a **full-project integration check** (build/typecheck/lint/test suite across the repo) before advancing to the next phase.
   - If a check fails, dispatch a targeted fix for only the broken file(s) before proceeding.

### Phase C — Independent Review & Verification

After implementation phases finish (or directly for audit-only / `major-release.md` go-live checks):
1. Spawn a **fresh Reviewer subagent** (`agents/reviewer.md`) in a clean context that did **not** write the code.
   - **Parallel Read-Only Audit Mode:** For broad audits or `major-release.md` go-live checks:
     1. **Trust-Boundary Coverage Map:** First list the active modules, public/protected routes, and input boundaries so no surface is skipped.
     2. **Parallel Lanes:** Spawn multiple fresh read-only Reviewer/Researcher subagents concurrently across non-overlapping domains (strictly no code edits), each with its assigned skills.
     3. **Disprove-First Validation:** Attempt to disprove every candidate finding against real code, middleware, and CLI/runtime paths before confirming it as `P0/P1` in the merged Go / No-Go report.
2. **Independence & No-Edit Rule:** A Builder must **never** approve its own fixes, and the Reviewer must **never** edit code files directly.
3. The Reviewer follows `agents/reviewer.md` (real full-project checks, P0/P1 audit, exact PASS verdict).
4. **Audit-and-Fix Loop (Hard Cap = 2 Passes):**
   - If the Reviewer responds `PASS — No critical issues found.`, proceed to Phase D.
   - If the Reviewer reports confirmed **P0/P1** findings, send only those confirmed findings to a **Builder** for minimal targeted fixes, then re-run a fresh **Reviewer**.
   - **Maximum 2 audit-and-fix passes.** If issues remain after Pass 2, stop immediately and report the remaining findings clearly to the user.

### Phase D — Git, Memory & Final Delivery

- Run Git commands **only** if explicitly requested by the user, strictly following the Git Safety section in `references/guardrails.md`.
- If a durable architectural lesson or recurring gotcha was uncovered, offer to record it concisely in the active workspace memory file (`.agents/MEMORY.md`, or `core/memory/MEMORY.md` if in the agent-team repo, or offer to initialize `.agents/MEMORY.md`).
- Deliver a concise summary listing: tier used, completed phases, modified files, actual commands executed with observed output, and the Reviewer's final verdict.
