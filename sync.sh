#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js ('node') is required to run sync.sh. Install Node.js >= 18 and retry." >&2
  exit 1
fi

SYNC_SCRIPT="${SCRIPT_DIR}/scripts/sync.js"
if command -v cygpath >/dev/null 2>&1; then
  SYNC_SCRIPT="$(cygpath -w "$SYNC_SCRIPT")"
fi

exec node "$SYNC_SCRIPT" "$@"
