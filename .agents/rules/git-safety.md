---
trigger: model_decision
description: "Whenever running Git commands, staging files, switching branches, or preparing commits."
---

# Git Safety

Whenever running Git commands or preparing commits:
- **Check state first:** Run `git status` and `git diff` before making changes or committing. Never overwrite, discard, or stash-drop uncommitted user work.
- **No destructive actions without approval:** Never run `git reset --hard`, `git clean -fd`/`-f`, `git checkout -- .`, `git restore .`, `git push --force`/`-f`, `git branch -D`, `git stash drop`/`clear`, or history rewrites (`git commit --amend` / `git rebase`) without explicit user approval.
- **Intentional staging:** Stage only task-related files explicitly—avoid blind `git add .` / `git add -A` and never stage `.env` secret files (only `.env.example` templates).
- **Clean commits:** Review `git diff --staged` before committing, write focused commits with clear messages, and never bypass Git hooks (`--no-verify` / `-n`).
- **Protect main branches:** Do not commit or push directly to `main`/`master` unless explicitly asked.
