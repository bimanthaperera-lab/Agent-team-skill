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
- **Dual-Platform Runtime Hooks:** Blocks destructive Git commands, blind `git add .`, and `.env` staging at tool-execution time on both Antigravity and Claude Code.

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

Both platforms share a single canonical rule engine in `core/hooks/git-guard.js` + `core/hooks/shell-parser.js` (synced automatically to `.agents/hooks/` and `.claude/hooks/` by `./sync.sh` and `.\sync.ps1`) that evaluates shell commands before execution — including commands nested inside shell wrappers (`bash -c`, `cmd /c`, PowerShell `&`, and `$(...)` / backtick substitutions):

- **Antigravity:** `.agents/hooks.json` → `.agents/hooks/pre-tool-use.js` → `git-guard.js` (cross-platform Node.js, strict protojson stdout contract)
- **Claude Code:** `.claude/settings.json` → `.claude/hooks/pre-tool-use.sh` → `git-guard.js` (Node.js primary + verified Python/`jq` fallback) + `stop.sh`

| Category | Blocked / Gated Automatically | Allowed Safely |
| :--- | :--- | :--- |
| **Destructive Git** | `git reset --hard`, `git clean -f`/`-fd`, `git checkout -f`/`--force`, `git checkout -- .`/`"."`/`./`, `git restore .`/`"."`/`./`, `git push --force`/`-f`/`-uf`, force-push refspecs (`+branch`), `git branch -D`/`-df`/`--delete --force`, `git rebase`, `git stash drop`/`clear` | `git status`, `git diff`, `git branch -d`, `git push -u origin <branch>`, `git checkout <file>` |
| **Protected Branches** | Direct push to `main`/`master` (`force_ask` confirmation in Antigravity / blocked in Claude Code); deleting `main`/`master` (`:main`, `--delete main`) | Pushing to feature/topic branches (`git push -u origin feat/...`) |
| **History / Hook Bypass** | `git commit --amend`, `git commit --no-verify`/`-n`/`-nm`, `git push --no-verify` | Normal commits and pushes (including quoted messages mentioning flags or `;` / `\|`) |
| **Staging & Secrets** | `git add .`/`"."`/`./`, `git add -A`, `git add --all`, `git add .env`, `.env.local`, `.env*`, `path/.env.production` | Explicit file staging, `.env.example`, `.env.sample`, `.env.template`, `.gitignore` |
| **Shell Wrappers** | Destructive/unsafe Git commands wrapped in `bash -c`, `sh -c`, `cmd /c`, PowerShell `&` / `pwsh -c`, or `$(...)` command substitutions | Safe wrapped commands (e.g., `bash -c "git status"`) |

---

## Installation & Sync

Symlinks are avoided intentionally so Antigravity and Windows environments read all files reliably. Agent syncing is **non-destructive**: only the 4 managed agent files (`researcher.md`, `planner.md`, `builder.md`, `reviewer.md`) are updated, preserving any other custom agents in `~/.claude/agents/` or target projects.

### 1. Clone the Repository

```bash
git clone https://github.com/bimanthaperera-lab/Agent-team-skill.git
cd Agent-team-skill
```

### 2. Install Globally (Available Across All Projects)

**macOS / Linux / Git Bash (recommended on Windows):**
```bash
./sync.sh --global
```

**Windows PowerShell:**
```powershell
.\sync.ps1 -Global
```

**What this installs automatically:**
- **Antigravity Skill:** `~/.gemini/config/skills/agent-team/` (with bundled `agents/`, `playbooks/`, and `references/guardrails.md`)
- **Antigravity Global Hooks:** `~/.gemini/config/hooks/` (`pre-tool-use.js`, `git-guard.js`, `shell-parser.js`) and safe non-destructive merge of `"agent-team-git-and-secrets-guard"` into `~/.gemini/config/hooks.json` (preserving any existing user hooks)
- **Antigravity Global Rules:** `~/.gemini/config/rules/agent-team-core.md` (auto-generated from `AGENTS.md` with `trigger: always_on` frontmatter) and `~/.gemini/config/rules/git-safety.md` (`trigger: model_decision`)
- **Claude Code Skill:** `~/.claude/skills/agent-team/`
- **Claude Code Subagents:** `~/.claude/agents/{researcher,planner,builder,reviewer}.md`

> **Note:** Start a **new conversation** after `--global` install so Antigravity loads the updated skills, hooks, and rules. On Windows, if your PowerShell execution policy is `AllSigned`, run `./sync.sh` inside **Git Bash** instead of `.\sync.ps1`.

