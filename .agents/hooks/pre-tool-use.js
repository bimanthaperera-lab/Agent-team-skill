#!/usr/bin/env node
"use strict";

/**
 * Antigravity PreToolUse hook for `run_command`.
 * Delegates to canonical `git-guard.js` (synced from `core/hooks/git-guard.js`).
 * Strictly follows Antigravity protojson stdout contract (always exit 0).
 */

const fs = require("fs");
const { evaluateCommand } = require("./git-guard.js");

function emit(payload) {
  process.stdout.write(JSON.stringify(payload) + "\n");
  process.exit(0);
}

function extractCwd(payload) {
  if (payload && typeof payload.cwd === "string" && payload.cwd.trim()) {
    return payload.cwd;
  }
  if (
    payload &&
    Array.isArray(payload.workspacePaths) &&
    typeof payload.workspacePaths[0] === "string" &&
    payload.workspacePaths[0].trim()
  ) {
    return payload.workspacePaths[0];
  }
  return process.cwd();
}

function main() {
  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf8");
  } catch {
    emit({ decision: "allow" });
  }

  if (!raw || !raw.trim()) {
    emit({ decision: "allow" });
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    emit({ decision: "allow" });
  }

  const args = payload && payload.toolCall && payload.toolCall.args ? payload.toolCall.args : {};
  const cmd = args.CommandLine || args.commandLine || args.command || "";
  const cwd = extractCwd(payload);
  const result = evaluateCommand(cmd, { cwd });

  if (result.decision === "allow") {
    emit({ decision: "allow" });
  }
  emit({ decision: result.decision, reason: result.reason });
}

main();
