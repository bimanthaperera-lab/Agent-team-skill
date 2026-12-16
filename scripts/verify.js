#!/usr/bin/env node
"use strict";

/**
 * Automated harness verification script:
 * 1. Auto-discovers and runs all tests/*.test.js suites via node --test
 * 2. Verifies byte-for-byte sync parity across core/, .agents/, and .claude/
 * 3. Checks LF-only line endings and trailing newlines on managed files
 * 4. Validates JSON hook configs and required scripts/files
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

function sortDeterministic(files) {
  return [...files].sort((a, b) => {
    const ra = rel(a);
    const rb = rel(b);
    return ra < rb ? -1 : ra > rb ? 1 : 0;
  });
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
    recordError(`Sync drift detected: ${rel(dest)} differs from ${rel(src)} (run node scripts/sync.js, ./sync.sh, or .\\sync.ps1)`);
  }
}

// 1. Auto-discover and run all tests/*.test.js suites
const testFiles = sortDeterministic(
  listFiles(path.join(ROOT, "tests"), (f) => f.endsWith(".test.js"))
);
console.log(`[1/5] Running regression tests (${testFiles.length} suite(s))...`);
if (testFiles.length === 0) {
  recordError("No test files found matching tests/*.test.js");
} else {
  const testRun = spawnSync(process.execPath, ["--test", ...testFiles], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (testRun.status !== 0) {
    recordError(`Regression tests failed with exit code ${testRun.status}`);
  }
}

// 2. Sync parity checks
console.log("[2/5] Checking core/ <-> .agents/ <-> .claude/ sync parity...");
const coreSkillDir = path.join(ROOT, "core", "skills", "agent-team");
const agySkillDir = path.join(ROOT, ".agents", "skills", "agent-team");
const claudeSkillDir = path.join(ROOT, ".claude", "skills", "agent-team");

assertIdentical(path.join(coreSkillDir, "SKILL.md"), path.join(agySkillDir, "SKILL.md"));
assertIdentical(path.join(coreSkillDir, "SKILL.md"), path.join(claudeSkillDir, "SKILL.md"));

for (const file of listFiles(path.join(coreSkillDir, "references"))) {
  const name = path.basename(file);
  assertIdentical(file, path.join(agySkillDir, "references", name));
  assertIdentical(file, path.join(claudeSkillDir, "references", name));
}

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
const managedExts = new Set([".md", ".js", ".sh", ".json", ".yml", ".yaml", ".ps1"]);
const dirsToCheck = ["core", ".agents", ".claude", "scripts", "tests", ".github"];
const rootFilesToCheck = ["AGENTS.md", "CLAUDE.md", "README.md", "sync.sh", "sync.ps1", ".gitattributes"];
const filesToCheck = sortDeterministic([
  ...dirsToCheck.flatMap((d) => listFiles(path.join(ROOT, d), (f) => managedExts.has(path.extname(f).toLowerCase()))),
  ...rootFilesToCheck.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
]);

for (const file of filesToCheck) {
  const text = fs.readFileSync(file, "utf8");
  if (text.includes("\r\n")) {
    recordError(`CRLF line endings found in ${rel(file)} (expected LF)`);
  } else if (text.includes("\r")) {
    recordError(`CR line endings found in ${rel(file)} (expected LF)`);
  }
  if (text.length > 0 && !text.endsWith("\n")) {
    recordError(`Missing trailing newline in ${rel(file)}`);
  }
}

// 4. JSON configs & required scripts/files
console.log("[4/5] Validating hook JSON configs and required files...");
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

const requiredFiles = [
  ".agents/hooks/pre-tool-use.js",
  ".agents/hooks/blast-radius.js",
  ".agents/hooks/file-guard.js",
  ".agents/hooks/git-guard.js",
  ".agents/hooks/git-branch.js",
  ".agents/hooks/shell-parser.js",
  ".claude/hooks/pre-tool-use.sh",
  ".claude/hooks/file-guard.sh",
  ".claude/hooks/stop.sh",
  ".claude/hooks/blast-radius.js",
  ".claude/hooks/file-guard.js",
  ".claude/hooks/git-guard.js",
  ".claude/hooks/git-branch.js",
  ".claude/hooks/shell-parser.js",
  "scripts/sync.js",
  "scripts/lib/json-merge.js",
  "scripts/doctor.js",
  "tests/scenarios.md",
  ".github/workflows/verify.yml",
  ".gitattributes",
];

for (const fileRel of requiredFiles) {
  if (!fs.existsSync(path.join(ROOT, fileRel))) {
    recordError(`Missing required file: ${fileRel}`);
  }
}

// 5. Source file line-limit guardrail (<= 400 lines)
console.log("[5/5] Checking JS source file line-limit guardrail (<= 400 lines)...");
const jsDirs = [path.join(ROOT, "core", "hooks"), path.join(ROOT, "scripts"), path.join(ROOT, "tests")];
for (const file of sortDeterministic(jsDirs.flatMap((d) => listFiles(d, (f) => f.endsWith(".js"))))) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.length === 0 ? 0 : (text.endsWith("\n") ? text.split("\n").length - 1 : text.split("\n").length);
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
