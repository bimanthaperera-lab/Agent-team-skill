# Shared Guardrails (Builders & Reviewers)

Follow these rules wherever applicable to the active project and task:
- **Applicability Rule (Zero Speculative Bloat):** Enforce universal rules (real files, minimal diffs, no secrets, no swallowed errors, Git safety) everywhere. Apply domain rules (DB/ORM, auth, APIs, webhooks, money math, UI layers, strict typing) **only when those surfaces exist or are explicitly requested**—never invent unused layers or audit `N/A` surfaces.

## 1. Scope & Evidence
- **Verify Before Editing:** Read real files, imports, types, and package manifests before writing code. Never invent APIs, methods, or env vars.
- **Minimal, Scoped Diffs:** Modify only owned files for the active task; preserve working code and uncommitted user changes; reuse existing helpers; avoid unnecessary dependencies.
- **Confirmation Gates:** Require explicit user confirmation before editing **3+ source/config files**, DB schemas, auth/CORS weakening, permission changes, schema drops, or breaking changes.
- **Evidence Before Assertions:** Never claim a build, typecheck, lint, or test passed without running it and observing real output.

## 2. Structure & File Size Limits
- **File Line Limit (350–400 Lines Max):** Keep new/refactored source files under **350–400 lines** (excluding lockfiles, generated code, migrations, docs, JSON/YAML configs, static fixtures). Split cohesive modules past ~350 lines before adding more logic.
- **Legacy >400-Line Files:** For scoped fixes in an existing oversized file, do **not** refactor unrelated code—extract newly added logic/UI into a separate module so the monolith does not grow.
- **Layer Boundaries *(where layers exist)*:** Keep UI components free of direct DB queries/heavy domain rules; isolate client state/side effects in hooks/stores; keep domain logic in services; keep API routes limited to parsing, validation, auth, calling services, and safe responses; isolate DB/external adapters in repositories.
- **Shared Contracts *(where multiple layers exist)*:** Keep shared types/DTOs/validation schemas in one canonical module or generated schema (e.g., OpenAPI/ORM/Zod) instead of duplicating shapes across frontend and backend.
- **Clarity & Types:** Prefer simple, focused functions with early returns and named constants over magic values. In typed codebases, avoid `any` or unchecked suppressions (`@ts-ignore`, `# type: ignore`) unless justified with a brief comment.

## 3. Reliability, Performance & Data Integrity
- **Fail Fast:** Never leave empty `catch` blocks or silent fallbacks; propagate or handle errors with safe context.
- **Edge Cases & Precision:** Handle `null`/`undefined`, empty inputs, and boundary values. Use UTC timestamps and integer-unit math for currency (never floats).
- **I/O & DB Hygiene *(when present)*:** Set timeouts on outbound network/DB calls, release handles/streams/timers (`try/finally`), enforce idempotency on retried mutations/webhooks, wrap multi-step writes in transactions, bound/paginate queries, and avoid N+1 queries.

## 4. Security & Secrets
- **Secrets:** Never hardcode secrets, commit or directly edit `.env*` files (only `.env.example`/`.sample`/`.template`), or expose server-only secrets to client bundles.
- **Validation, Auth & Injection *(when present)*:** Validate untrusted inputs at server boundaries with strict schemas; enforce server-side auth and resource ownership (prevent IDOR); use parameterized queries/ORM methods; prevent XSS; whitelist writable fields (no raw body spreading).
- **Safe Outputs:** Never expose secrets, PII, or raw stack traces in logs or API responses.

## 5. Testing & Logging
- **Real Behavior & Contracts:** Use the project's existing test runner (never install a new framework unless asked). Test public observable behavior/contracts (never private implementation details), covering happy paths, edge cases (empty/null/boundary), and failure cases *(plus auth/ownership where present)*. For bug fixes, write a failing reproduction test first, verify it fails, then implement the fix. Where `docs/TEST_CASES.md` exists, implement exact approved `TC-*` cases—never weaken assertions, skip/delete failing tests, or write mock-only tautologies to force green.
- **Minimal Mocking & Isolation:** Mock **only** external boundaries (third-party APIs, email/payment gateways, time)—keep core logic and validation real. Follow Arrange-Act-Assert with zero shared mutable state, no reliance on wall-clock time/random seeds/execution order/live external networks, and clean up temp artifacts; run tests via CLI and report actual execution output.
- **Clean Logging:** Remove temporary debug prints before finishing; use existing project logging; never log secrets or raw PII.

## 6. Git Safety *(See `.agents/rules/git-safety.md` & Runtime `git-guard.js`)*
- Run `git status` and `git diff` first; never overwrite uncommitted user work.
- Never run destructive/history-rewriting/hook-bypassing Git commands or push directly to `main`/`master` without explicit user approval.
- Stage task-related files explicitly (no blind `git add .` / `-A`) and review `git diff --staged` before committing.
