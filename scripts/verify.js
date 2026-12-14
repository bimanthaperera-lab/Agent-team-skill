#!/usr/bin/env node
"use strict";

/**
 * Automated harness verification script:
 * 1. Runs hook regression tests (node --test tests/git-guard.test.js)
 * 2. Verifies byte-for-byte sync parity across core/, .agents/, and .claude/
 * 3. Checks LF-only line endings and trailing newlines on managed files
 * 4. Validates JSON hook configs and referenced hook scripts
 * 5. Enforces the 400-line source file guardrail on JS modules
 */

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const errors = [];

function rel(p) {
  return path.relative(ROOT, p).replace(/\\/g, "/");
}

function recordError(msg) {
  errors.push(msg);
  console.error(`FAIL: ${msg}`);
}

function listFiles(dir, filterFn = () => true) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(full, filterFn));
    } else if (filterFn(full)) {
      results.push(full);
    }
  }
  return results;
}

function assertIdentical(src, dest) {
  if (!fs.existsSync(src)) {
    recordError(`Missing source file: ${rel(src)}`);
    return;
  }
  if (!fs.existsSync(dest)) {
    recordError(`Missing synced file: ${rel(dest)} (expected copy of ${rel(src)})`);
    return;
  }
  const a = fs.readFileSync(src);
  const b = fs.readFileSync(dest);
  if (!a.equals(b)) {
    recordError(`Sync drift detected: ${rel(dest)} differs from ${rel(src)} (run sync.sh / sync.ps1)`);
  }
}

// 1. Run hook unit & CLI tests
console.log("[1/5] Running hook regression tests...");
const testRun = spawnSync(process.execPath, ["--test", path.join(ROOT, "tests", "git-guard.test.js")], {
  cwd: ROOT,
  stdio: "inherit",
});
if (testRun.status !== 0) {
  recordError(`Hook tests failed with exit code ${testRun.status}`);
}

// 2. Sync parity checks
console.log("[2/5] Checking core/ <-> .agents/ <-> .claude/ sync parity...");
const coreSkillDir = path.join(ROOT, "core", "skills", "agent-team");
const agySkillDir = path.join(ROOT, ".agents", "skills", "agent-team");
const claudeSkillDir = path.join(ROOT, ".claude", "skills", "agent-team");

assertIdentical(path.join(coreSkillDir, "SKILL.md"), path.join(agySkillDir, "SKILL.md"));
assertIdentical(path.join(coreSkillDir, "SKILL.md"), path.join(claudeSkillDir, "SKILL.md"));
assertIdentical(path.join(coreSkillDir, "references", "guardrails.md"), path.join(agySkillDir, "references", "guardrails.md"));
assertIdentical(path.join(coreSkillDir, "references", "guardrails.md"), path.join(claudeSkillDir, "references", "guardrails.md"));

for (const file of listFiles(path.join(ROOT, "core", "agents"))) {
  const name = path.basename(file);
  assertIdentical(file, path.join(agySkillDir, "agents", name));
  assertIdentical(file, path.join(claudeSkillDir, "agents", name));
  assertIdentical(file, path.join(ROOT, ".claude", "agents", name));
}

for (const file of listFiles(path.join(ROOT, "core", "playbooks"))) {
  const name = path.basename(file);
  assertIdentical(file, path.join(agySkillDir, "playbooks", name));
  assertIdentical(file, path.join(claudeSkillDir, "playbooks", name));
}

for (const file of listFiles(path.join(ROOT, "core", "hooks"), (f) => f.endsWith(".js"))) {
  const name = path.basename(file);
  assertIdentical(file, path.join(ROOT, ".agents", "hooks", name));
  assertIdentical(file, path.join(ROOT, ".claude", "hooks", name));
}

// 3. LF line endings and trailing newline hygiene
console.log("[3/5] Checking LF line endings and trailing newlines...");
const managedExts = new Set([".md", ".js", ".sh", ".json"]);
const dirsToCheck = ["core", ".agents", ".claude", "scripts", "tests"];
const filesToCheck = [
  ...dirsToCheck.flatMap((d) => listFiles(path.join(ROOT, d), (f) => managedExts.has(path.extname(f)))),
  ...["AGENTS.md", "CLAUDE.md", "README.md", "sync.sh"].map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
];

for (const file of filesToCheck) {
  const text = fs.readFileSync(file, "utf8");
  if (text.includes("\r\n")) {
    recordError(`CRLF line endings found in ${rel(file)} (expected LF)`);
  }
  if (text.length > 0 && !text.endsWith("\n")) {
    recordError(`Missing trailing newline in ${rel(file)}`);
  }
}

// 4. JSON configs & referenced hook scripts
console.log("[4/5] Validating hook JSON configs and referenced scripts...");
for (const jsonRel of [".agents/hooks.json", ".claude/settings.json"]) {
  const full = path.join(ROOT, jsonRel);
  if (!fs.existsSync(full)) {
    recordError(`Missing config file: ${jsonRel}`);
    continue;
  }
  try {
    JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    recordError(`Invalid JSON in ${jsonRel}: ${err.message}`);
  }
}

for (const scriptRel of [
  ".agents/hooks/pre-tool-use.js",
  ".agents/hooks/git-guard.js",
  ".agents/hooks/shell-parser.js",
  ".claude/hooks/pre-tool-use.sh",
  ".claude/hooks/git-guard.js",
  ".claude/hooks/shell-parser.js",
  ".claude/hooks/stop.sh",
]) {
  if (!fs.existsSync(path.join(ROOT, scriptRel))) {
    recordError(`Missing referenced hook script: ${scriptRel}`);
  }
}

// 5. Source file line-limit guardrail (<= 400 lines)
console.log("[5/5] Checking JS source file line-limit guardrail (<= 400 lines)...");
const jsDirs = [path.join(ROOT, "core", "hooks"), path.join(ROOT, "scripts"), path.join(ROOT, "tests")];
for (const file of jsDirs.flatMap((d) => listFiles(d, (f) => f.endsWith(".js")))) {
  const lines = fs.readFileSync(file, "utf8").split("\n").length - 1;
  if (lines > 400) {
    recordError(`File exceeds 400-line guardrail (${lines} lines): ${rel(file)}`);
  }
}

if (errors.length > 0) {
  console.error(`\nVerification FAILED with ${errors.length} error(s).`);
  process.exit(1);
}

console.log("\nVerification PASSED — all tests, sync parity, line endings, configs, and guardrails are clean.");
process.exit(0);
