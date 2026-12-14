#!/usr/bin/env bash
set -euo pipefail

# Reads Claude Code PreToolUse JSON payload from stdin and blocks destructive Git / secret-staging commands.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INPUT="$(cat)"

if [[ -z "${INPUT// }" ]]; then
  exit 0
fi

# Prefer Node.js + shared canonical git-guard.js (synced from core/hooks/git-guard.js)
if command -v node >/dev/null 2>&1 && [[ -f "${SCRIPT_DIR}/git-guard.js" ]]; then
  node "${SCRIPT_DIR}/git-guard.js" --claude <<< "$INPUT"
  exit $?
fi

# Fallback if Node.js is unavailable: extract command via verified Python or jq
CMD=""
if python3 -c "import sys" >/dev/null 2>&1; then
  PY_BIN="python3"
elif python -c "import sys" >/dev/null 2>&1; then
  PY_BIN="python"
else
  PY_BIN=""
fi

if [[ -n "$PY_BIN" ]]; then
  CMD="$("$PY_BIN" -c 'import json, sys
try:
    data = json.load(sys.stdin)
    print(data.get("tool_input", {}).get("command", ""))
except Exception:
    print("")' <<< "$INPUT")"
elif command -v jq >/dev/null 2>&1; then
  CMD="$(jq -r '.tool_input.command // empty' <<< "$INPUT" 2>/dev/null || true)"
else
  exit 0
fi

if [[ -z "${CMD// }" ]]; then
  exit 0
fi

if echo "$CMD" | grep -Eq '(^|[;&|[:space:]])git(\.exe)?[[:space:]]+(reset([[:space:]]+.*)?[[:space:]]+--hard([[:space:]]|[;&|]|$)|clean([[:space:]]+.*)?[[:space:]]+(-[a-zA-Z]*f[a-zA-Z]*|--force)([[:space:]]|[;&|]|$)|checkout([[:space:]]+.*)?[[:space:]]+((--[[:space:]]+)?["'\'']?\.[/\\]?["'\'']?|-[a-zA-Z]*f[a-zA-Z]*|--force)([[:space:]]|[;&|]|$)|restore([[:space:]]+.*)?[[:space:]]+["'\'']?\.[/\\]?["'\'']?([[:space:]]|[;&|]|$)|push([[:space:]]+.*)?[[:space:]]+(--force(-[a-z-]+)?|-[a-zA-Z]*f[a-zA-Z]*|--no-verify|\+[^[:space:]]+)([[:space:]]|[;&|]|$)|push([[:space:]]+[^[:space:]]+)+[[:space:]]+([^[:space:]]*:)?(refs/heads/)?(main|master)([[:space:]]|[;&|]|$)|commit([[:space:]]+.*)?[[:space:]]+(--no-verify|--amend|-[a-zA-Z]*n[a-zA-Z]*)([[:space:]]|[;&|]|$)|branch([[:space:]]+.*)?[[:space:]]+(-[a-zA-Z]*D[a-zA-Z]*|-[a-zA-Z]*d[a-zA-Z]*f[a-zA-Z]*|-[a-zA-Z]*f[a-zA-Z]*d[a-zA-Z]*|--delete[[:space:]]+--force|--force[[:space:]]+--delete)([[:space:]]|[;&|]|$)|rebase([[:space:]]|[;&|]|$)|stash[[:space:]]+(drop|clear)([[:space:]]|[;&|]|$))'; then
  echo "Blocked by pre-tool-use guardrail: destructive, protected-branch, or hook-bypassing Git command requires explicit user execution/approval." >&2
  exit 2
fi

if echo "$CMD" | grep -Eq '(^|[;&|[:space:]])git(\.exe)?[[:space:]]+add([[:space:]]+.*)?[[:space:]]+(-A|--all|["'\'']?\.[/\\]?["'\'']?)([[:space:]]|[;&|]|$)'; then
  echo "Blocked by pre-tool-use guardrail: avoid blind 'git add .' / 'git add -A'. Stage specific task-related files intentionally." >&2
  exit 2
fi

CLEAN_ENV_CMD="$(printf '%s' "$CMD" | tr '[:upper:]' '[:lower:]' | sed -E 's/\.env\.(example|sample|template)//g')"
if echo "$CLEAN_ENV_CMD" | grep -Eq '(^|[;&|[:space:]])git(\.exe)?[[:space:]]+add([[:space:]]+.*)?[[:space:]]+([^[:space:]]*[/\\'\''"])?\.env([.*?[][^[:space:]'\''";&|]*)?([[:space:]'\''";&|]|$)'; then
  echo "Blocked by pre-tool-use guardrail: never stage or commit .env files." >&2
  exit 2
fi

exit 0
