# Checklist: DB / API Migration

- [ ] List affected tables/columns or API routes/fields and all consumers.
- [ ] Classify each change: additive (safe) or breaking (drop, rename, type narrowing, new NOT NULL).
- [ ] Present plan + rollback steps; get explicit user approval before editing.
- [ ] Expand: add new nullable columns/optional fields; dual-write.
- [ ] Backfill with an idempotent, batched script; switch reads.
- [ ] Contract (drops, NOT NULL): separate step, only with explicit approval.
- [ ] Test migration up and rollback locally; never run destructive steps on production first.
- [ ] Run full tests for old and new payload shapes.
- [ ] Fresh Reviewer (no edits): `PASS — No critical issues found.`
