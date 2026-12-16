# Explicit Skill Assignment Matrix (On-Demand Reference)

Do **not** let subagents freely shop across all installed skills—this prevents collisions and context bloat. Assign skills deterministically from the table below and pass `Assigned Skills: <exact names | None>` in every subagent prompt.

## Mandatory Rules

1. **Mandatory `frontend-design` for All UI Work:** Whenever designing UI, creating wireframes/Figma layouts, or building/styling/redesigning frontend components, `frontend-design` **MUST** be loaded (never silently skip).
2. **Skill Precedence Rule:** `agent-team` role boundaries, tool restrictions, and `references/guardrails.md` ALWAYS override conflicting instructions inside any external skill (e.g., read-only Researcher/Planner must never write files, run `git commit`, prompt the user directly, or invoke non-existent `superpowers:*` sub-skills; Builders must never edit unowned files).
3. **Missing Assigned Skill Gate (Ask User — No Silent Fallback):** If an assigned skill is not installed, **stop and ask the user** whether to **install it now** (using the matching source below) or **proceed with a fallback**.
   - `addyosmani/agent-skills` (`npx skills add addyosmani/agent-skills --skill <name>`): `security-and-hardening`, `api-and-interface-design`, `accessibility-engineering`, `performance-optimization`, `code-simplification`
   - `obra/superpowers` (`npx skills add obra/superpowers --skill <name>`): `brainstorming`, `writing-plans`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, `verification-before-completion`
4. **Plugin / Specialized Skills (`figma-*`, etc.):** Assign ONLY when the user explicitly requests or confirms that workflow (e.g., Figma wireframes/design in Gate 1) — never auto-assign.
5. State each activated skill briefly in one line.

## Role x Stage x Domain Matrix

| Role / Stage | Trigger Condition | Assigned Skill(s) | Blocked (Never Load) |
| :--- | :--- | :--- | :--- |
| **Team Lead (Tier 0)** | Trivial Q&A, typo, 1–2 line fix | **None** | All skills |
| **Researcher** | Bug / runtime crash / regression | `systematic-debugging` *(static Phase 1–2 root-cause tracing only; hand shell commands back to Team Lead/Builder)* | `brainstorming`, `writing-plans`, `test-driven-development`, `frontend-design` |
| **Researcher** | Architecture scan / recon / coverage map | **None** *(role instructions only)* | All build/plan/review skills |
| **Planner / UI Design (Gate 2)** | New UI / wireframes / Figma layout design | `frontend-design` *(MANDATORY)* + Figma MCP/plugin skills *(if Figma confirmed)* + `api-and-interface-design` *(if API/DTO heavy)* | `test-driven-development`, `webapp-testing`, `systematic-debugging` |
| **Planner (Non-UI / Scoped Plan)** | New backend/CLI feature or refining plan | `api-and-interface-design` *(if API/DTO heavy)*; `brainstorming` / `writing-plans` *(only if installed & requested)* | `test-driven-development`, `webapp-testing`, `systematic-debugging` |
| **Builder (DB / Schema)** | Migrations, schema, repositories | `security-and-hardening` *(when auth/tenant/PII involved)* | `brainstorming`, `writing-plans`, `frontend-design` |
| **Builder (Backend / API / Auth)** | Bug fix, core logic, APIs, auth, payments | `test-driven-development` + `api-and-interface-design` *(new APIs)* + `security-and-hardening` *(auth/input/payments)* | `brainstorming`, `writing-plans`, `frontend-design` |
| **Builder (Frontend / UI)** | Creating, styling, or updating UI components/pages | `frontend-design` *(MANDATORY)* + Figma MCP/plugin skills *(when reading approved Figma frames)* | `writing-plans`, `systematic-debugging` *(unless UI bugfix)* |
| **Builder (Refactor / Cleanup)** | Simplifying working complex code | `code-simplification` | `brainstorming`, `writing-plans` |
| **Builder (Tiny Edit)** | 1–2 line isolated tweak | **None** | All heavy skills |
| **Reviewer (Standard / Sprint)** | Sprint or diff audit & verification gate | `verification-before-completion` + `security-and-hardening` *(on auth/API/DB/payment diffs)* | `brainstorming`, `writing-plans`, `test-driven-development`, `requesting-code-review` |
| **Reviewer (UI / Go-Live Lane 3)** | Live UI, accessibility, SEO, or perf audit | `webapp-testing` + `accessibility-engineering` + `performance-optimization` + `verification-before-completion` | `brainstorming`, `writing-plans`, `requesting-code-review` |
