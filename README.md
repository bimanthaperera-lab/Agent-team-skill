<div align="center">

# Agent Team Skill

**Turn your AI coding assistant into a disciplined, safety-guarded engineering team.**

Works seamlessly with **Google Antigravity** and **Claude Code** — powered by pure Node.js with **zero external dependencies**.

[![Verify Harness](https://github.com/bimanthaperera-lab/Agent-team-skill/actions/workflows/verify.yml/badge.svg)](https://github.com/bimanthaperera-lab/Agent-team-skill/actions/workflows/verify.yml)
[![Platforms](https://img.shields.io/badge/Platforms-Antigravity%20%7C%20Claude%20Code-4F46E5?style=flat-square)](#installation--sync)
[![Runtime](https://img.shields.io/badge/Node.js-%3E%3D18%20(Zero%20Deps)-10B981?style=flat-square)](#quick-start-60-seconds)
[![Guardrails](https://img.shields.io/badge/Runtime%20Hooks-Git%20%26%20File%20Safety-F59E0B?style=flat-square)](#runtime-safety-guardrails)
[![Source of Truth](https://img.shields.io/badge/Single%20Source-core%2F-0EA5E9?style=flat-square)](#project-structure)

[Quick Start](#quick-start-60-seconds) · [How It Works](#how-it-works) · [The 4 Roles](#meet-the-4-agent-roles) · [Safety Guardrails](#runtime-safety-guardrails) · [Installation](#installation--sync) · [Doctor & CI](#verification-doctor--ci) · [Project Structure](#project-structure)

</div>

---

## What Problem Does This Solve?

When one AI agent tries to research, plan, code, and review a large task inside a single bloated chat, things go wrong fast: invented imports, half-finished edits, accidental `git push` to `main`, or rubber-stamped self-reviews.

| Without Agent Team | With Agent Team |
| :--- | :--- |
| One bloated context guesses file paths & APIs | **Read-only Researcher** verifies real files, imports, and types first |
| Edits start before you agree on the design | **3 Pre-Code Gates** confirm stack/libraries, SVG & Mermaid diagrams, Figma wireframes (`frontend-design`), saved `docs/BLUEPRINT.md` spec, and a saved `docs/PLAN.md` Sprint/Task board + `docs/TEST_CASES.md` anti-fake-test gate |
| One overloaded agent tries to build a whole sprint | **Specialist Domain Builders** (DB, Backend, Frontend, Infra) run **1 Sprint & 1 Task at a time** sequentially on scoped files |
| Agent approves its own buggy code | **Fresh Reviewer(s)** audit **every Sprint before commit** without editing code (auto-splits on large diffs) |
| Safety relies only on "please don't" prompts | **Runtime PreToolUse hooks** block destructive Git commands, `.env` edits, and >400-line file bloat in code |
| Heavy ceremony even for a 1-line typo | **3-Tier Sizing** handles trivial tasks directly with zero subagent overhead |

---

## Quick Start (60 Seconds)

**Prerequisites:** [Node.js >= 18](https://nodejs.org/) and Git. Works on **Windows, macOS, and Linux**.

```bash
# 1. Clone this repository
git clone https://github.com/bimanthaperera-lab/Agent-team-skill.git
cd Agent-team-skill

# 2. Install globally for BOTH Antigravity and Claude Code
node scripts/sync.js --global

# 3. Verify your machine setup is healthy
node scripts/doctor.js
```

> **Done!** Open **any project** (React, Next.js, Node, Python, Go, Rust, Java, Flutter, etc.) and start a **new conversation** so Antigravity or Claude Code loads the new skills, rules, and runtime safety hooks automatically.

---

## How It Works

Every request is sized first so small edits stay fast and complex changes get full engineering rigor:

```mermaid
flowchart TD
    U["Your Request"] --> S{"Step 0: Task Sizing"}

    S -->|"Tier 0: Trivial<br/>(Q&A, typo, 1-2 lines)"| T0["Direct Reply / Edit<br/>Zero subagents, zero ceremony"]
    S -->|"Tier 1: Lightweight<br/>(1-2 files, non-security)"| T1["Fast-Track<br/>Quick Check -> 1 Builder -> Verify"]
    S -->|"Tier 2: Full Team<br/>(New app, 3+ files, feature, DB/Auth, audit)"| PA["Phase A: 3 Pre-Code Gates<br/>Gate 1: Stack Interview -> Gate 2: Save docs/BLUEPRINT.md + SVGs -> Gate 3: Save docs/PLAN.md + docs/TEST_CASES.md"]

    PA -->|"You Approve Blueprint & Sprint Plan"| PB["Phase B: Active Sprint — Task by Task (1 Sprint & 1 Task at a Time)<br/>Specialist Builder per Task (DB / API / UI + frontend-design) -> Verify & Mark [x]"]
    PB --> PC["Phase C: Mandatory Sprint Review (Before Commit)<br/>1 Reviewer (3-7 files) or 2-3 Parallel Reviewers (8+ files / multi-domain)"]

    PC -->|"Findings (P0/P1/P2)<br/>User Approves Fixes (Max 2 Passes)"| FIX["Targeted Specialist Builder Fix"]
    FIX --> PC
    PC -->|"PASS — No critical issues found."| PD["Mark Sprint [x] & Verified Commit -> Next Sprint / Delivery"]
```

### 3-Tier Task Sizing

| Tier | When It Activates | What Happens |
| :--- | :--- | :--- |
| **Tier 0 — Trivial** | Simple Q&A, typo fixes, copy edits, 1–2 line tweaks | Handled directly by the Team Lead. No subagents, no heavy skills. |
| **Tier 1 — Lightweight** | 1–2 source files, isolated non-security bug fix | Quick inspection → 1 **Builder** (+ regression test) → real verification checks. |
| **Tier 2 — Full Team** | New apps, 3+ source/config files, new features, refactors, DB schemas, auth/security, plans, or audits | **3 Pre-Code Gates** → saved `docs/BLUEPRINT.md` + `docs/PLAN.md` + `docs/TEST_CASES.md` → **1 Sprint & 1 Task at a time** Specialist Builders → mandatory **Sprint Review before commit**. |

### 3 Pre-Code Gates & Task-by-Task Specialist Sprints

For new apps and major features ([`new-project.md`](./core/playbooks/new-project.md)), **no application code is written** until three user-approved gates pass — eliminating assumption-driven rework, hallucinations, and token waste:

1. **Gate 1 — Discovery & Stack Interview:** Scans existing code first (if brownfield), then asks only missing decisions with **2–3 concrete options + `(Recommended)` + trade-offs** (target users, MVP goal, stack & libraries, scope, and Figma vs HTML/ASCII wireframes).
2. **Gate 2 — Blueprint, Applicable Diagrams & Wireframes (`docs/BLUEPRINT.md`):** Locks Functional/Non-Functional requirements, In/Out-of-Scope, User Stories + Acceptance Criteria, **applicable diagrams only** (standalone **SVG** Use Case & Site Map saved to `docs/diagrams/*.svg`, plus **Mermaid** System Architecture, User Flow, ER, Sequence — skipping irrelevant ones), and UI wireframes (Figma MCP/plugin or HTML/ASCII fallback) with **`frontend-design` mandatory** for all UI work, saving the approved spec to `docs/BLUEPRINT.md`.
3. **Gate 3 — Saved Sprint Plan & Test Cases (`docs/PLAN.md` + `docs/TEST_CASES.md`):** Saves locked Shared Contracts, an ordered Sprint checklist (`Sprint 1` → `Task 1.1`, `Task 1.2`, ...) with specialist owners, file ownership, dependencies, and exit criteria (cross-referencing `docs/BLUEPRINT.md`), plus an approved `docs/TEST_CASES.md` anti-fake-test table (`TC-*` happy/edge/negative-security cases, skipped only if no testable logic applies) before coding begins.
4. **Sequential Specialist Execution (1 Sprint & 1 Task at a Time):** Executes **one Sprint** and **one Task** at a time (`Task 1.1` → matching domain specialist: DB, Backend/API, Frontend/UI + `frontend-design`, or Infra → verify & mark `[x]` → `Task 1.2`), followed by a **mandatory independent Sprint Review (`PASS`) before committing** and moving to the next Sprint.

> **Token-Lean Progressive Disclosure:** Core orchestration stays slim (`SKILL.md` ~7 KB, `guardrails.md` ~4 KB) and loads [`references/skill-matrix.md`](./core/skills/agent-team/references/skill-matrix.md), [`references/diagram-standards.md`](./core/skills/agent-team/references/diagram-standards.md), and [`references/parallel-review.md`](./core/skills/agent-team/references/parallel-review.md) only on demand.

### Auto-Split Independent Review (Phase C)

Reviewers never edit code and never approve their own work. Any Reviewer findings (`P0`/`P1`/`P2`) require **explicit user approval before fixing** (zero silent auto-fix, max 2 passes), and timed-out or failed subagents always stop for user confirmation rather than triggering silent parent-context takeover. On larger changes, review automatically scales so one context never gets overloaded:

| Diff Size / Scope | Reviewers Spawned | How Work Is Split |
| :--- | :--- | :--- |
| **3–7 files (single domain)** | **1 Fresh Reviewer** | Runs full build/lint/test suite + strict P0/P1 audit |
| **8+ files OR 2+ domains** *(e.g. API + DB + UI)* | **2–3 Parallel Reviewers** | **Reviewer-A:** full build/test suite + contracts/logic (single build runner, no cache clash)<br>**Reviewer-B:** security, auth/IDOR, secrets & DB integrity<br>**Reviewer-C:** UI, accessibility & performance *(when frontend touched)* |
| **Production Go-Live Audit** | **Up to 4 Parallel Lanes** | Trust-boundary coverage map + 4 domain lanes via [`major-release.md`](./core/playbooks/major-release.md) |

---

## Meet the 4 Agent Roles

| Role | What They Can Do | What They Cannot Do | Deliverable |
| :--- | :--- | :--- | :--- |
| **Researcher** | Read files, search code, inspect `package.json` & types | Never edits files or runs shell commands | Verified **Context Packet** (`path:line` pointers, `≤ 350 words`) |
| **Planner** | Draft Gate 2 Blueprint (`docs/BLUEPRINT.md`: Requirements, Scope, User Stories, applicable SVG Use Case/Site Map & Mermaid Architecture/User Flow/ER/Sequence diagrams, Wireframes) and Gate 3 `docs/PLAN.md` + `docs/TEST_CASES.md` (locked shared contracts, Sprint/Task board & `TC-*` test specs) | Never edits files or runs shell commands | Approved **`docs/BLUEPRINT.md`**, **`docs/PLAN.md`** & **`docs/TEST_CASES.md`** (locked **Shared Contracts**, Sprint Board & `TC-*` specs) |
| **Builder** | Execute **1 assigned Task at a time** as a domain specialist (DB, Backend/API, Frontend/UI with mandatory `frontend-design`, Infra), write tests, run scoped checks | Never touches unowned files or starts extra tasks; stops & escalates blockers | Minimal, secure code + tests + **Handoff Report** (`≤ 250 words`) |
| **Reviewer** | Audit **every Sprint before commit**, run real build/lint/test/CLI checks, verify tests 1:1 against `docs/TEST_CASES.md` (rejecting missing/weakened/fake `TC-*` tests as `P1`), flag confirmed P0/P1 findings | **Never modifies source files** (verified via `git status`) | Observed CLI evidence + `PASS — No critical issues found.` or confirmed P0/P1 findings |

> **Single Point of Contact:** Subagents never interrupt you directly. All open questions, approval gates (including Reviewer findings and subagent timeouts), and missing-skill install prompts flow cleanly through the **Team Lead**.

---

## Runtime Safety Guardrails

Unlike prompt-only rules that an AI can accidentally ignore, **Agent Team** enforces hard safety checks **before tool execution** using shared Node.js engines in [`core/hooks/`](./core/hooks/) — including commands hidden inside `bash -c`, `cmd /c`, PowerShell `&`, or `$(...)` substitutions.

| Protection Area | Blocked / Gated Automatically | Allowed Safely |
| :--- | :--- | :--- |
| **Destructive Git** | `git reset --hard`, `git clean -f`/`-fd`, `git checkout -f` / `-- .`, `git restore .`, `git push --force`/`-f`/`+ref`, `git branch -D`, `git rebase`, `git stash drop`/`clear` | `git status`, `git diff`, `git branch -d`, `git checkout <file>`, normal commits |
| **Protected Branches** | Direct pushes to `main`/`master` — including branch-aware bare `git push`, `git push <remote>`, `git push <url>`, and `HEAD` pushes while on `main`/`master` (handles worktrees, `-C`, `--git-dir`), plus unconditional `git push --all` and `--mirror`; deleting `main`/`master` | Pushing feature branches (`git push -u origin feat/...`) or bare `git push` on a feature branch |
| **History & Hook Bypass** | `git commit --amend`, `git commit --no-verify`/`-n`, `git push --no-verify` | Normal commits (even if the commit message mentions `--no-verify` or `;`) |
| **Blind Staging & `.env` Secrets** | `git add .`, `git add -A`/`--all`, `git add .env*`, and **direct writes/edits to `.env*` files** | Explicit file staging; staging or editing `.env.example`, `.env.sample`, `.env.template` |
| **400-Line Source Guardrail** | Creating or growing eligible source files past **400 lines** (including `Append: true`) — prompts for confirmation in Antigravity / blocks with split hint in Claude Code | Files `<= 400` lines, shrinking/same-size edits on legacy >400-line files, docs/JSON/lockfiles/migrations/fixtures |

<details>
<summary><strong>How hooks wire into Antigravity & Claude Code (technical details)</strong></summary>

- **Antigravity:** `.agents/hooks.json` runs `pre-tool-use.js` (`run_command` → `git-guard.js` + `git-branch.js` + `shell-parser.js`) and `file-guard.js` (`write_to_file`/`replace_file_content`/`multi_replace_file_content` → `.env` guard + 400-line check) using strict protojson stdout (`{ decision: "allow" | "deny" | "force_ask", reason? }`, exit `0`).
- **Claude Code:** `.claude/settings.json` runs `pre-tool-use.sh` (`Bash` → `git-guard.js --claude` with Python/`jq` fallback), `file-guard.sh` (`Write|Edit|MultiEdit` → `file-guard.js --claude`), and `stop.sh` (exit `0` allow, exit `2` + stderr block).

</details>

---

## Installation & Sync

All install modes run through one cross-platform CLI: **`node scripts/sync.js`** (with `./sync.sh` and `.\sync.ps1` as thin wrappers). Symlinks are avoided so Windows and Antigravity read every file reliably, and existing user hooks/settings/custom agents are **preserved via safe JSON merging**.

### Option A — Global Install (Recommended: Works Across All Projects)

```bash
node scripts/sync.js --global
# Optional wrappers:  ./sync.sh --global   |   .\sync.ps1 -Global
```

**Installs automatically:**
- **Antigravity (`~/.gemini/config/`):** `skills/agent-team/`, 5 hooks (`pre-tool-use.js`, `file-guard.js`, `git-guard.js`, `git-branch.js`, `shell-parser.js`), safe merge into `hooks.json`, and global rules (`agent-team-core.md`, `git-safety.md`).
- **Claude Code (`~/.claude/`):** `skills/agent-team/`, 4 managed subagents (`researcher`, `planner`, `builder`, `reviewer`), 7 hooks (`pre-tool-use.sh`, `file-guard.sh`, `stop.sh` + 4 canonical JS engines), and safe merge into `settings.json` with quoted `"$HOME/.claude/hooks/..."` paths.

### Option B — Per-Project Install (Share Setup Inside a Team Repo)

```bash
node scripts/sync.js --project /path/to/your-project
# Optional wrappers:  ./sync.sh --project /path/to/your-project   |   .\sync.ps1 -ProjectPath "C:\path\to\your-project"
```

Installs `.agents/` and `.claude/` skills, agents, rules, and hooks, safely merges `.agents/hooks.json` and `.claude/settings.json`, and copies `AGENTS.md` / `CLAUDE.md` only if missing (never overwrites existing project instructions).

### Option C — Repo Sync (When Contributing to This Repo)

Edit files **only inside `core/`**, then sync to `.agents/` and `.claude/`:

```bash
node scripts/sync.js
```

---

## Optional Companion Skills

The orchestrator assigns external skills deterministically by **Role × Domain × Trigger** (see [`references/skill-matrix.md`](./core/skills/agent-team/references/skill-matrix.md)) — with **`frontend-design` mandatory** for all UI design, wireframing, and frontend implementation. If an assigned skill is missing, it stops and asks whether you want to install it or use a built-in fallback.

```bash
# Engineering quality & security (addyosmani/agent-skills)
npx skills add addyosmani/agent-skills --skill security-and-hardening api-and-interface-design accessibility-engineering performance-optimization code-simplification

# Workflow & verification discipline (obra/superpowers)
npx skills add obra/superpowers --skill brainstorming writing-plans test-driven-development systematic-debugging requesting-code-review verification-before-completion
```

---

## Project Memory & Playbooks

### Shared Memory (`.agents/MEMORY.md`)
Drop a short `.agents/MEMORY.md` (`≤ 150 lines`, verified facts only, zero secrets/PII) into any project so agents immediately know your stack, exact test commands, locked architectural decisions, and recurring gotchas. The orchestrator checks `.agents/MEMORY.md` → `core/memory/MEMORY.md` → `MEMORY.md` automatically and skips silently if none exist.

### Built-In Operational Playbooks
| Playbook | File | When To Use |
| :--- | :--- | :--- |
| **New Project / Major Feature** | [`new-project.md`](./core/playbooks/new-project.md) | 3 Pre-Code Gates: Stack/Library Interview → Requirements, Applicable Diagrams (SVG Use Case/Site Map + Mermaid Architecture/User Flow/ER/Sequence) & Figma Wireframes (`frontend-design`) saved to `docs/BLUEPRINT.md` → Saved `docs/PLAN.md` + `docs/TEST_CASES.md` & 1-Sprint / 1-Task-at-a-Time Specialist Loop |
| **Feature Release** | [`feature-release.md`](./core/playbooks/feature-release.md) | Completing a feature: edge/error states, tests, feature flags, PR & review gate |
| **Bug Hotfix** | [`bug-hotfix.md`](./core/playbooks/bug-hotfix.md) | Fast root-cause isolation → minimal patch + regression test → verify |
| **Pre-Release** | [`pre-release.md`](./core/playbooks/pre-release.md) | Routine staging/deploy check: build, lint, tests, security & migration check |
| **Major Release / Go-Live** | [`major-release.md`](./core/playbooks/major-release.md) | Full production audit split across 4 parallel read-only lanes |
| **Schema / API Migration** | [`schema-migration.md`](./core/playbooks/schema-migration.md) | Breaking-change audit, approval gates, rollback plan & expand/contract steps |

---

## Verification, Doctor & CI

Zero external test packages — everything runs on Node.js's built-in test runner:

```bash
node scripts/verify.js        # Runs all tests/*.test.js, core/.agents/.claude parity, LF check, JSON validation & <=400-line limit
node scripts/doctor.js        # Audits your global Antigravity & Claude Code installation, hooks, legacy rules & companion skills
node scripts/doctor.js --json # Machine-readable JSON health report
```

- **Cross-OS CI:** [`.github/workflows/verify.yml`](./.github/workflows/verify.yml) runs `verify.js` and checks zero sync drift on both `ubuntu-latest` and `windows-latest` on every push and PR.
- **Prompt Regression Checklist:** [`tests/scenarios.md`](./tests/scenarios.md) provides 7 end-to-end orchestration test scenarios to run after editing `SKILL.md` or agent role prompts.

---

## Project Structure

> **Contributor Rule:** Edit roles, skills, hooks, guardrails, playbooks, and memory **only inside `core/`**, then run `node scripts/sync.js` and `node scripts/verify.js`.

<details>
<summary><strong>Click to expand full directory layout</strong></summary>

```text
Agent-team-skill/
├── README.md
├── AGENTS.md                         # Always-on routing + non-negotiable safety floor
├── CLAUDE.md                         # "@AGENTS.md" + Claude Code adapter notes
├── .gitattributes                    # Enforces LF line endings across all OS checkouts
├── .github/workflows/verify.yml      # GitHub Actions CI (ubuntu-latest + windows-latest)
├── core/                             # Single Source of Truth (edit ONLY here)
│   ├── agents/                       # researcher.md, planner.md, builder.md, reviewer.md
│   ├── hooks/                        # file-guard.js, git-branch.js, git-guard.js, shell-parser.js
│   ├── skills/agent-team/            # Slim SKILL.md + on-demand references/ (guardrails, skill-matrix, diagram-standards, parallel-review)
│   ├── playbooks/                    # new-project, feature-release, bug-hotfix, pre-release, major-release, schema-migration
│   └── memory/MEMORY.md              # Shared memory template & hygiene rules
├── .agents/                          # Antigravity adapter (hooks.json, hooks/, rules/, synced skills/)
├── .claude/                          # Claude Code adapter (settings.json, hooks/, synced agents/ & skills/)
├── scripts/
│   ├── sync.js                       # Unified cross-platform installer & sync CLI
│   ├── lib/json-merge.js             # Non-destructive JSON merge helpers
│   ├── doctor.js                     # Global installation health-check CLI
│   └── verify.js                     # Automated test, parity, LF, config & line-limit verifier
├── tests/
│   ├── git-guard.test.js             # Git & shell-wrapper guardrail tests
│   ├── git-branch.test.js            # Branch-aware push, worktree & remote URL tests
│   ├── file-guard.test.js            # .env edit protection & 400-line guardrail tests
│   ├── sync.test.js                  # Repo/project/global sync & JSON merge tests
│   ├── doctor.test.js                # Diagnostics CLI & legacy-rule guard tests
│   └── scenarios.md                  # Manual prompt & orchestration regression checklist
├── sync.sh                           # Thin bash wrapper -> scripts/sync.js
└── sync.ps1                          # Thin PowerShell wrapper -> scripts/sync.js
```

</details>

---

## Cleaning Up Legacy Always-On Rules

If you previously used standalone always-on rule files (`automatic-skill-routing.md`, `engineering-discipline.md`, `minimal-code-changes.md`, `security-and-secrets.md`, `strict-code-audit.md`, or an old `trigger: always_on` `git-safety.md`), you can safely delete them after running `node scripts/sync.js --global`. Run `node scripts/doctor.js` anytime to confirm no legacy rules remain.
