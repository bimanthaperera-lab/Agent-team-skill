#!/usr/bin/env bash
set -euo pipefail

# Reads Claude Code PreToolUse JSON payload from stdin and blocks destructive Git / secret-staging commands.
INPUT="$(cat)"

if [[ -z "${INPUT// }" ]]; then
  exit 0
fi

# Prefer Node.js (zero WindowsApps python3 stub issues, quote-aware parsing)
if command -v node >/dev/null 2>&1; then
  node -e '
const fs = require("fs");
let data = {};
try { data = JSON.parse(fs.readFileSync(0, "utf8")); } catch { process.exit(0); }
const cmd = (data && data.tool_input && typeof data.tool_input.command === "string") ? data.tool_input.command : "";
if (!cmd.trim()) process.exit(0);

const splitSegments = (input) => {
  const segs = [];
  let cur = "", q = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (q) {
      cur += ch;
      if (ch === "\\" && q === "\"" && i + 1 < input.length) cur += input[++i];
      else if (ch === q) q = null;
      continue;
    }
    if (ch === "\x27" || ch === "\"") { q = ch; cur += ch; continue; }
    if (ch === ";" || ch === "\r" || ch === "\n") { if (cur.trim()) segs.push(cur); cur = ""; continue; }
    if (ch === "&" && input[i + 1] === "&") { if (cur.trim()) segs.push(cur); cur = ""; i++; continue; }
    if (ch === "|") { if (cur.trim()) segs.push(cur); cur = ""; if (input[i + 1] === "|") i++; continue; }
    cur += ch;
  }
  if (cur.trim()) segs.push(cur);
  return segs;
};

