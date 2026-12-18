# Playbook: New Project / Major Feature (3-Gate Discovery & Specialist Sprints)

Use when building a **new app/project** or a **major feature with underspecified requirements, stack, or UI**. Do **not** write application code until all 3 Pre-Code Gates are explicitly approved by the user.

---

## Pre-Code Gate 1 — Discovery & Stack Interview (Team Lead — HARD STOP #1)

1. **Brownfield Check First:** If an existing repo/manifest exists, run a fast read-only **Researcher** scan so you never re-ask known stack, packages, or architecture facts.
2. **Ask Only Missing Decisions** (use structured options like `ask_question` when available) with **2–3 concrete options + a `(Recommended)` pick + 1-line trade-offs**:
   - **Target Users & Core MVP Goal:** Who uses this and what primary problem must v1 solve?
   - **Tech Stack & Key Libraries:** Framework, DB/ORM, Auth, UI/Styling, State, Testing (confirm missing choices only).
   - **Scope Boundary:** Must-have MVP features vs explicit v2/Non-Goals.
   - **Constraints:** Deployment target, roles/permissions, third-party integrations, visual direction.
   - **UI Wireframes *(when UI screens exist)*:**
     1. **Figma Wireframes** *(when Figma MCP/plugin is connected)* — draw key screens in Figma for approval.
     2. **Quick In-Chat Wireframes** *(HTML/ASCII layout)* — fast fallback when Figma is not connected.
     3. **Skip Wireframes** — proceed from User Flow + Requirements directly.
3. **Hard Stop:** Wait for user answers before designing architecture or writing any plan. Never invent stack, libraries, auth, DB, or MVP scope.

---

## Pre-Code Gate 2 — Requirements, Diagrams & Wireframes Blueprint (Planner + Team Lead — HARD STOP #2)

Using Gate 1 answers, **Planner** (read-only, **Default / Strong model ONLY — never Fast/Light/`flash`** so architecture and diagrams are accurate before any code is written) drafts the blueprint **before** breaking work into sprints:

1. **Requirements Analysis:** Concise Functional + Non-Functional requirements.
2. **In-Scope (MVP) & Out-of-Scope:** Explicit boundary list to prevent scope creep.
3. **User Stories & Acceptance Criteria:** `As a <role>, I want <goal>, so that <value>` with testable ACs.
4. **Applicable Diagrams Only (Zero Bloat — skip N/A diagrams; follow `references/diagram-standards.md`):**
   - **Site Map / Information Architecture (Standalone SVG -> `docs/diagrams/sitemap.svg`):** Top-down color-coded org-chart sitemap *(when web or multi-page UI apps exist)*.
   - **Use Case Diagram (Standalone SVG -> `docs/diagrams/use-case.svg`):** Classic 3-column UML stick-figure actors, system boundary, elliptical use cases, and `<<include>>`/`<<extend>>` relationships *(role/capability-driven apps)*.
   - *(Read-only Planner outputs raw `<svg>` blocks -> Team Lead saves them to `docs/diagrams/*.svg` for visual preview during Gate 2 review and embeds them in `docs/BLUEPRINT.md`; zero app code written.)*
   - **System Architecture (Mermaid `flowchart TD` / `flowchart LR`):** Client, API/Services, DB, Auth, external services *(new apps & multi-layer features)*.
   - **User Flow / Journey (Mermaid `flowchart LR` / `stateDiagram-v2`):** *(when UI screens or multi-step flows exist)*.
   - **ER Diagram (Mermaid `erDiagram`):** Entities, PK/FK, cardinalities *(ONLY when a database/data model exists)*.
   - **Sequence Diagram (Mermaid `sequenceDiagram`):** *(ONLY when Auth, Payments, Webhooks, or multi-step async API flows exist)*.
