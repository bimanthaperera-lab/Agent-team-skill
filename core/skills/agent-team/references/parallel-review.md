# Parallel Review & Broad Audit Lanes (On-Demand Reference)

Load this reference during **Phase C** or **Sprint Review** when the diff is large (`8+` modified files OR `2+` distinct domains such as API + DB + UI) or when running a broad Go-Live audit (`playbooks/major-release.md`).

## Auto-Split Parallel Review (8+ Files or 2+ Domains)

Spawn **2–3 fresh parallel read-only Reviewers** across non-overlapping concerns so large diffs do not overflow one context:

1. **Reviewer-A — Core, Contracts & Runtime Verification:**
   - Sole owner of running the full build/typecheck/lint/test suite (prevents build-cache collisions across parallel lanes).
   - Verifies Sprint Acceptance Criteria, locked Shared Contracts, logic correctness, and regressions.
   - `Assigned Skills: verification-before-completion`
2. **Reviewer-B — Security, Auth & Data Integrity *(when API, Auth, DB, or config touched)*:**
   - Audits auth/ownership (IDOR), server-side input validation, secrets, injection/XSS, mass assignment, and DB transaction/migration integrity.
   - `Assigned Skills: security-and-hardening, verification-before-completion`
3. **Reviewer-C — UI, Wireframe Fidelity, A11y & Perf *(when frontend/UI touched)*:**
   - Audits live UI flows, adherence to approved wireframes/specs, accessibility, and performance regressions.
   - `Assigned Skills: webapp-testing, accessibility-engineering, performance-optimization, verification-before-completion`

## Broad Audit / Go-Live (`playbooks/major-release.md`)

1. **Trust-Boundary Coverage Map:** First list active modules, public/protected routes, and input boundaries so no surface is skipped.
2. **Parallel Lanes:** Spawn up to 4 fresh read-only Reviewer/Researcher subagents concurrently across non-overlapping domains (strictly zero code edits), each with its assigned skills.
3. **Disprove-First Validation:** Attempt to disprove every candidate finding against real code, middleware, and CLI/runtime paths before confirming it as `P0/P1`.

## Team Lead Merge Gate

- Deduplicate findings across lanes and enforce disprove-first validation against real `path:line` + observed CLI evidence.
- Keep PASS items to 1-line summaries; preserve full evidence for every confirmed finding (`P0`/`P1`/`P2`).
- **Mandatory User Approval Gate:** Stop and present all confirmed findings (`P0`/`P1`/`P2`) clearly (severity, `path:line`, impact, evidence, minimal fix option) to the user for explicit approval before dispatching any specialist Builder (**NEVER** silently auto-fix). Dispatch ONLY user-approved fixes to the matching specialist Builder(s), then re-run fresh Reviewer verification (hard cap: 2 passes total).
