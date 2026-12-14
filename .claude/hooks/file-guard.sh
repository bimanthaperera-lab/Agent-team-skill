#!/usr/bin/env bash
set -euo pipefail

# Reads Claude Code PreToolUse JSON payload for Write/Edit/MultiEdit and enforces file-guard rules.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INPUT="$(cat)"

if [[ -z "${INPUT// }" ]]; then
  exit 0
fi

# Prefer Node.js + shared canonical file-guard.js (synced from core/hooks/file-guard.js)
if command -v node >/dev/null 2>&1 && [[ -f "${SCRIPT_DIR}/file-guard.js" ]]; then
  node "${SCRIPT_DIR}/file-guard.js" --claude <<< "$INPUT"
  exit $?
fi

# Fallback if Node.js is unavailable: extract file_path via python or jq and block sensitive .env edits
FILE_PATH=""
if python3 -c "import sys" >/dev/null 2>&1; then
  PY_BIN="python3"
elif python -c "import sys" >/dev/null 2>&1; then
  PY_BIN="python"
else
  PY_BIN=""
fi

if [[ -n "$PY_BIN" ]]; then
  FILE_PATH="$("$PY_BIN" -c 'import json, sys
try:
    data = json.load(sys.stdin)
    print(data.get("tool_input", {}).get("file_path", ""))
except Exception:
    print("")' <<< "$INPUT")"
elif command -v jq >/dev/null 2>&1; then
  FILE_PATH="$(jq -r '.tool_input.file_path // empty' <<< "$INPUT" 2>/dev/null || true)"
else
  exit 0
fi

if [[ -z "${FILE_PATH// }" ]]; then
  exit 0
fi

BASE_NAME="$(basename "$FILE_PATH" | tr '[:upper:]' '[:lower:]')"
case "$BASE_NAME" in
  .env.example|.env.sample|.env.template)
    exit 0
    ;;
  .env|.env.*)
    echo "Blocked by file-guard guardrail: direct writes/edits to secret env files ('$FILE_PATH') are not allowed. Use template files like .env.example." >&2
    exit 2
    ;;
esac

exit 0
