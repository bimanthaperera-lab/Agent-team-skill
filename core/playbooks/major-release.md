# Checklist: Major Release & Production Go-Live

Run `pre-release.md` first and follow `references/guardrails.md` (sections 1–6, where applicable). Check **Core** plus **only the feature modules present in the codebase**; verify every item against real code, configs, or CLI output.

## Parallel Read-Only Audit Execution
1. **Step 0 — Trust-Boundary & Module Coverage Map (Team Lead):** Inspect the codebase first to:
   - List all public/protected entry points (routes, APIs, webhooks, upload handlers, AI endpoints) so zero surfaces are skipped.
   - Detect which optional modules exist; mark absent modules `N/A` and skip them.
2. **Spawn Parallel Read-Only Lanes (No Code Edits):** Run fresh `Reviewer` / `Researcher` subagents concurrently using their exact assigned skills (each lane summarizes PASS/N/A items in compact 1-line groups and provides full `path:line` or CLI evidence for every FAIL P0/P1 finding; never drop evidence to meet a word cap):
   - **Lane 1 — Infra, Env, Cloud & Supply Chain:** `Assigned Skills: security-and-hardening, verification-before-completion`
   - **Lane 2 — Auth, Web Protocols & Database Integrity:** `Assigned Skills: security-and-hardening, verification-before-completion`
   - **Lane 3 — Frontend, Client-Side, UX, SEO & Build:** `Assigned Skills: webapp-testing, accessibility-engineering, performance-optimization, verification-before-completion`
   - **Lane 4 — Feature Modules *(only if present)*:** `Assigned Skills: security-and-hardening, verification-before-completion`
3. **Disprove-First Go / No-Go Gate:** Attempt to disprove every candidate finding against real middleware/source before confirming `P0/P1`. Merge all lane outputs into one **Production Go / No-Go Report**. Only dispatch Builders to fix confirmed findings after explicit user confirmation.

---

## Lane 1 — Core Infra, Env, Cloud & Supply Chain (All Apps)
- [ ] Startup validates required environment variables.
- [ ] `.env.example` documents all required production variables.
- [ ] Zero hardcoded `localhost`/dev URLs or test keys in prod config or client bundles.
- [ ] CORS locked to explicit allowed production origins (no wildcard `*` with credentials).
- [ ] Security headers configured (CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`).
- [ ] API rate limiting and request body size limits enforced at server/API boundaries.
- [ ] Global error handler returns sanitized responses (no raw stack traces or sensitive fields); error reporting/logging wired up.
- [ ] Health check endpoint (`/health` or equivalent) exists and checks critical dependencies.
- [ ] Debug/admin/test endpoints are disabled or strictly gated in production.
- [ ] Cloud/IaC/container/serverless configs follow least-privilege IAM and CI/CD pipelines do not leak secrets or build artifacts.
- [ ] Dependency vulnerability scan (`npm audit`, `pip-audit`, or equivalent) has zero unaddressed critical/high issues.

## Lane 2 — Auth, Web Protocols & Database Integrity
### Core Database
- [ ] Database schema defines indexes for frequent query, filter, and join columns.

### Authentication, Users & Web Protocols (If Present)
- [ ] Server-side auth and RBAC enforced on every protected route/query.
- [ ] Resource ownership checks (IDOR protection) enforced on user-scoped data.
- [ ] Passwords hashed with `argon2`, `bcrypt`, or `scrypt`.
- [ ] Auth/session cookies set `httpOnly`, `secure` (prod), `sameSite`, and explicit expiry.
- [ ] JWT/OAuth/OIDC validation verifies algorithm, issuer, audience, and expiry; OAuth uses environment-driven callback URLs.
- [ ] Reverse-proxy/gateway trust headers (`X-Forwarded-For`, `X-Forwarded-Host`, etc.) cannot be spoofed to bypass IP/auth checks.
- [ ] CSRF protection enforced for cookie-based state-changing requests.
- [ ] Privacy Policy and Terms pages/routes exist; account and data deletion flow removes/cleans up user data properly.

### Complex DB Operations (If Present)
- [ ] Multi-step state mutations are wrapped in database transactions.
- [ ] List endpoints enforce bounded pagination and validated query filters.
- [ ] Schema enforces data integrity constraints (`NOT NULL`, `UNIQUE`, foreign keys, checks).
- [ ] Migrations follow `schema-migration.md`.

## Lane 3 — Frontend, Client-Side, UX, SEO & Build
### Core Routing, Client-Side Security, UI & Build
- [ ] SPA fallback / sub-route rewrite config exists to prevent 404s on refresh; internal routes and links resolve cleanly.
- [ ] Responsive styles cover mobile viewports cleanly; async UI flows handle loading, empty, and error states; submit actions prevent double-submits.
- [ ] Client-side renders have no DOM-based XSS / unsafe HTML injection (`dangerouslySetInnerHTML`, `innerHTML`), unsafe `postMessage` origin wildcards, or secrets/tokens in `localStorage`.
- [ ] Production build and test/browser runs show zero unresolved console errors or unhandled promise rejections.

### Public / Marketing Pages (If Present)
- [ ] SEO metadata (`title`, `description`, canonical, `robots`/`sitemap`), favicon, and Open Graph (`og:*`) tags configured.
- [ ] Images use optimized formats/components; production bundle size has no accidental bloat or leaked server packages.
- [ ] Analytics/tracking scripts respect cookie consent state before initializing (if present).

## Lane 4 — Conditional Feature Modules (Only If Present)
### Payments (If Present)
- [ ] Zero hardcoded sandbox/test keys (`sk_test_`, `pk_test_`) or forced sandbox endpoints in prod paths.
- [ ] Payment webhooks verify cryptographic signatures against the raw request payload.
- [ ] Payment and webhook handlers enforce idempotency (no double charge, double credit, or replay).
- [ ] Success, failed, refund, and cancellation paths update state cleanly; invoice/receipt generation handles taxes, currency precision, and missing fields.

### File Uploads (If Present)
- [ ] Backend enforces max file size limits before persisting files.
- [ ] Backend validates file type / MIME (and magic bytes/extensions where needed); filenames are sanitized against path traversal.
- [ ] Storage uses private ACLs / signed URLs or explicit public-bucket boundaries.

### Emails (If Present)
- [ ] Verification and password reset flows use expiring single-use tokens; notification triggers fail gracefully without crashing main flows.

### Paid / AI APIs (If Present)
- [ ] Server-side per-user usage quotas, rate limits, request timeouts, and max token/payload bounds enforced.
- [ ] Untrusted user/retrieved inputs are isolated from system instructions (prompt-injection defense), tool/fetch calls block SSRF, and LLM outputs are sanitized before rendering or DB/shell execution.
