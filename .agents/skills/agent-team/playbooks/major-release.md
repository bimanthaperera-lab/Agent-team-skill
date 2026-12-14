# Checklist: Major Release & Production Go-Live

Run `pre-release.md` first and follow `references/guardrails.md` (sections 1–4). Check **Core** plus **only the feature modules present in the codebase**; verify every item against real code, configs, or CLI output.

## Parallel Read-Only Audit Execution
1. **Detect Modules (Team Lead):** Inspect the codebase first to determine which optional modules exist; skip absent sections as `N/A`.
2. **Spawn Parallel Read-Only Lanes (No Code Edits):** Run `Reviewer` / `Researcher` subagents concurrently (each returns `PASS` / `FAIL (P0/P1)` / `N/A` + `path:line` or CLI evidence, `≤ 250 words`):
   - **Lane 1 — Infra, Env & Security:** `pre-release.md` + Core infra/security checks + CLI audit.
   - **Lane 2 — Auth & Database Integrity:** Core DB indexes + *Authentication & Users* + *Complex DB Operations*.
   - **Lane 3 — Frontend, UX, SEO & Build:** Core routing/UI/build checks + *Public / Marketing Pages*.
   - **Lane 4 — Feature Modules *(only if present)*:** *Payments*, *File Uploads*, *Emails*, *Paid / AI APIs*.
3. **Go / No-Go Gate:** Merge all lane outputs into one report. Only dispatch Builders to fix confirmed P0/P1 findings after explicit user confirmation.

---

## Lane 1 — Core Infra, Env & Security (All Apps)
- [ ] Startup validates required environment variables.
- [ ] `.env.example` documents all required production variables.
- [ ] Zero hardcoded `localhost`/dev URLs or test keys in prod config or client bundles.
- [ ] CORS locked to explicit allowed production origins (no wildcard `*` with credentials).
- [ ] Security headers configured (CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`).
- [ ] API rate limiting enforced at server/API boundaries.
- [ ] Request body size limits enforced at server/API boundaries.
- [ ] Global error handler returns sanitized responses (no raw stack traces or sensitive fields).
- [ ] Error reporting / logging integration wired up.
- [ ] Health check endpoint (`/health` or equivalent) exists and checks critical dependencies.
- [ ] Dependency vulnerability scan (`npm audit`, `pip-audit`, or equivalent) has zero unaddressed critical/high issues.

## Lane 2 — Auth, Users & Database Integrity
### Core Database
- [ ] Database schema defines indexes for frequent query, filter, and join columns.

### Authentication & Users (If Present)
- [ ] Server-side auth and RBAC enforced on every protected route/query.
- [ ] Resource ownership checks (IDOR protection) enforced on user-scoped data.
- [ ] Passwords hashed with `argon2`, `bcrypt`, or `scrypt`.
- [ ] Auth/session cookies set `httpOnly`, `secure` (prod), `sameSite`, and explicit expiry.
- [ ] CSRF protection enforced for cookie-based state-changing requests.
- [ ] OAuth uses environment-driven callback URLs (no hardcoded dev redirects).
- [ ] Privacy Policy and Terms pages/routes exist.
- [ ] Account and data deletion flow removes/cleans up user data properly.

### Complex DB Operations (If Present)
- [ ] Multi-step state mutations are wrapped in database transactions.
- [ ] List endpoints enforce bounded pagination and validated query filters.
- [ ] Schema enforces data integrity constraints (`NOT NULL`, `UNIQUE`, foreign keys, checks).
- [ ] Migrations follow `schema-migration.md`.

## Lane 3 — Frontend, UX, SEO & Build
### Core Routing, UI & Build
- [ ] SPA fallback / sub-route rewrite config exists to prevent 404s on refresh.
- [ ] Internal routes and links resolve cleanly without broken paths.
- [ ] Responsive styles cover mobile viewports cleanly.
- [ ] Async UI flows handle loading, empty, and error states.
- [ ] Submit actions prevent double-submits (e.g., button disabled while pending).
- [ ] Production build and test/browser runs show zero unresolved console errors or unhandled promise rejections.

### Public / Marketing Pages (If Present)
- [ ] SEO metadata (`title`, `description`, canonical, `robots`/`sitemap`) configured.
- [ ] Favicon and Open Graph (`og:*`) preview tags configured.
- [ ] Images use optimized formats/components.
- [ ] Production bundle size has no accidental bloat or leaked server packages.
- [ ] Analytics/tracking scripts respect cookie consent state before initializing (if present).

## Lane 4 — Conditional Feature Modules (Only If Present)
### Payments (If Present)
- [ ] Zero hardcoded sandbox/test keys (`sk_test_`, `pk_test_`) or forced sandbox endpoints in prod paths.
- [ ] Payment webhooks verify cryptographic signatures against the raw request payload.
- [ ] Payment and webhook handlers enforce idempotency (no double charge, double credit, or replay).
- [ ] Success, failed, refund, and cancellation paths update state cleanly.
- [ ] Invoice / receipt generation handles taxes, currency precision, and missing fields.

### File Uploads (If Present)
- [ ] Backend enforces max file size limits before persisting files.
- [ ] Backend validates file type / MIME (and magic bytes/extensions where needed).
- [ ] Filenames are sanitized against path traversal.
- [ ] Storage uses private ACLs / signed URLs or explicit public-bucket boundaries.

### Emails (If Present)
- [ ] Verification and password reset flows use expiring single-use tokens.
- [ ] Notification email triggers fail gracefully without crashing main flows.

### Paid / AI APIs (If Present)
- [ ] Server-side per-user usage quotas and rate limits enforced.
- [ ] Request timeouts and max token/payload bounds enforced.
