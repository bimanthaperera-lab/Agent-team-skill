<div align="center">

# Agent Team Skill

**A dual-platform, phase-by-phase multi-agent orchestrator for Google Antigravity and Claude Code.**

[![Platform](https://img.shields.io/badge/Platforms-Antigravity%20%7C%20Claude%20Code-4F46E5?style=flat-square)](#)
[![Architecture](https://img.shields.io/badge/Source%20of%20Truth-core%2F-10B981?style=flat-square)](#project-structure)
[![Guardrails](https://img.shields.io/badge/Runtime%20Hooks-Git%20%26%20Secrets-F59E0B?style=flat-square)](#runtime-safety-guardrails)
[![Sync](https://img.shields.io/badge/Sync-Zero%20Symlinks%20%7C%20Non--Destructive-0EA5E9?style=flat-square)](#installation--sync)

*Right-sized task routing, read-only discovery, locked contracts for parallel builders, independent P0/P1 verification, and cross-platform runtime guardrails — maintained from a single `core/` directory.*

</div>

---

## Why This Exists

Running complex engineering tasks in one bloated agent context causes hallucinated imports, conflicting edits, skipped checks, and rubber-stamped reviews. **Agent Team** fixes this by splitting work across specialized, isolated subagents with strict tool boundaries — while bypassing ceremony on small tasks.

- **Single Source of Truth (`core/`):** Edit skills, agent roles, guardrails, playbooks, and memory once, then sync cleanly to both **Antigravity** (`.agents/`) and **Claude Code** (`.claude/`).
- **3-Tier Task Sizing:** Direct execution for trivial tweaks, fast-track for 1–2 file fixes, and full 4-phase orchestration for multi-file or security-sensitive changes.
- **Explicit Skill Assignment (No Free Auto-Routing):** Uses a deterministic Role × Trigger skill matrix so subagents load only explicitly assigned skills (and ask the user to install or fall back if a recommended skill is missing).
- **Shared Contract Locks:** Locks exported signatures, DTOs, and API shapes before parallel Builders touch strictly non-overlapping files.
- **True Independent Verification:** A fresh Reviewer (read + verify only, never edits code) runs real build/typecheck/lint/test commands and audits strictly for confirmed P0/P1 issues (hard cap: 2 passes).
- **Dual-Platform Runtime Hooks:** Blocks destructive Git commands, protected-branch pushes, blind `git add .`, `.env` staging/edits, and >400-line source-file growth at tool-execution time on both Antigravity and Claude Code.

---

## Architecture & Workflow

```mermaid
flowchart TD
    U["User Request"] --> S{"Step 0: Task Sizing"}

    S -->|"Tier 0: Trivial (Q&A, typo, 1-2 lines)"| T0["Direct Execution (No subagents or heavy skills)"]
    S -->|"Tier 1: Lightweight (1-2 files, non-security)"| T1["Fast-Track: Quick Check -> 1 Builder -> Verify"]
    S -->|"Tier 2: Full Team (3+ files, feature, DB/Auth, Plan)"| PA["Phase A: Discovery & Planning (Researcher -> Planner -> User Gate)"]

    PA -->|"User Confirms Plan & Contracts"| PB["Phase B: Parallel Builders (Non-overlapping Files + Boundary Check)"]
    PB --> PC["Phase C: Fresh Independent Reviewer (Read + Run Checks Only)"]

    PC -->|"Confirmed P0/P1 (Max 2 Passes)"| FIX["Targeted Builder Fix"]
    FIX --> PC
    PC -->|"PASS — No critical issues found."| PD["Phase D: Delivery (Optional Git + Memory + Summary)"]
```

---

## 3-Tier Task Sizing

| Tier | When It Triggers | Execution Path |
| :--- | :--- | :--- |
| **Tier 0 — Trivial** | Simple Q&A, typo fixes, copy edits, 1–2 line config tweaks | Handled directly by Team Lead. Zero subagents, zero heavy skills. |
| **Tier 1 — Lightweight** | 1–2 files, straightforward bug fix or isolated change (no DB/auth/security) | Quick discovery → single **Builder** → real verification checks (Reviewer only if risky). |
| **Tier 2 — Full Team** | 3+ files, new features, refactors, DB schemas, auth/security, user-provided plans, or code audits | Full **Phase A → B → C → D** orchestration with confirmation gates, contract locks, and fresh independent review. |

---

## Specialized Roles & Tool Boundaries

| Role | Tool Boundary | Recommended Model Tier | Primary Output & Budget |
| :--- | :--- | :--- | :--- |
| **Researcher** | Strictly Read-Only (`Read`, `Grep`, `Glob`) | Fast / Light for scanning; default for deep debugging | Verified **Context Packet** (`≤ 300 words`, `path:line` pointers) |
| **Planner** | Strictly Read-Only (`Read`, `Grep`, `Glob`) | Default / Strong | Phased **Mission Plan**, **Shared Contracts**, and open questions for Team Lead |
| **Builder** | Read + Write + Run Commands (owned files only) | Default / Strong | Minimal, secure code + tests + **Handoff Report** (`≤ 200 words`); stops & escalates on scope/contract blockers |
| **Reviewer** | Read + Run Verification Commands (**No Code Edits**) | Default / Strong | Real full-project check output + `PASS — No critical issues found.` or confirmed **P0/P1** findings |

> **Subagent Communication Rule:** Subagents never prompt the user directly. All open questions, missing-skill install prompts, plan refinements, and approval gates flow back through the **Team Lead**.

---

## Explicit Skill Assignment & Companion Skills

Instead of letting subagents guess across all installed skills, the Team Lead assigns skills deterministically by **Role × Trigger** (defined in [`core/skills/agent-team/SKILL.md`](./core/skills/agent-team/SKILL.md)). If an assigned external skill is missing, the Team Lead asks whether to install it or use a fallback.

Recommended companion skills (two non-overlapping sources):
- **Engineering quality & security** from [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills):
  ```bash
  npx skills add addyosmani/agent-skills --skill security-and-hardening api-and-interface-design accessibility-engineering performance-optimization code-simplification
  ```
- **Workflow & verification discipline** from [`obra/superpowers`](https://github.com/obra/superpowers):
  ```bash
  npx skills add obra/superpowers --skill brainstorming writing-plans test-driven-development systematic-debugging requesting-code-review verification-before-completion
  ```

*(Deep security audit principles—trust-boundary coverage mapping, disprove-first candidate validation, and domain blind-spot checks for Web/Auth, Client-Side, Supply-Chain, Cloud, and AI/LLM—are built cleanly into `major-release.md` and `reviewer.md` without requiring a separate heavy audit harness.)*

---

## Runtime Safety Guardrails

Both platforms share canonical rule engines in `core/hooks/` (`git-guard.js`, `git-branch.js`, `shell-parser.js`, and `file-guard.js` — synced automatically to `.agents/hooks/` and `.claude/hooks/` by `node scripts/sync.js`, `./sync.sh`, and `.\sync.ps1`) that evaluate shell commands and file edits before execution — including commands nested inside shell wrappers (`bash -c`, `cmd /c`, PowerShell `&`, and `$(...)` / backtick substitutions):

- **Antigravity:** `.agents/hooks.json` → `.agents/hooks/pre-tool-use.js` → `git-guard.js` (`+ git-branch.js`, `shell-parser.js`) for `run_command`, and `.agents/hooks/file-guard.js` for file write/edit tools (cross-platform Node.js, strict protojson stdout contract)
- **Claude Code:** `.claude/settings.json` → `.claude/hooks/pre-tool-use.sh` → `git-guard.js` (Node.js primary + verified Python/`jq` fallback) for `Bash`, `.claude/hooks/file-guard.sh` → `file-guard.js` for `Write|Edit|MultiEdit`, plus `stop.sh`

| Category | Blocked / Gated Automatically | Allowed Safely |
| :--- | :--- | :--- |
| **Destructive Git** | `git reset --hard`, `git clean -f`/`-fd`, `git checkout -f`/`--force`, `git checkout -- .`/`"."`/`./`, `git restore .`/`"."`/`./`, `git push --force`/`-f`/`-uf`, force-push refspecs (`+branch`), `git branch -D`/`-df`/`--delete --force`, `git rebase`, `git stash drop`/`clear` | `git status`, `git diff`, `git branch -d`, `git push -u origin <branch>`, `git checkout <file>` |
| **Protected Branches** | Direct push to `main`/`master` — including branch-aware bare `git push`, `git push <remote>`, and `HEAD` pushes while on `main`/`master`, plus unconditional `git push --all` and `git push --mirror` (`force_ask` in Antigravity / blocked in Claude Code); deleting `main`/`master` (`:main`, `--delete main`) | Pushing to feature/topic branches (`git push -u origin feat/...`) or bare `git push` while on a non-protected branch |
| **History / Hook Bypass** | `git commit --amend`, `git commit --no-verify`/`-n`/`-nm`, `git push --no-verify` | Normal commits and pushes (including quoted messages mentioning flags or `;` / `\|`) |
| **Staging & Secrets** | `git add .`/`"."`/`./`, `git add -A`, `git add --all`, `git add .env`, `.env.local`, `.env*`, `path/.env.production` | Explicit file staging, `.env.example`, `.env.sample`, `.env.template`, `.gitignore` |
| **File Edits & Line Limit** | `file-guard.js` (+ `.claude/hooks/file-guard.sh`) blocks direct writes/edits to sensitive `.env*` files; gates creating or growing eligible source files past **400 lines** (`force_ask` in Antigravity / blocked in Claude Code) | Editing `.env.example`/`.sample`/`.template`, normal source files `<= 400` lines, and shrinking/same-size edits on legacy >400-line files |
| **Shell Wrappers** | Destructive/unsafe Git commands wrapped in `bash -c`, `sh -c`, `cmd /c`, PowerShell `&` / `pwsh -c`, or `$(...)` command substitutions | Safe wrapped commands (e.g., `bash -c "git status"`) |

---

## Installation & Sync

All syncing is powered by the unified cross-platform Node.js CLI `node scripts/sync.js`, with `./sync.sh` (macOS / Linux / Git Bash) and `.\sync.ps1` (Windows PowerShell) provided as thin wrappers.

Symlinks are avoided intentionally so Antigravity and Windows environments read all files reliably. Syncing is **non-destructive**: only the 4 managed agent files (`researcher.md`, `planner.md`, `builder.md`, `reviewer.md`) are updated, and JSON hook configs are safely merged to preserve any existing user hooks or custom settings.

### 1. Clone the Repository

```bash
git clone https://github.com/bimanthaperera-lab/Agent-team-skill.git
cd Agent-team-skill
```

### 2. Install Globally (Available Across All Projects)

**Cross-platform (Node.js >= 18):**
```bash
node scripts/sync.js --global
```

**Thin wrappers (optional):**
```bash
./sync.sh --global     # macOS / Linux / Git Bash
```
```powershell
.\sync.ps1 -Global     # Windows PowerShell
```

**What this installs automatically:**
- **Antigravity Skill:** `~/.gemini/config/skills/agent-team/` (with bundled `agents/`, `playbooks/`, and `references/guardrails.md`)
- **Antigravity Global Hooks:** `~/.gemini/config/hooks/` (`pre-tool-use.js`, `file-guard.js`, `git-guard.js`, `git-branch.js`, `shell-parser.js`) and safe non-destructive merge of `"agent-team-git-and-secrets-guard"` into `~/.gemini/config/hooks.json` (preserving any existing user hooks)
- **Antigravity Global Rules:** `~/.gemini/config/rules/agent-team-core.md` (auto-generated from `AGENTS.md` with `trigger: always_on` frontmatter) and `~/.gemini/config/rules/git-safety.md` (`trigger: model_decision`)
- **Claude Code Skill:** `~/.claude/skills/agent-team/`
- **Claude Code Subagents:** `~/.claude/agents/{researcher,planner,builder,reviewer}.md`
- **Claude Code Global Hooks & Settings Parity:** `~/.claude/hooks/` (`pre-tool-use.sh`, `file-guard.sh`, `stop.sh`, `file-guard.js`, `git-guard.js`, `git-branch.js`, `shell-parser.js`) and safe non-destructive merge into `~/.claude/settings.json` with quoted `"$HOME/.claude/hooks/..."` commands (preserving existing user hooks and settings)

> **Note:** Start a **new conversation** after `--global` install so Antigravity and Claude Code load the updated skills, hooks, and rules. On Windows, if your PowerShell execution policy is `AllSigned`, run `node scripts/sync.js --global` directly or `./sync.sh --global` inside Git Bash.

### 3. Install Into a Target Project (Full Setup: Skills + Agents + Rules + Runtime Hooks)

**Cross-platform (Node.js >= 18):**
```bash
node scripts/sync.js --project /path/to/your-project
```

**Thin wrappers (optional):**
```bash
./sync.sh --project /path/to/your-project          # macOS / Linux / Git Bash
```
```powershell
.\sync.ps1 -ProjectPath "C:\path\to\your-project"  # Windows PowerShell
```

**What this installs into your target project:**
- `.agents/skills/agent-team/`, `.agents/rules/git-safety.md`, `.agents/hooks/` (`pre-tool-use.js` + canonical `file-guard.js`, `git-guard.js`, `git-branch.js`, `shell-parser.js`), and safe non-destructive merge into `.agents/hooks.json` *(creates if missing; preserves existing user hooks if present)*
- `.claude/skills/agent-team/`, `.claude/agents/*.md`, `.claude/hooks/` (`pre-tool-use.sh`, `file-guard.sh`, `stop.sh` + canonical `file-guard.js`, `git-guard.js`, `git-branch.js`, `shell-parser.js`), and safe non-destructive merge into `.claude/settings.json` *(creates if missing; preserves existing user hooks and settings if present)*
- `AGENTS.md` and `CLAUDE.md` *(copied only if missing — never overwrites existing project instructions)*

### 4. Sync Inside This Repo (After Editing `core/`)

Syncs `core/skills/`, `core/agents/`, `core/playbooks/`, and `core/hooks/*.js` into both `.agents/` and `.claude/`:

```bash
node scripts/sync.js   # Cross-platform canonical CLI
./sync.sh              # macOS / Linux / Git Bash wrapper
```
```powershell
.\sync.ps1             # Windows PowerShell wrapper
```

---

## Verification & Tests

Run the built-in harness verifier, environment doctor, and regression test suites (Node.js built-in test runner — zero external dependencies):

```bash
node scripts/verify.js              # Runs all tests/*.test.js, sync parity, LF line endings, JSON/file checks, and <=400-line guardrail
node scripts/doctor.js              # Audits global Antigravity & Claude Code install parity, hook configs, legacy rules, and companion skills
node scripts/doctor.js --json       # Machine-readable JSON diagnostics report
```

- **Manual & E2E Scenarios:** See [`tests/scenarios.md`](./tests/scenarios.md) for end-to-end runtime hook and sync verification checklists.
- **GitHub Actions CI:** [`.github/workflows/verify.yml`](./.github/workflows/verify.yml) automatically runs `node scripts/verify.js`, `node scripts/sync.js --help`, `node scripts/sync.js`, and `git diff --exit-code` on both `ubuntu-latest` and `windows-latest`.

---

## Project Structure

> Edit roles, skills, hooks, guardrails, playbooks, and memory **only inside `core/`**, then run `node scripts/sync.js` (or `./sync.sh` / `.\sync.ps1`) to update `.agents/` and `.claude/`.

<details>
<summary><strong>Click to expand full directory layout</strong></summary>

```text
Agent-team-skill/
├── README.md
├── AGENTS.md                         # Slim always-on routing + non-negotiable safety floor
├── CLAUDE.md                         # "@AGENTS.md" + Claude Code adapter notes
├── .gitattributes                    # Enforces LF line endings across all OS checkouts
├── .github/
│   └── workflows/
│       └── verify.yml                # GitHub Actions CI (ubuntu-latest + windows-latest)
├── core/                             # Single Source of Truth (edit ONLY here)
│   ├── agents/                       # Roles with Claude YAML frontmatter tool restrictions
│   │   ├── researcher.md             # Strictly read-only codebase & dependency verifier
│   │   ├── planner.md                # Strictly read-only plan refiner, contract locker & phase designer
│   │   ├── builder.md                # Minimal, secure implementation + scope-escalation rules
│   │   └── reviewer.md               # Read + verify only (no code edits) P0/P1 auditor
│   ├── hooks/                        # Canonical cross-platform PreToolUse guardrail modules
│   │   ├── file-guard.js             # Secret .env edit blocker & 400-line source-file guardrail
│   │   ├── git-branch.js             # Pure-FS current-branch resolver (supports worktrees & -C)
│   │   ├── git-guard.js              # Git & secrets policy evaluator (Antigravity + Claude Code)
│   │   └── shell-parser.js           # Quote-aware shell tokenizer & wrapper/substitution unwrapper
│   ├── skills/
│   │   └── agent-team/
│   │       ├── SKILL.md              # Main orchestrator skill (3-tier sizing, contracts, routing)
│   │       └── references/
│   │           └── guardrails.md     # Canonical Engineering, Minimal Diff, Secrets & Git Safety rules
│   ├── playbooks/                    # Repeatable multi-step operational runbooks (auto-checked & bundled)
│   │   ├── README.md                 # Playbook index
│   │   ├── feature-release.md        # Feature completion, PR & feature-flag checklist
│   │   ├── bug-hotfix.md             # Fast root-cause isolation -> minimal patch + regression test -> verify
│   │   ├── pre-release.md            # Routine merge/staging/deploy gate
│   │   ├── major-release.md          # Production go-live audit with parallel read-only agent lanes
│   │   └── schema-migration.md       # DB/API breaking changes, approval gates, rollback & expand/contract
│   └── memory/
│       └── MEMORY.md                 # Shared learnings & project decisions
├── .agents/                          # Antigravity adapter
│   ├── hooks.json                    # PreToolUse hook config for run_command and file edit tools
│   ├── hooks/
│   │   ├── pre-tool-use.js           # Thin Antigravity protojson adapter for shell commands
│   │   ├── file-guard.js             # Synced from core/hooks/file-guard.js
│   │   ├── git-guard.js              # Synced from core/hooks/git-guard.js
│   │   ├── git-branch.js             # Synced from core/hooks/git-branch.js
│   │   └── shell-parser.js           # Synced from core/hooks/shell-parser.js
│   ├── rules/
│   │   └── git-safety.md             # model_decision rule for Git operations
│   └── skills/
│       └── agent-team/               # Synced self-contained bundle (SKILL.md, agents/, playbooks/, references/)
├── .claude/                          # Claude Code adapter
│   ├── settings.json                 # Hook configuration (Bash, Write|Edit|MultiEdit, Stop)
│   ├── hooks/
│   │   ├── pre-tool-use.sh           # Delegates Bash checks to git-guard.js (with Python/jq fallback)
│   │   ├── file-guard.sh             # Delegates Write|Edit|MultiEdit checks to file-guard.js
│   │   ├── file-guard.js             # Synced from core/hooks/file-guard.js
│   │   ├── git-guard.js              # Synced from core/hooks/git-guard.js
│   │   ├── git-branch.js             # Synced from core/hooks/git-branch.js
│   │   ├── shell-parser.js           # Synced from core/hooks/shell-parser.js
│   │   └── stop.sh                   # Lightweight session wrap-up reminder
│   ├── agents/                       # Synced non-destructively from core/agents/
│   └── skills/
│       └── agent-team/               # Synced self-contained bundle (SKILL.md, agents/, playbooks/, references/)
├── scripts/
│   ├── sync.js                       # Canonical cross-platform sync & installer CLI
│   ├── lib/
│   │   └── json-merge.js             # Non-destructive hooks.json & settings.json merge helpers
│   ├── doctor.js                     # Environment & global-install diagnostics CLI (--json supported)
│   └── verify.js                     # Automated test, sync parity, LF, JSON, and line-limit verifier
├── tests/
│   ├── git-guard.test.js             # Unit & E2E tests for git-guard, shell-parser & hook adapters
│   ├── git-branch.test.js            # Unit tests for pure-FS Git branch resolution
│   ├── file-guard.test.js            # Unit & CLI tests for .env edit protection & 400-line guardrail
│   ├── sync.test.js                  # Integration tests for repo, project & global sync + JSON merging
│   ├── doctor.test.js                # Unit & CLI tests for doctor.js diagnostics
│   └── scenarios.md                  # Manual & end-to-end verification scenario checklist
├── sync.sh                           # Thin bash wrapper -> scripts/sync.js (macOS / Linux / Git Bash)
└── sync.ps1                          # Thin PowerShell wrapper -> scripts/sync.js (Windows PowerShell)
```

</details>

---

## Memory & Playbooks

- **Project-Agnostic Memory:** The orchestrator checks `.agents/MEMORY.md` → `core/memory/MEMORY.md` → `MEMORY.md` (in that order) and skips silently if none exist.
- **Built-In Checklists** (short playbooks; resolved in order: `.agents/playbooks/` → `core/playbooks/` → bundled `playbooks/`):

| Playbook | File | Purpose |
| :--- | :--- | :--- |
| **Feature Release** | [`core/playbooks/feature-release.md`](./core/playbooks/feature-release.md) | Feature completion gate: requirements, edge/error states, feature tests, UI flows, feature flags, and Reviewer pass. |
| **Bug Triage & Hotfix** | [`core/playbooks/bug-hotfix.md`](./core/playbooks/bug-hotfix.md) | Fast flow for production/runtime bugs: Researcher root-cause isolation → minimal patch + regression test → Reviewer verification. |
| **Pre-Release / Deploy** | [`core/playbooks/pre-release.md`](./core/playbooks/pre-release.md) | Routine merge/staging/deploy gate: build/typecheck/lint/tests, secrets & security audit, DB migration check, and safe Git/PR checklist. |
| **Major Release / Go-Live** | [`core/playbooks/major-release.md`](./core/playbooks/major-release.md) | Full production go-live audit split into 4 parallel read-only agent lanes (Infra/Security, Auth/DB, Frontend/SEO/Build, Conditional Modules). |
| **DB / API Migration** | [`core/playbooks/schema-migration.md`](./core/playbooks/schema-migration.md) | Breaking-change audit, mandatory approval gates, rollback plan, and backward-compatible expand → migrate → contract phases. |

---

## Replacing Legacy Always-On Rules

Once synced and verified, you can safely remove legacy always-on rule files (`automatic-skill-routing.md`, `engineering-discipline.md`, `git-safety.md`, `minimal-code-changes.md`, `security-and-secrets.md`, `strict-code-audit.md`). All their protections now live cleanly inside `AGENTS.md`, `core/`, `.agents/rules/git-safety.md`, `.agents/hooks.json`, and `.claude/hooks/`.
