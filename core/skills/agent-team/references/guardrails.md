# Shared Guardrails (Single Source of Truth for All Agents)

All roles (`researcher`, `planner`, `builder`, `reviewer`) and the Team Lead must follow these rules **wherever applicable to the active project and task**:
- **Applicability Rule (Zero Speculative Bloat):** Enforce universal rules (reading real files, minimal diffs, no secrets, Git safety, no swallowed errors) everywhere. Apply domain-specific rules (DB/ORM, auth, APIs, webhooks, money math, UI layers, strict typing, structured logging) **only when those surfaces already exist in the codebase or are explicitly requested**. Never invent unused layers, libraries, wrappers, or checks—and never burn tokens auditing absent `N/A` surfaces—just to satisfy a guardrail.

## 1. Engineering Discipline & Scope Control
- **Verify Before Editing:** Read existing files and verify real imports, types, and installed packages before writing code. Never invent APIs, library methods, or environment variables.
- **Minimal, Scoped Changes:** Modify only what the task requires; preserve existing working functionality and any uncommitted user changes. Never refactor unrelated code or touch unrelated files.
- **Reuse & Dependency Restraint:** Reuse existing components and utilities; avoid adding unnecessary dependencies. Explain any unavoidable breaking change before applying it.
- **Tier 2 Confirmation Gate:** For changes affecting **3+ source/config files**, database schemas, or auth/security/permission flows (aligned with `SKILL.md` Tier 2), present a brief step-by-step plan and wait for explicit user confirmation before editing.
- **Evidence Before Assertions:** Never claim a test, build, typecheck, or lint check passed unless you actually executed it and observed the real output.

## 2. Software Design & Code Quality
- **KISS & YAGNI:** Choose the simplest design that satisfies current requirements. Never add speculative abstractions, dead code, unused config flags, or premature frameworks.
- **SOLID & Single Responsibility:** Give every function, class, and module one clear job. Keep functions focused and readable—prefer early returns (guard clauses) over deep nesting, and pass dependencies explicitly instead of relying on hidden global state.
- **Pragmatic DRY (Rule of Three):** Deduplicate shared business rules, schemas, and validation logic into cohesive helpers, but avoid forced abstractions over coincidental similarity.
- **Type Safety & Explicit Contracts *(in typed codebases)*:** Use strict types and explicit interfaces/DTOs. Avoid `any`, unchecked casts, or silent type suppressions (`@ts-ignore`, `# type: ignore`) unless unavoidable and justified with a brief comment.
- **Clear Naming & Zero Magic Values:** Use descriptive, domain-accurate names and extract business thresholds, timeouts, retry counts, and status codes into named constants.

## 3. Code Structure & Separation of Concerns
- **File Line Limit (350–400 Lines Max):**
  - Keep every new or refactored source file under **350–400 lines** (excluding lockfiles, generated files, DB migrations, docs, JSON/YAML configs, and static test fixtures).
  - Once a module grows past **~350 lines** or begins handling multiple responsibilities, split it into cohesive sub-modules before adding more code.
  - **Legacy >400-Line Files:** When applying a small bug fix or scoped change to an existing oversized file, do **not** refactor unrelated working code—extract only your newly added logic/UI into a separate file so the monolith does not grow further.
- **Layer-by-Layer Separation *(where those layers exist in the project)*:**
  - **UI / Presentation Components:** Handle layout, rendering, and local UI interaction only—never place direct database queries, raw HTTP client setup, or heavy business rules inside UI components.
  - **Client Hooks / State Modules:** Isolate non-trivial client state, side effects, and data-fetching logic into dedicated hooks, stores, or composables separate from JSX/view markup.
  - **Business / Domain Services:** Keep core business calculations, workflows, and domain rules in framework-agnostic service modules decoupled from UI components and HTTP `req`/`res` objects.
  - **API Routes / Controllers:** Restrict route handlers to request parsing, strict input validation, auth/ownership enforcement, calling services, and formatting safe responses.
  - **Data Access / Repositories:** Keep SQL/ORM queries and external storage/API adapters isolated from UI and route boilerplate.
  - **Shared Types, Schemas & Constants:** Place shared interfaces/DTOs, validation schemas, and configuration constants in dedicated modules so dependencies flow cleanly without circular imports.
