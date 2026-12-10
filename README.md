# My Agent Team (Antigravity + Claude Code)

A single-repo, adapter-based **Agent Team** setup that works across both **Google Antigravity** and **Claude Code**.

`core/` is the **Single Source of Truth**. Edit agent roles, skills, playbooks, and memory only inside `core/`, then run `./sync.sh` (macOS/Linux/Git Bash) or `.\sync.ps1` (Windows PowerShell) to keep `.agents/` (Antigravity) and `.claude/` (Claude Code) synchronized.

---

## Repository Structure

```text
my-agent-team/
├── README.md
├── AGENTS.md                         # Slim always-on routing + safety floor (read by Antigravity)
├── CLAUDE.md                         # "@AGENTS.md" + Claude Code adapter notes
├── core/                             # Single Source of Truth (edit only here)
│   ├── agents/                       # Roles with Claude YAML frontmatter tool restrictions
│   │   ├── researcher.md             # Strictly read-only codebase & dependency verifier
│   │   ├── planner.md                # Strictly read-only plan refiner, contract locker & phase designer
│   │   ├── builder.md                # Minimal, secure implementation + scope-escalation rules
│   │   └── reviewer.md               # Read + verify only (no code edits) P0/P1 auditor
│   ├── skills/                       # Open-standard SKILL.md folders
│   │   └── agent-team/
│   │       ├── SKILL.md              # Main orchestrator skill (3-tier sizing, contracts, routing)
│   │       └── references/
│   │           └── guardrails.md     # Canonical Engineering, Minimal Diff, Secrets & Git Safety rules
│   ├── playbooks/                    # Repeatable multi-step operational runbooks (auto-checked)
│   │   └── README.md
│   └── memory/
│       └── MEMORY.md                 # Shared learnings & project decisions
├── .claude/                          # Claude Code adapter
│   ├── settings.json                 # Hook configuration
│   ├── hooks/
│   │   ├── pre-tool-use.sh           # Cross-platform guardrail blocking destructive Git / .env staging
│   │   └── stop.sh                   # Lightweight session wrap-up check
│   ├── agents/                       # Synced non-destructively from core/agents/
│   └── skills/                       # Synced from core/skills/ (+ agent-team/agents/)
├── .agents/                          # Antigravity adapter
│   ├── hooks.json                    # PreToolUse hook config for run_command
│   ├── hooks/
│   │   └── pre-tool-use.js           # Cross-platform Node.js guardrail (protojson contract)
│   ├── rules/
│   │   └── git-safety.md             # model_decision rule for Git operations
│   └── skills/                       # Synced from core/skills/ (+ agent-team/agents/)
├── sync.sh                           # Sync script (macOS / Linux / Git Bash)
└── sync.ps1                          # Sync script (Windows PowerShell)
```

---

## How It Works

1. **3-Tier Task Sizing (Right-Sized Overhead):**
   - **Tier 0 — Trivial** (Q&A, typo, copy edit, 1–2 line tweak): Executes directly without subagents or heavy skills.
   - **Tier 1 — Lightweight / Fast-Track** (1–2 files, straightforward non-security change): Fast discovery + single Builder + verification, skipping heavy multi-phase ceremony.
   - **Tier 2 — Full Agent Team** (3+ files, new feature, DB/auth/security, user-provided plan, or audit): Full 4-phase orchestration (`Phase A → B → C → D`).
2. **Dynamic Skill Routing & Project-Agnostic Memory/Playbooks:**
   - Dynamically matches installed skills without hardcoded lists, checks workspace memory (`.agents/MEMORY.md` → `core/memory/MEMORY.md` → `MEMORY.md`), and checks `.agents/playbooks/` or `core/playbooks/`.
3. **Strict Role Isolation, Contract Locks & Model Tiering:**
   - **Researcher & Planner** are strictly read-only (with Researcher recommended on a fast/light model tier). Subagents never prompt the user directly—the **Team Lead** relays open questions and confirmation gates.
   - **Shared Contract Lock** freezes exported signatures, types/DTOs, and API payloads before parallel **Builders** run on strictly non-overlapping files. Builders immediately stop & escalate if they need an unowned file or contract change.
   - **Phase Boundary Integration Checks** run full-project build/typecheck/lint/test verification before advancing phases.
   - **Independent Reviewer** runs in a fresh context with read + verify permissions only (never edits code, never approves its own code), capped at **2 audit-and-fix passes**.
4. **Runtime Hooks on Both Platforms:**
   - Both **Antigravity** (`.agents/hooks.json` + `.agents/hooks/pre-tool-use.js`) and **Claude Code** (`.claude/settings.json` + `.claude/hooks/pre-tool-use.sh`) enforce destructive Git (`reset --hard`, `clean -f`, `checkout -- .`, `restore .`, `push --force`/`-f`, `branch -D`, `--amend`, `rebase`, `--no-verify`/`-n`, `stash drop`), blind staging (`git add .` / `-A`), and `.env` staging protection (while allowing `.env.example`/`.sample`/`.template`).

---

## Sync & Installation

Symlinks are avoided intentionally so Antigravity reads all synced files reliably. Agent syncing is **non-destructive**: only the 4 managed agent files (`researcher.md`, `planner.md`, `builder.md`, `reviewer.md`) are updated, preserving any other custom agents in `~/.claude/agents/` or target projects.

### 1. Sync Inside This Repo (after editing `core/`)
**macOS / Linux / Git Bash:**
```bash
chmod +x sync.sh
./sync.sh
```
**Windows (PowerShell):**
```powershell
.\sync.ps1
```

### 2. Install Globally (available across all projects)
**macOS / Linux / Git Bash:**
```bash
./sync.sh --global
```
**Windows (PowerShell):**
```powershell
.\sync.ps1 -Global
```
Syncs skills to **`~/.gemini/config/skills/`** (Antigravity global discovery root) & `~/.claude/skills/`, and copies the 4 managed agents non-destructively into `~/.claude/agents/`.

### 3. Install Into a Target Project
**macOS / Linux / Git Bash:**
```bash
./sync.sh --project /path/to/your-project
```
**Windows (PowerShell):**
```powershell
.\sync.ps1 -ProjectPath "C:\path\to\your-project"
```
Installs skills, agents, Antigravity rules/hooks (`.agents/hooks.json`), Claude hooks (`.claude/settings.json`), and copies `AGENTS.md` / `CLAUDE.md` only if they do not already exist in the target project.

---

## Replacing Older Always-On Rules

Once synced and verified, you can remove legacy always-on rule files (`automatic-skill-routing.md`, `engineering-discipline.md`, `git-safety.md`, `minimal-code-changes.md`, `security-and-secrets.md`, `strict-code-audit.md`). All their protections now live cleanly inside `AGENTS.md`, `core/`, `.agents/rules/git-safety.md`, `.agents/hooks.json`, and `.claude/hooks/`.