const stripQuotes = (s) => s.replace(/"(?:\\.|[^"\\])*"|\x27(?:\\.|[^\x27\\])*\x27/g, "\"\"");
const isSensitiveEnv = (tok) => {
  const cleaned = tok.replace(/^[\x27"]|[\x27"]$/g, "").replace(/\\/g, "/");
  const base = cleaned.split("/").pop();
  if (!base) return false;
  const lower = base.toLowerCase();
  if ([".env.example", ".env.sample", ".env.template"].includes(lower)) return false;
  return /^\.env(?:[.*?[]|$)/.test(lower);
};

for (const segment of splitSegments(cmd)) {
  const trimmed = segment.trim();
  const m = trimmed.match(/^(?:(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|\x27[^\x27]*\x27|\S+)\s+)*)(?:"[^"]*[/\\]git(?:\.exe)?"|\x27[^\x27]*[/\\]git(?:\.exe)?\x27|(?:[^\s"\x27`]*[/\\])?git(?:\.exe)?)(?:\s+(?:-[Cc]\s+(?:"[^"]*"|\x27[^\x27]*\x27|\S+)|--git-dir(?:=(?:"[^"]*"|\x27[^\x27]*\x27|\S+)|\s+(?:"[^"]*"|\x27[^\x27]*\x27|\S+))|--work-tree(?:=(?:"[^"]*"|\x27[^\x27]*\x27|\S+)|\s+(?:"[^"]*"|\x27[^\x27]*\x27|\S+))|--no-pager))*\s+([a-z-]+)(.*)$/i);
  if (!m) continue;
  const sub = m[1].toLowerCase();
  const rawRest = m[2] || "";
  const rest = stripQuotes(rawRest);

  const fail = (msg) => { process.stderr.write("Blocked by pre-tool-use guardrail: " + msg + "\n"); process.exit(2); };

  if (sub === "reset" && /(?:^|\s)--hard(?=\s|$)/.test(rest)) fail("git reset --hard requires explicit user execution/approval.");
  if (sub === "clean" && /(?:^|\s)(?:--force|-[a-zA-Z]*f[a-zA-Z]*)(?=\s|$)/.test(rest)) fail("git clean -f requires explicit user execution/approval.");
  if (sub === "checkout" && /(?:^|\s)(?:--\s+)?\.[/\\]?(?=\s|$)/.test(rest)) fail("git checkout -- . / . discards uncommitted work and requires explicit user approval.");
  if (sub === "restore" && /(?:^|\s)\.[/\\]?(?=\s|$)/.test(rest)) fail("git restore . discards uncommitted work and requires explicit user approval.");
  if (sub === "push" && /(?:^|\s)(?:--force(?:-[a-z-]+)?|-[a-zA-Z]*f[a-zA-Z]*)(?=\s|$)/.test(rest)) fail("force push (--force / -f) requires explicit user execution/approval.");
  if (sub === "commit" && /(?:^|\s)(?:--no-verify|-[a-zA-Z]*n[a-zA-Z]*)(?=\s|$)/.test(rest)) fail("bypassing Git hooks (--no-verify / -n) is not allowed.");
  if (sub === "commit" && /(?:^|\s)--amend(?=\s|$)/.test(rest)) fail("git commit --amend requires explicit user approval.");
  if (sub === "branch" && /(?:^|\s)-D(?=\s|$)/.test(rest)) fail("git branch -D requires explicit user approval.");
  if (sub === "rebase") fail("git rebase requires explicit user approval.");
  if (sub === "stash" && /(?:^|\s)(?:drop|clear)(?=\s|$)/.test(rest)) fail("git stash drop/clear requires explicit user approval.");
  if (sub === "add") {
    if (/(?:^|\s)(?:-A|--all|\.[/\\]?)(?=\s|$)/.test(rest)) fail("avoid blind git add . / -A. Stage specific task-related files intentionally.");
    const tokens = rawRest.match(/"[^"]*"|\x27[^\x27]*\x27|\S+/g) || [];
    for (const tok of tokens) {
      if (tok.startsWith("-")) continue;
      if (isSensitiveEnv(tok)) fail("never stage or commit secret env files (" + tok + "). Only .env.example/.sample/.template are allowed.");
    }
  }
}
process.exit(0);
' <<< "$INPUT"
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

if echo "$CMD" | grep -Eq '(^|[;&|[:space:]])git(\.exe)?[[:space:]]+(reset([[:space:]]+.*)?[[:space:]]+--hard([[:space:]]|[;&|]|$)|clean([[:space:]]+.*)?[[:space:]]+(-[a-zA-Z]*f[a-zA-Z]*|--force)([[:space:]]|[;&|]|$)|checkout([[:space:]]+.*)?[[:space:]]+(--[[:space:]]+)?\.[/\\]?([[:space:]]|[;&|]|$)|restore([[:space:]]+.*)?[[:space:]]+\.[/\\]?([[:space:]]|[;&|]|$)|push([[:space:]]+.*)?[[:space:]]+(--force(-[a-z-]+)?|-[a-zA-Z]*f[a-zA-Z]*)([[:space:]]|[;&|]|$)|commit([[:space:]]+.*)?[[:space:]]+(--no-verify|--amend|-[a-zA-Z]*n[a-zA-Z]*)([[:space:]]|[;&|]|$)|branch([[:space:]]+.*)?[[:space:]]+-D([[:space:]]|[;&|]|$)|rebase([[:space:]]|[;&|]|$)|stash[[:space:]]+(drop|clear)([[:space:]]|[;&|]|$))'; then
  echo "Blocked by pre-tool-use guardrail: destructive or hook-bypassing Git command requires explicit user execution/approval." >&2
  exit 2
fi

if echo "$CMD" | grep -Eq '(^|[;&|[:space:]])git(\.exe)?[[:space:]]+add([[:space:]]+.*)?[[:space:]]+(-A|--all|\.[/\\]?)([[:space:]]|[;&|]|$)'; then
  echo "Blocked by pre-tool-use guardrail: avoid blind 'git add .' / 'git add -A'. Stage specific task-related files intentionally." >&2
  exit 2
fi

CLEAN_ENV_CMD="$(printf '%s' "$CMD" | tr '[:upper:]' '[:lower:]' | sed -E 's/\.env\.(example|sample|template)//g')"
if echo "$CLEAN_ENV_CMD" | grep -Eq '(^|[;&|[:space:]])git(\.exe)?[[:space:]]+add([[:space:]]+.*)?[[:space:]]+([^[:space:]]*[/\\'\''"])?\.env([.*?[][^[:space:]'\''";&|]*)?([[:space:]'\''";&|]|$)'; then
  echo "Blocked by pre-tool-use guardrail: never stage or commit .env files." >&2
  exit 2
fi

exit 0
