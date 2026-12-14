# Shared Guardrails (Single Source of Truth for All Agents)

All roles (`researcher`, `planner`, `builder`, `reviewer`) and the Team Lead must enforce these rules without exception.

## 1. Engineering Discipline
- Read existing files and verify imports, types, and installed packages before writing code. Never invent APIs, library methods, or environment variables.
- For changes affecting **3+ source/config files**, database schemas, or auth/security/permission flows (aligned with `SKILL.md` Tier 2), present a brief step-by-step plan and wait for explicit user confirmation before editing.
- Never claim a test, build, typecheck, or lint check passed unless you actually executed it and observed the real output.

## 2. Minimal Code Changes
- Modify only what the task requires; preserve existing working functionality and any uncommitted user changes.
- Never refactor unrelated code or modify unrelated files.
- Reuse existing components and utilities; avoid unnecessary dependencies.
- Explain any unavoidable breaking change before applying it.

## 2.5 Code Structure & Separation of Concerns
- **File Line Limit (350–400 Lines Max):**
  - Keep every new or refactored source file under **350–400 lines** (excluding lockfiles, generated files, DB migrations, and static test fixtures).
  - Once a module grows past **~350 lines** or begins handling multiple responsibilities, split it into cohesive sub-modules before adding more code.
  - **Legacy >400-Line Files:** When applying a small bug fix or scoped change to an existing oversized file, do **not** refactor unrelated working code—extract only your newly added logic/UI into a separate file so the monolith does not grow further.
- **Layer-by-Layer Separation (No Mixed God Files):**
  - **UI / Presentation Components:** Handle layout, rendering, and local UI interaction only—never place direct database queries, raw HTTP client setup, or heavy business rules inside UI components.
  - **Client Hooks / State Modules:** Isolate non-trivial client state, side effects, and data-fetching logic into dedicated hooks, stores, or composables separate from JSX/view markup.
  - **Business / Domain Services:** Keep core business calculations, workflows, and domain rules in framework-agnostic service modules decoupled from UI components and HTTP `req`/`res` objects.
  - **API Routes / Controllers:** Restrict route handlers to request parsing, strict input validation, auth/ownership enforcement, calling services, and formatting safe responses.
  - **Data Access / Repositories:** Keep SQL/ORM queries and external storage/API adapters isolated from UI and route boilerplate.
  - **Shared Types, Schemas & Constants:** Place shared interfaces/DTOs, validation schemas, and configuration constants in dedicated modules so dependencies flow cleanly without circular imports.
- **Cohesion Balance:** Split along real responsibility boundaries rather than creating excessive 5–10 line micro-files that hurt readability. Co-locate feature-scoped modules when the existing project uses feature folders, while keeping UI rendering, domain logic, route validation, and DB access in separate cohesive files—never mix them into one God file.

## 3. Security & Secrets
- **Secrets:** Never hardcode API keys, passwords, or secrets. Use environment variables, never commit `.env` files (only `.env.example` templates), and never expose server-only secrets to client bundles.
- **Input validation:** Validate and sanitize all untrusted inputs (payloads, params, file uploads) at server boundaries using strict schemas.
- **Auth & ownership:** Enforce server-side authentication, authorization, and resource ownership checks (prevent IDOR) on every protected endpoint.
- **Injection & mass assignment:** Use parameterized queries/ORM methods, prevent XSS, and explicitly whitelist allowed fields on writes (never spread raw request bodies into DB queries).
- **Safe outputs:** Never expose secrets, PII, or raw stack traces in logs or API responses.
- **Approval gate:** Require explicit user approval before destructive or security-sensitive changes (auth/CORS weakening, permission changes, schema drops).

## 4. Git Safety (Whenever Running Git Commands or Preparing Commits)
- **Check state first:** Run `git status` and `git diff` before making changes or committing. Never overwrite, discard, or stash-drop uncommitted user work.
- **No destructive actions without explicit approval:** Never run `git reset --hard`, `git clean -fd`/`-f`, `git checkout -- .`, `git checkout -f`/`--force`, `git restore .`, `git push --force`/`-f`, force-push refspecs (`+branch`), `git push --no-verify`, `git branch -D`/`-df`/`--delete --force`, `git stash drop`/`clear`, or history rewrites (`git commit --amend` / `git rebase`) without explicit user approval.
- **Intentional staging:** Stage only task-related files explicitly—avoid blind `git add .` / `git add -A` so unrelated edits, temp files, or secrets never get committed.
- **Clean commits:** Review `git diff --staged` before committing, write focused commits with clear messages, and never bypass Git hooks (`--no-verify` / `-n`).
- **Protect main branches:** Do not commit or push directly to `main`/`master` unless explicitly asked.