- **Cohesion Balance:** Split along real responsibility boundaries rather than creating excessive 5–10 line micro-files that hurt readability. Co-locate feature-scoped modules when the existing project uses feature folders—never mix unrelated layers into one God file.

## 4. Error Handling, Reliability & Performance *(Apply Only to Present Surfaces)*
- **Fail Fast — Never Swallow Errors:** Never leave empty `catch` blocks or silent fallbacks that hide failures. Handle or propagate errors explicitly with clear, safe context.
- **Defensive Edge Cases:** Explicitly handle `null`/`undefined`, empty inputs, and boundary values. When handling dates or money, use UTC timestamps and integer-unit currency math (never floating-point arithmetic for currency).
- **Resource & I/O Hygiene *(when doing network/DB/file/webhook I/O)*:** Set explicit timeouts on outbound network/DB calls, release acquired resources (`try/finally`, closing streams/handles/timers), and enforce idempotency on retried mutations/webhooks.
- **Data Integrity & Query Efficiency *(when a database/store exists)*:** Wrap multi-step state mutations in transactions, guard against race conditions, paginate/bound list queries, and avoid N+1 query patterns or unbounded in-memory loads.

## 5. Security & Secrets
- **Secrets:** Never hardcode API keys, passwords, or secrets. Use environment variables, never commit or directly edit `.env` files (only `.env.example`/`.sample`/`.template`), and never expose server-only secrets to client bundles.
- **Input Validation *(when handling untrusted input)*:** Validate and sanitize all untrusted inputs (payloads, params, file uploads) at server boundaries using strict schemas.
- **Auth & Ownership *(when auth/users exist)*:** Enforce server-side authentication, authorization, and resource ownership checks (prevent IDOR) on every protected endpoint.
- **Injection & Mass Assignment *(when DB/HTML/write APIs exist)*:** Use parameterized queries/ORM methods, prevent XSS, and explicitly whitelist allowed fields on writes (never spread raw request bodies into DB queries).
- **Safe Outputs:** Never expose secrets, PII, or raw stack traces in logs or API responses.
- **Approval Gate:** Require explicit user approval before destructive or security-sensitive changes (auth/CORS weakening, permission changes, schema drops).

## 6. Testing & Observability
- **Test Behavior & Failure Paths:** Use the project's existing test runner (never install a new test framework unless asked). Test public contracts, edge cases, and error paths; add a failing-first regression test for every bug fix.
- **Deterministic & Isolated Tests:** Tests must never depend on wall-clock timing, random seeds, execution order, or live third-party networks—use isolated fixtures, temp directories, or mocks and clean up created artifacts.
- **Clean, Safe Logging:** Remove temporary debug prints (`console.log`, `print`) before finishing. Use the project's existing logger (or standard output/error for CLIs)—never add a logging library unless requested, and never log secrets, tokens, or raw PII.

## 7. Git Safety *(Whenever Running Git Commands or Preparing Commits)*
- **Check State First:** Run `git status` and `git diff` before making changes or committing. Never overwrite, discard, or stash-drop uncommitted user work.
- **No Destructive Actions Without Explicit Approval:** Never run `git reset --hard`, `git clean -fd`/`-f`, `git checkout -- .`, `git checkout -f`/`--force`, `git restore .`, `git push --force`/`-f`, force-push refspecs (`+branch`), `git push --no-verify`, `git branch -D`/`-df`/`--delete --force`, `git stash drop`/`clear`, or history rewrites (`git commit --amend` / `git rebase`) without explicit user approval.
- **Intentional Staging:** Stage only task-related files explicitly—avoid blind `git add .` / `git add -A` so unrelated edits, temp files, or secrets never get committed.
- **Clean Commits:** Review `git diff --staged` before committing, write focused commits with clear messages, and never bypass Git hooks (`--no-verify` / `-n`).
- **Protect Main Branches:** Do not commit or push directly to `main`/`master` (including bare `git push`, remote/URL pushes while on `main`/`master`, or `git push --all`/`--mirror`) without explicit user approval.
