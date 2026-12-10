# Playbook: DB & API Schema Migration

**Use when:** Modifying database tables/columns/indexes/constraints, changing ORM models, or evolving API request/response contracts (always **Tier 2**).

---

## 1. Impact & Breaking-Change Audit (Researcher — Read-Only)
- [ ] Inspect current schema/migration files, ORM models, serializers/DTOs, API handlers, and all callers/consumers.
- [ ] Produce a **Migration Impact Packet (≤ 300 words)** identifying:
  - Exact tables/columns/indexes or API routes/fields affected (`path:line`)
  - Whether the change is **Additive (safe)** or **Breaking** (column drop/rename, type narrowing, non-null constraint without default, required API field removal/rename)
  - Existing data volume / backfill needs and lock-risk operations
  - Downstream consumers (frontend, mobile, webhooks, background workers, analytics)

## 2. Mandatory Approval Gate (Before Editing Anything)
- [ ] Present the **Migration Mission Plan** to the user, explicitly highlighting:
  - Every schema/API change and whether it is backward-compatible
  - Any destructive action (**table/column drops, destructive alters, permission changes, breaking API removals**)
  - Exact **Rollback / Recovery Plan** (down-migration or snapshot/backup restore path)
- [ ] **WAIT for explicit user approval** before generating migrations or editing schema/API code.

## 3. Backward-Compatible Phased Execution (Expand → Migrate → Contract)
Prefer zero-downtime phased rollouts over single-step breaking cuts whenever live data or clients exist:

- **Phase 1 — Expand (Backward-Compatible):**
  - [ ] Add new nullable columns / tables / optional API fields alongside existing ones.
  - [ ] Update write paths to dual-write (populate both old and new fields) while keeping old reads functional.
  - [ ] Lock updated DTO/API contracts and run full build/typecheck/tests.
- **Phase 2 — Backfill & Switch Reads:**
  - [ ] Provide an idempotent, batched backfill script/migration for existing rows (safe to re-run).
  - [ ] Switch read paths and API consumers to the new schema/fields; verify parity.
- **Phase 3 — Contract (Separate Approved Step / Release):**
  - [ ] Only after verifying zero remaining readers/callers and obtaining explicit user confirmation, add NOT NULL constraints or drop legacy columns/endpoints.

## 4. Verification & Rollback Dry-Run (Builder + Independent Reviewer)
- [ ] Test migration **up** on a clean/local database (never run destructive migrations directly against production).
- [ ] Verify **rollback / down** path (or document exact restore procedure if irreversible) and verify idempotency.
- [ ] Run full-project typecheck, lint, unit, and integration tests covering both old and new payload shapes during transition.
- [ ] Spawn a **fresh Independent Reviewer** (read + verify only) to verify:
  - Zero unapproved drops or unsafe locks
  - Strict input validation, parameterized queries, and auth/ownership preservation
  - Rollback steps documented and verified
  - Final verdict: `PASS — No critical issues found.`

## 5. Delivery Summary
- [ ] Report: migration files created/modified, expand/backfill/contract rollout order, rollback instructions, exact commands & observed output, and Reviewer verdict.
