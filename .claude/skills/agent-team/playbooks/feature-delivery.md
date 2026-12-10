# Playbook: Feature Delivery (End-to-End)

**Use when:** Building a new feature or executing a user-provided feature plan across multiple files/layers (Tier 2).

---

## 1. Intake & Ground-Truth Discovery (Phase A.1)
- [ ] Classify scope (**Tier 2 — Full Agent Team**).
- [ ] Check workspace memory (`.agents/MEMORY.md` → `core/memory/MEMORY.md` → `MEMORY.md`) for existing conventions and gotchas.
- [ ] Spawn **Researcher** (strictly read-only, fast/light model tier) to produce a **Context Packet (≤ 300 words)**:
  - Exact affected files (`path:line`)
  - Reusable components, hooks, services, types, and installed packages
  - Existing auth/ownership, validation, and DB patterns
  - Exact project build, typecheck, lint, and test commands

## 2. Plan Refinement & Shared Contract Lock (Phase A.2)
- [ ] **If the user provided a plan:**
  - Spawn **Planner** (read-only) to cross-check the plan against the Context Packet and flag ambiguities, missing edge cases, or risks.
  - **Team Lead** asks the user whether they want to refine the plan first and resolves all open questions before coding.
- [ ] **If no plan was provided:**
  - Spawn **Planner** (read-only) to produce a concise, sequential **Mission Plan** (returning any open questions to the **Team Lead**).
- [ ] Lock **Shared Contracts** (exact exported signatures, DTOs/types, API routes/payloads) before any parallel Builder phase, or place shared types in Phase 1.
- [ ] Explicitly flag **Approval Gates**: 3+ files modified, DB schema changes, auth/permission changes, new dependencies, or breaking changes.
- [ ] **Confirmation Gate:** Present the finalized Mission Plan to the user and **wait for explicit approval** before editing files.

## 3. Phase-by-Phase Parallel Build (Phase B)
Repeat for each phase in sequence:
- [ ] Assign strictly **non-overlapping file ownership** to each **Builder** subagent.
- [ ] Require unit/integration tests for new core logic and API endpoints in the same phase.
- [ ] Enforce **Blocker Escalation**: if a Builder needs an unowned file, contract change, or unapproved dependency/security change, it stops immediately and reports to the Team Lead.
- [ ] **Phase Boundary Integration Check:** Confirm zero import/export mismatches, zero `TODO`/stub placeholders, and run the **full-project** build/typecheck/lint/test suite before starting the next phase.

## 4. Independent P0/P1 Review & Verification (Phase C)
- [ ] Spawn a **fresh Reviewer** (read + run verification commands ONLY; never edits code).
- [ ] Reviewer executes real full-project checks (build, typecheck, lint, tests, and browser/UI verification when applicable) and audits strictly for confirmed **P0/P1** functional, contract, and security issues.
- [ ] If confirmed P0/P1 issues are found, dispatch a minimal targeted **Builder** fix pass and re-run a fresh **Reviewer** (**hard cap: 2 passes**).
- [ ] Gate passes only on exact verdict: `PASS — No critical issues found.`

## 5. Delivery & Knowledge Capture (Phase D)
- [ ] Run Git commands **only if requested**, strictly following `references/guardrails.md`.
- [ ] Offer to save any durable architectural insight to workspace memory.
- [ ] Deliver concise summary: phases completed, modified files, exact commands run with observed output, and Reviewer verdict.
