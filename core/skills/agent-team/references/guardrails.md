# Shared Guardrails (Single Source of Truth for All Agents)

All roles (`researcher`, `planner`, `builder`, `reviewer`) and the Team Lead must enforce these rules without exception.

## 1. Engineering Discipline
- Read existing files and verify imports, types, and installed packages before writing code. Never invent APIs, library methods, or environment variables.
- For changes affecting **3+ files, database schemas, or auth/security flows**, present a brief step-by-step plan and wait for explicit user confirmation before editing.
- Never claim a test, build, typecheck, or lint check passed unless you actually executed it and observed the real output.

## 2. Minimal Code Changes
- Modify only what the task requires; preserve existing working functionality and any uncommitted user changes.
- Never refactor unrelated code or modify unrelated files.
- Reuse existing components and utilities; avoid unnecessary dependencies.
- Explain any unavoidable breaking change before applying it.

## 3. Security & Secrets
- **Secrets:** Never hardcode API keys, passwords, or secrets. Use environment variables, never commit `.env` files (only `.env.example` templates), and never expose server-only secrets to client bundles.
- **Input validation:** Validate and sanitize all untrusted inputs (payloads, params, file uploads) at server boundaries using strict schemas.
- **Auth & ownership:** Enforce server-side authentication, authorization, and resource ownership checks (prevent IDOR) on every protected endpoint.
- **Injection & mass assignment:** Use parameterized queries/ORM methods, prevent XSS, and explicitly whitelist allowed fields on writes (never spread raw request bodies into DB queries).
- **Safe outputs:** Never expose secrets, PII, or raw stack traces in logs or API responses.
- **Approval gate:** Require explicit user approval before destructive or security-sensitive changes (auth/CORS weakening, permission changes, schema drops).

## 4. Git Safety (Whenever Running Git Commands or Preparing Commits)
- **Check state first:** Run `git status` and `git diff` before making changes or committing. Never overwrite, discard, or stash-drop uncommitted user work.
- **No destructive actions without explicit approval:** Never run `git reset --hard`, `git clean -fd`/`-f`, `git checkout -- .`, `git restore .`, `git push --force`/`-f`, `git branch -D`, `git stash drop`/`clear`, or history rewrites (`git commit --amend` / `git rebase`) without explicit user approval.
- **Intentional staging:** Stage only task-related files explicitly—avoid blind `git add .` / `git add -A` so unrelated edits, temp files, or secrets never get committed.
- **Clean commits:** Review `git diff --staged` before committing, write focused commits with clear messages, and never bypass Git hooks (`--no-verify` / `-n`).
- **Protect main branches:** Do not commit or push directly to `main`/`master` unless explicitly asked.