5. **UI Wireframes *(when UI exists and not skipped)*:**
   - **MANDATORY `frontend-design` skill:** Load `frontend-design` for visual direction and wireframe design (if missing, stop via the Missing Assigned Skill Gate — never silently skip).
   - **If Figma selected:** Verify Figma MCP/plugin availability & sign-in first; create key-screen wireframes in Figma and share the Figma link/frame list. If unavailable, prompt user to connect Figma or choose HTML/ASCII fallback.
6. **Hard Stop -> Save `docs/BLUEPRINT.md`:** Present the Blueprint with Mermaid diagrams and saved SVG diagrams (`docs/diagrams/*.svg`, copied to the artifact directory in Antigravity before embedding, or fenced blocks/links in Claude Code) and **wait for explicit user approval** before Sprint breakdown. Once the user explicitly approves Gate 2, **Team Lead** saves **`docs/BLUEPRINT.md`** (Project Overview & Confirmed Tech Stack/Libraries, Requirements Analysis + In-Scope/Out-of-Scope, User Stories & Acceptance Criteria, Approved Diagrams [inline Mermaid + `diagrams/*.svg` links], Figma/Wireframe Links & UI Direction — zero application code written).

---

## Pre-Code Gate 3 — Sprint Plan & Test Cases -> Save `docs/PLAN.md` + `docs/TEST_CASES.md` (HARD STOP #3)

1. Once Gate 2 is approved and `docs/BLUEPRINT.md` is saved, **Planner** produces both:
   - **`docs/PLAN.md` Draft:** Sequential **Sprints**—each scoped as a **Complexity-Based Runnable Vertical Slice** of discrete Specialist Tasks (`- [ ]`): size by complexity, not a rigid count (**2–4 tasks** for heavy/high-risk Sprints like DB setup, Auth, core logic, or payments; **6–8 tasks** for simple/low-risk UI Sprints; split oversized scopes into separate sequential Sprints so Reviewer diffs stay small and focused), and group related cross-layer tasks (never arbitrarily sliced top-down by count) into a complete testable, runnable mini-feature (e.g., `User Login UI + Backend API + Validation`) verifiable end-to-end before closing the Sprint—plus locked **Shared Contracts** (exported symbols, types/DTOs, API payloads, DB schemas).
   - **`docs/TEST_CASES.md` Draft *(skip only if no testable logic/test runner applies)*:** Concise test-case table mapped 1:1 to Sprint Tasks & Gate 2 ACs (`TC-ID | Task/AC | Type (Happy / Edge / Negative-Security) | Input / Precondition | Expected Observable Result`).
2. **Team Lead** saves both **`docs/PLAN.md`** and **`docs/TEST_CASES.md`** (when applicable; zero application code written yet), cross-referencing `docs/BLUEPRINT.md`, with `docs/PLAN.md` containing:
   - **Locked Shared Contracts** (exported symbols, types/DTOs, API payloads, DB schemas)
   - **Sprint & Task Board** (`Sprint 1`, `Sprint 2`, ... — each scoped as a **Complexity-Based Runnable Vertical Slice** of ordered discrete tasks `- [ ] Task 1.1`, `- [ ] Task 1.2`, ... sized by complexity: **2–4** for heavy/high-risk, **6–8** for simple/low-risk UI, grouped into a complete end-to-end runnable mini-feature rather than sliced arbitrarily by count; each task lists its assigned Domain Specialist, scoped owned files, per-task verification check, and Sprint-end verification commands)
3. **Hard Stop:** Wait for explicit user confirmation of `docs/PLAN.md` and `docs/TEST_CASES.md` before starting Sprint 1.

---

## Sprint Execution Loop (Strictly 1 Sprint & 1 Task at a Time)

