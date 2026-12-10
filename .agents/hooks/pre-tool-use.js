#!/usr/bin/env node
"use strict";

/**
 * Antigravity PreToolUse hook for `run_command`.
 * Blocks destructive/hook-bypassing Git commands, blind staging, and `.env` staging.
 * Strictly follows Antigravity protojson stdout contract (always exit 0).
 */

const fs = require("fs");

function allow() {
  process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(JSON.stringify({ decision: "deny", reason }) + "\n");
  process.exit(0);
}

function splitShellSegments(cmd) {
  const segments = [];
  let current = "";
  let quote = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (quote) {
      current += ch;
      if (ch === "\\" && quote === '"' && i + 1 < cmd.length) {
        current += cmd[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === ";" || ch === "\r" || ch === "\n") {
      if (current.trim()) segments.push(current);
      current = "";
      continue;
    }
    if (ch === "&" && cmd[i + 1] === "&") {
      if (current.trim()) segments.push(current);
      current = "";
      i++;
      continue;
    }
    if (ch === "|") {
      if (current.trim()) segments.push(current);
      current = "";
      if (cmd[i + 1] === "|") i++;
      continue;
    }
    current += ch;
  }
  if (current.trim()) segments.push(current);
  return segments;
}

function stripQuotedStrings(segment) {
  // Replace quoted strings with empty quotes so flag checks do not false-positive on commit messages
  return segment.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
}

function isSensitiveEnvToken(rawToken) {
  const cleaned = rawToken.replace(/^['"]|['"]$/g, "").replace(/\\/g, "/");
  const base = cleaned.split("/").pop();
  if (!base) return false;
  const lower = base.toLowerCase();
  const safeTemplates = new Set([".env.example", ".env.sample", ".env.template"]);
  if (safeTemplates.has(lower)) return false;
  return /^\.env(?:[.*?[]|$)/.test(lower);
}

function checkGitSegment(segment) {
  const trimmed = segment.trim();
  if (!trimmed) return null;

  // Match `git` / `git.exe` (including quoted/unquoted paths) and optional leading global flags (including quoted values)
  const gitMatch = trimmed.match(
    /^(?:(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+)*)(?:"[^"]*[/\\]git(?:\.exe)?"|'[^']*[/\\]git(?:\.exe)?'|(?:[^\s"'`]*[/\\])?git(?:\.exe)?)(?:\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+)|--git-dir(?:=(?:"[^"]*"|'[^']*'|\S+)|\s+(?:"[^"]*"|'[^']*'|\S+))|--work-tree(?:=(?:"[^"]*"|'[^']*'|\S+)|\s+(?:"[^"]*"|'[^']*'|\S+))|--no-pager))*\s+([a-z-]+)(.*)$/i
  );
  if (!gitMatch) return null;

  const subcmd = gitMatch[1].toLowerCase();
  const rawRest = gitMatch[2] || "";
  const restNoQuotes = stripQuotedStrings(rawRest);

  if (subcmd === "reset" && /(?:^|\s)--hard(?=\s|$)/.test(restNoQuotes)) {
    return "Blocked by guardrail: 'git reset --hard' is destructive and requires explicit user execution/approval.";
  }

  if (subcmd === "clean" && /(?:^|\s)(?:--force|-[a-zA-Z]*f[a-zA-Z]*)(?=\s|$)/.test(restNoQuotes)) {
    return "Blocked by guardrail: 'git clean -f' is destructive and requires explicit user execution/approval.";
  }

  if (subcmd === "checkout" && /(?:^|\s)(?:--\s+)?\.[/\\]?(?=\s|$)/.test(restNoQuotes)) {
    return "Blocked by guardrail: 'git checkout -- .' / 'git checkout .' discards uncommitted work and requires explicit user approval.";
  }

  if (subcmd === "restore" && /(?:^|\s)\.[/\\]?(?=\s|$)/.test(restNoQuotes)) {
    return "Blocked by guardrail: 'git restore .' discards uncommitted work and requires explicit user approval.";
  }

  if (subcmd === "push" && /(?:^|\s)(?:--force(?:-[a-z-]+)?|-[a-zA-Z]*f[a-zA-Z]*)(?=\s|$)/.test(restNoQuotes)) {
    return "Blocked by guardrail: force pushing ('git push --force' / '-f') requires explicit user execution/approval.";
  }

  if (subcmd === "commit") {
    if (/(?:^|\s)(?:--no-verify|-[a-zA-Z]*n[a-zA-Z]*)(?=\s|$)/.test(restNoQuotes)) {
      return "Blocked by guardrail: bypassing Git hooks ('--no-verify' / '-n') is not allowed.";
    }
    if (/(?:^|\s)--amend(?=\s|$)/.test(restNoQuotes)) {
      return "Blocked by guardrail: rewriting commit history ('git commit --amend') requires explicit user approval.";
    }
  }

  if (subcmd === "branch" && /(?:^|\s)-D(?=\s|$)/.test(restNoQuotes)) {
    return "Blocked by guardrail: force-deleting a branch ('git branch -D') requires explicit user approval.";
  }

  if (subcmd === "rebase") {
    return "Blocked by guardrail: history rewrite ('git rebase') requires explicit user approval.";
  }

  if (subcmd === "stash" && /(?:^|\s)(?:drop|clear)(?=\s|$)/.test(restNoQuotes)) {
    return "Blocked by guardrail: 'git stash drop/clear' is destructive and requires explicit user approval.";
  }

  if (subcmd === "add") {
    if (/(?:^|\s)(?:-A|--all|\.[/\\]?)(?=\s|$)/.test(restNoQuotes)) {
      return "Blocked by guardrail: avoid blind 'git add .' / 'git add -A'. Stage specific task-related files intentionally.";
    }
    const tokens = rawRest.match(/"[^"]*"|'[^']*'|\S+/g) || [];
    for (const token of tokens) {
      if (token.startsWith("-")) continue;
      if (isSensitiveEnvToken(token)) {
        return `Blocked by guardrail: never stage or commit secret env files ('${token}'). Only template files like .env.example are allowed.`;
      }
    }
  }

  return null;
}

function main() {
  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf8");
  } catch {
    allow();
  }

  if (!raw || !raw.trim()) {
    allow();
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    allow();
  }

  const args = payload && payload.toolCall && payload.toolCall.args ? payload.toolCall.args : {};
  const cmd = args.CommandLine || args.commandLine || args.command || "";
  if (typeof cmd !== "string" || !cmd.trim()) {
    allow();
  }

  const segments = splitShellSegments(cmd);
  for (const segment of segments) {
    const reason = checkGitSegment(segment);
    if (reason) {
      deny(reason);
    }
  }

  allow();
}

main();