### 3. Install Into a Target Project (Full Setup: Skills + Agents + Rules + Runtime Hooks)

**macOS / Linux / Git Bash:**
```bash
./sync.sh --project /path/to/your-project
```

**Windows PowerShell:**
```powershell
.\sync.ps1 -ProjectPath "C:\path\to\your-project"
```

**What this installs into your target project:**
- `.agents/skills/agent-team/`, `.agents/rules/git-safety.md`, `.agents/hooks/` (`pre-tool-use.js` + canonical `git-guard.js` & `shell-parser.js`), `.agents/hooks.json` *(copied only if missing)*
- `.claude/skills/agent-team/`, `.claude/agents/*.md`, `.claude/hooks/` (`pre-tool-use.sh`, `stop.sh`, + canonical `git-guard.js` & `shell-parser.js`), `.claude/settings.json` *(copied only if missing)*
- `AGENTS.md` and `CLAUDE.md` *(copied only if missing — never overwrites existing project instructions)*

### 4. Sync Inside This Repo (After Editing `core/`)

Syncs `core/skills/`, `core/agents/`, `core/playbooks/`, and `core/hooks/*.js` into both `.agents/` and `.claude/`:

```bash
./sync.sh        # macOS / Linux / Git Bash
```
```powershell
.\sync.ps1       # Windows PowerShell
```

---

## Verification & Tests

Run the built-in sync integrity verifier and guardrail test suite (Node.js built-in test runner — zero external dependencies):

```bash
node scripts/verify.js              # Verifies core/ <-> .agents/ <-> .claude/ sync parity, JSON validity, and LF line endings
node --test tests/git-guard.test.js # Runs unit & end-to-end hook tests for git-guard.js, shell-parser.js, and wrappers
```

---

## Project Structure

> Edit roles, skills, hooks, guardrails, playbooks, and memory **only inside `core/`**, then run `./sync.sh` or `.\sync.ps1` to update `.agents/` and `.claude/`.

<details>
<summary><strong>Click to expand full directory layout</strong></summary>

```text
Agent-team-skill/
├── README.md
├── AGENTS.md                         # Slim always-on routing + non-negotiable safety floor
├── CLAUDE.md                         # "@AGENTS.md" + Claude Code adapter notes
├── core/                             # Single Source of Truth (edit ONLY here)
│   ├── agents/                       # Roles with Claude YAML frontmatter tool restrictions
│   │   ├── researcher.md             # Strictly read-only codebase & dependency verifier
│   │   ├── planner.md                # Strictly read-only plan refiner, contract locker & phase designer
│   │   ├── builder.md                # Minimal, secure implementation + scope-escalation rules
│   │   └── reviewer.md               # Read + verify only (no code edits) P0/P1 auditor
│   ├── hooks/                        # Canonical cross-platform PreToolUse guardrail modules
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
│   ├── hooks.json                    # PreToolUse hook config for run_command
│   ├── hooks/
│   │   ├── pre-tool-use.js           # Thin Antigravity protojson adapter
│   │   ├── git-guard.js              # Synced from core/hooks/git-guard.js
│   │   └── shell-parser.js           # Synced from core/hooks/shell-parser.js
│   ├── rules/
│   │   └── git-safety.md             # model_decision rule for Git operations
│   └── skills/
│       └── agent-team/               # Synced self-contained bundle (SKILL.md, agents/, playbooks/, references/)
├── .claude/                          # Claude Code adapter
│   ├── settings.json                 # Hook configuration
│   ├── hooks/
│   │   ├── pre-tool-use.sh           # Delegates to git-guard.js (with Python/jq fallback)
│   │   ├── git-guard.js              # Synced from core/hooks/git-guard.js
│   │   ├── shell-parser.js           # Synced from core/hooks/shell-parser.js
│   │   └── stop.sh                   # Lightweight session wrap-up reminder
│   ├── agents/                       # Synced non-destructively from core/agents/
│   └── skills/
│       └── agent-team/               # Synced self-contained bundle (SKILL.md, agents/, playbooks/, references/)
├── scripts/
│   └── verify.js                     # Automated sync parity, JSON, and hook integrity verifier
├── tests/
│   └── git-guard.test.js             # Node.js test suite for git-guard, shell-parser & hook adapters
├── sync.sh                           # Sync & installer script (macOS / Linux / Git Bash)
└── sync.ps1                          # Sync & installer script (Windows PowerShell)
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