- **Hard Rule — 1 Sprint at a Time:** **NEVER** start or run more than **1 Sprint** concurrently. Do **not** begin Sprint `N+1` until Sprint `N` has passed Independent Review and been closed.
- **Hard Rule — Strictly Task-by-Task Execution (1 Task at a Time):** Inside the active Sprint, execute ordered tasks **strictly one task at a time sequentially** (`Task 1.1` -> verify & mark `[x]` in `docs/PLAN.md` -> `Task 1.2` -> verify & mark `[x]` -> ...). Never run multiple tasks concurrently or skip ahead to unstarted tasks.
- **Specialist Domain Delegation (No Solo Mega-Agent):** Never give an entire Sprint to one overloaded Builder. Dispatch **each individual task** to its matching domain specialist Builder strictly within that task's owned files (when `docs/TEST_CASES.md` exists, Builders implement the active task's approved `TC-*` cases with real behavior assertions—no fake/mock-only tautologies, and never silently delete/skip/weaken approved `TC-*`; escalate as `BLOCKED` if infeasible):
  - **DB / Schema Builder:** schema, migrations, repositories.
  - **Backend / API Builder:** services, controllers/routes, auth, TDD tests.
  - **Frontend / UI Builder:** UI components/pages/hooks (**MANDATORY `frontend-design`** + approved Figma/HTML wireframes).
  - **Infra / Shared Registry Builder:** `package.json`, root routers, shared types.
- **Per-Task Checkpoint:** After each task finishes, confirm its scoped verification check passed and mark that task `- [x]` in `docs/PLAN.md` before starting the next task. If a specialist Builder times out or fails, **stop and ask the user** — never silently take over its edits in the parent context.
- **Sprint Boundary Integration Check:** Once all tasks in the active Sprint are `[x]`, Team Lead verifies zero import/contract drift or placeholders, syncs any approved API/DTO/exported-symbol/DB-schema contract or `TC-*` changes into **Locked Shared Contracts** in `docs/PLAN.md` (and `docs/TEST_CASES.md` / `docs/BLUEPRINT.md` as applicable), and confirms full build/typecheck/lint/tests pass.
- **Mandatory Sprint-by-Sprint Independent Review BEFORE Commit:**
  - Spawn fresh read-only **Reviewer(s)** (`agents/reviewer.md`; see `references/parallel-review.md` if `8+` files / `2+` domains) to run full verification checks, audit Sprint Acceptance Criteria, contracts, and P0/P1 issues, and (when `docs/TEST_CASES.md` exists) cross-check actual tests 1:1 against approved `TC-*` cases—flagging missing `TC-*`, weakened assertions, or fake/mock-only tests as `P1`.
  - **Mandatory User-Approved Fix Gate:** If Reviewer(s) report ANY findings (`P0`, `P1`, or noted `P2`), **STOP immediately — never silently auto-fix or dispatch a Builder without asking the user**; present findings clearly and dispatch the matching specialist Builder ONLY for user-approved findings, then re-run fresh Reviewer(s) (hard cap: 2 passes).
  - **No Sprint Commit Before PASS:** Require exact `PASS — No critical issues found.` before closing the Sprint.
- **Close Sprint & Fresh-Chat Handover:** Only AFTER `PASS`: (1) ensure any modified API/DTO/exported-symbol/DB-schema contracts or approved `TC-*` changes are synced into `docs/PLAN.md` and `docs/TEST_CASES.md` (and `docs/BLUEPRINT.md` if scope/architecture changed) so future Sprints never read stale docs, (2) verify all Sprint tasks are `[x]` in `docs/PLAN.md`, (3) create a clean Sprint commit **only if** the user requested commits (following Git safety), (4) offer to record durable gotchas/conventions in `.agents/MEMORY.md` (`<= 150` lines), and (5) print a **ready-to-paste Next-Sprint Fresh-Chat Handover Prompt** recommending a fresh conversation for Sprint `N+1` (e.g., `"Read docs/PLAN.md, docs/TEST_CASES.md (if present), (and docs/BLUEPRINT.md as needed) + .agents/MEMORY.md, and start Sprint N+1"` — avoiding context bloat and drift across Sprints).
