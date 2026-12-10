#!/usr/bin/env bash
set -euo pipefail

# Lightweight wrap-up hook: reminds about uncommitted changes if inside a Git repo (non-blocking).
if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  DIRTY="$(git status --porcelain 2>/dev/null || true)"
  if [[ -n "$DIRTY" ]]; then
    echo "Session wrap-up: workspace has uncommitted changes. Review 'git status' before committing." >&2
  fi
fi

exit 0
