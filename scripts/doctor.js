#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { MANAGED_CLAUDE_HOOK_SCRIPTS } = require("./lib/json-merge.js");
const { generateGlobalCoreRule } = require("./sync.js");

const LF_TEXT_EXTS = new Set([".md", ".js", ".sh", ".json", ".yml", ".yaml", ".ps1"]);
const SYNC_HINT = "node scripts/sync.js --global";

const COMPANION_SKILLS = [
  { name: "security-and-hardening", source: "addyosmani/agent-skills" },
  { name: "api-and-interface-design", source: "addyosmani/agent-skills" },
  { name: "accessibility-engineering", source: "addyosmani/agent-skills" },
  { name: "performance-optimization", source: "addyosmani/agent-skills" },
  { name: "code-simplification", source: "addyosmani/agent-skills" },
  { name: "brainstorming", source: "obra/superpowers" },
  { name: "writing-plans", source: "obra/superpowers" },
  { name: "test-driven-development", source: "obra/superpowers" },
  { name: "systematic-debugging", source: "obra/superpowers" },
  { name: "requesting-code-review", source: "obra/superpowers" },
  { name: "verification-before-completion", source: "obra/superpowers" },
];

const LEGACY_ALWAYS_ON_RULES = [
  "automatic-skill-routing.md",
  "engineering-discipline.md",
  "minimal-code-changes.md",
  "security-and-secrets.md",
  "strict-code-audit.md",
];

const USAGE_TEXT = [
  "Usage:",
  "  node scripts/doctor.js                 Run environment diagnostics (human-readable)",
  "  node scripts/doctor.js --json          Output diagnostics as JSON",
  "  node scripts/doctor.js --home <dir>    Override home directory (for testing)",
].join("\n");

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function makeCheck(id, category, status, message, fixHint) {
  return fixHint ? { id, category, status, message, fixHint } : { id, category, status, message };
}

function readExpectedBuffer(srcPath) {
  if (!LF_TEXT_EXTS.has(path.extname(srcPath).toLowerCase())) return fs.readFileSync(srcPath);
  const normalized = fs.readFileSync(srcPath, "utf8").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const out = normalized.length > 0 && !normalized.endsWith("\n") ? `${normalized}\n` : normalized;
  return Buffer.from(out, "utf8");
}

function collectDirPairs(srcDir, destDir, { prefix = "", recursive = true, filter = null } = {}) {
  const pairs = [];
  if (!fs.existsSync(srcDir)) return pairs;
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    const label = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory() && recursive) {
      pairs.push(...collectDirPairs(srcPath, destPath, { prefix: label, recursive, filter }));
    } else if (entry.isFile() && (!filter || filter(entry.name))) {
      pairs.push({ label, expected: readExpectedBuffer(srcPath), destPath });
    }
  }
  return pairs;
}

function formatIssueList(items, limit = 4) {
  return items.length > limit
    ? `${items.slice(0, limit).join(", ")} (+${items.length - limit} more)`
    : items.join(", ");
}

function buildParityCheck(id, category, okMessage, pairs) {
  if (pairs.length === 0) {
    return makeCheck(id, category, "fail", "No source files found in repository", SYNC_HINT);
  }
  const missing = [];
  const drifted = [];
  for (const { label, expected, destPath } of pairs) {
    if (!fs.existsSync(destPath) || !fs.statSync(destPath).isFile()) {
      missing.push(label);
    } else if (!fs.readFileSync(destPath).equals(expected)) {
      drifted.push(label);
    }
  }
  if (missing.length === 0 && drifted.length === 0) {
    return makeCheck(id, category, "pass", okMessage);
  }
  const parts = [];
  if (missing.length > 0) parts.push(`missing (${missing.length}): ${formatIssueList(missing)}`);
  if (drifted.length > 0) parts.push(`drifted (${drifted.length}): ${formatIssueList(drifted)}`);
  return makeCheck(id, category, "fail", parts.join("; "), SYNC_HINT);
}

function readJsonObject(filePath) {
  if (!fs.existsSync(filePath)) return { ok: false, error: `Missing ${filePath}` };
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return isPlainObject(parsed)
      ? { ok: true, data: parsed }
      : { ok: false, error: "JSON root must be an object" };
  } catch (err) {
    return { ok: false, error: `Malformed JSON (${err.message})` };
  }
}

function collectHookCommands(entries) {
  if (!Array.isArray(entries)) return [];
  const commands = [];
  for (const entry of entries) {
    if (!isPlainObject(entry) || !Array.isArray(entry.hooks)) continue;
    for (const hook of entry.hooks) {
      if (isPlainObject(hook) && typeof hook.command === "string") commands.push(hook.command);
    }
  }
  return commands;
}

function hasScriptCommand(commands, scriptName) {
  const escaped = scriptName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?:^|[/\\\\"'\\s])${escaped}(?:$|["'\\s])`);
  return commands.some((cmd) => pattern.test(cmd));
}

function hasAlwaysOnFrontmatter(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  return Boolean(match && /^\s*trigger\s*:\s*["']?always_on["']?\s*$/m.test(match[1]));
}

function checkNodeVersion(nodeVersion) {
  const raw = String(nodeVersion || process.versions.node || "").trim();
  const match = /^v?(\d+)/.exec(raw);
  const major = match ? Number(match[1]) : NaN;
  if (Number.isInteger(major) && major >= 18) {
    return makeCheck("node-version", "runtime", "pass", `Node.js ${raw} (>= 18 required)`);
  }
  return makeCheck(
    "node-version",
    "runtime",
    "fail",
    `Unsupported Node.js version "${raw}" (>= 18 required)`,
    "Install Node.js 18 or newer (https://nodejs.org)"
  );
}

function collectSkillBundlePairs(repoRoot, destSkillDir) {
  return [
    ...collectDirPairs(path.join(repoRoot, "core", "skills", "agent-team"), destSkillDir),
    ...collectDirPairs(path.join(repoRoot, "core", "agents"), path.join(destSkillDir, "agents"), { prefix: "agents" }),
    ...collectDirPairs(path.join(repoRoot, "core", "playbooks"), path.join(destSkillDir, "playbooks"), { prefix: "playbooks" }),
  ];
}

function checkAgyHooksParity(repoRoot, agyRoot) {
  const destDir = path.join(agyRoot, "hooks");
  const pairs = [];
  const preToolSrc = path.join(repoRoot, ".agents", "hooks", "pre-tool-use.js");
  if (fs.existsSync(preToolSrc)) {
    pairs.push({ label: "pre-tool-use.js", expected: readExpectedBuffer(preToolSrc), destPath: path.join(destDir, "pre-tool-use.js") });
  }
  pairs.push(...collectDirPairs(path.join(repoRoot, "core", "hooks"), destDir, { recursive: false, filter: (n) => n.endsWith(".js") }));
  return buildParityCheck("agy-hooks-parity", "antigravity", `All ${pairs.length} Antigravity global hooks match`, pairs);
}

function checkAgyHooksConfig(agyRoot) {
  const loaded = readJsonObject(path.join(agyRoot, "hooks.json"));
  if (!loaded.ok) return makeCheck("agy-hooks-config", "antigravity", "fail", loaded.error, SYNC_HINT);
  const guard = loaded.data["agent-team-git-and-secrets-guard"];
  if (!isPlainObject(guard) || !Array.isArray(guard.PreToolUse)) {
    return makeCheck("agy-hooks-config", "antigravity", "fail", 'hooks.json missing "agent-team-git-and-secrets-guard" PreToolUse registration', SYNC_HINT);
  }
  const commands = collectHookCommands(guard.PreToolUse);
  const missing = ["pre-tool-use.js", "file-guard.js"].filter((s) => !hasScriptCommand(commands, s));
  if (missing.length > 0) {
    return makeCheck("agy-hooks-config", "antigravity", "fail", `hooks.json missing guard hook script(s): ${missing.join(", ")}`, SYNC_HINT);
  }
  return makeCheck("agy-hooks-config", "antigravity", "pass", "hooks.json registers pre-tool-use.js and file-guard.js");
}

function checkAgyRulesParity(repoRoot, agyRoot) {
  const rulesDir = path.join(agyRoot, "rules");
  const pairs = [];
  const agentsMd = path.join(repoRoot, "AGENTS.md");
  if (fs.existsSync(agentsMd)) {
    pairs.push({
      label: "agent-team-core.md",
      expected: Buffer.from(generateGlobalCoreRule(fs.readFileSync(agentsMd, "utf8")), "utf8"),
      destPath: path.join(rulesDir, "agent-team-core.md"),
    });
  }
  const gitSafetySrc = path.join(repoRoot, ".agents", "rules", "git-safety.md");
  if (fs.existsSync(gitSafetySrc)) {
    pairs.push({ label: "git-safety.md", expected: readExpectedBuffer(gitSafetySrc), destPath: path.join(rulesDir, "git-safety.md") });
  }
  return buildParityCheck("agy-rules-parity", "antigravity", "Antigravity global rules match AGENTS.md and git-safety.md", pairs);
}

function checkClaudeHooksParity(repoRoot, claudeRoot) {
  const destDir = path.join(claudeRoot, "hooks");
  const byName = new Map();
  for (const pair of collectDirPairs(path.join(repoRoot, ".claude", "hooks"), destDir, { recursive: false })) {
    byName.set(pair.label, pair);
  }
  for (const pair of collectDirPairs(path.join(repoRoot, "core", "hooks"), destDir, { recursive: false, filter: (n) => n.endsWith(".js") })) {
    byName.set(pair.label, pair);
  }
  const pairs = Array.from(byName.values());
  return buildParityCheck("claude-hooks-parity", "claude-code", `All ${pairs.length} Claude Code global hooks match`, pairs);
}

function checkClaudeSettingsConfig(claudeRoot) {
  const loaded = readJsonObject(path.join(claudeRoot, "settings.json"));
  if (!loaded.ok) return makeCheck("claude-settings-config", "claude-code", "fail", loaded.error, SYNC_HINT);
  const hooks = loaded.data.hooks;
  if (!isPlainObject(hooks)) {
    return makeCheck("claude-settings-config", "claude-code", "fail", "settings.json missing hooks object", SYNC_HINT);
  }
  const preCommands = collectHookCommands(hooks.PreToolUse);
  const stopCommands = collectHookCommands(hooks.Stop);
  const missing = MANAGED_CLAUDE_HOOK_SCRIPTS.filter((script) => !hasScriptCommand(script === "stop.sh" ? stopCommands : preCommands, script));
  if (missing.length > 0) {
    return makeCheck("claude-settings-config", "claude-code", "fail", `settings.json missing managed hook(s): ${missing.join(", ")}`, SYNC_HINT);
  }
  return makeCheck("claude-settings-config", "claude-code", "pass", `settings.json registers ${MANAGED_CLAUDE_HOOK_SCRIPTS.join(", ")}`);
}

function checkLegacyAlwaysOnRules(agyRoot) {
  const rulesDir = path.join(agyRoot, "rules");
  const found = LEGACY_ALWAYS_ON_RULES.filter((name) => fs.existsSync(path.join(rulesDir, name)));
  const gitSafetyPath = path.join(rulesDir, "git-safety.md");
  if (fs.existsSync(gitSafetyPath) && fs.statSync(gitSafetyPath).isFile() && hasAlwaysOnFrontmatter(gitSafetyPath)) {
    found.push("git-safety.md");
  }
  if (found.length === 0) {
    return makeCheck("legacy-always-on-rules", "legacy-rules", "pass", "No legacy always-on rule files detected");
  }
  return makeCheck(
    "legacy-always-on-rules",
    "legacy-rules",
    "warn",
    `Legacy always-on rule file(s) found: ${found.join(", ")}`,
    `Remove legacy rule file(s) from ${rulesDir} (and re-run ${SYNC_HINT} if git-safety.md was replaced)`
  );
}

function checkCompanionSkills(agyRoot, claudeRoot) {
  const missing = COMPANION_SKILLS.filter(({ name }) => (
    !fs.existsSync(path.join(agyRoot, "skills", name, "SKILL.md"))
    && !fs.existsSync(path.join(claudeRoot, "skills", name, "SKILL.md"))
  ));
  if (missing.length === 0) {
    return makeCheck("companion-skills", "companion-skills", "pass", `All ${COMPANION_SKILLS.length} companion skills installed`);
  }
  const sources = [...new Set(missing.map((s) => s.source))];
  return makeCheck(
    "companion-skills",
    "companion-skills",
    "warn",
    `Missing ${missing.length}/${COMPANION_SKILLS.length} companion skill(s): ${missing.map((s) => s.name).join(", ")}`,
    sources.map((src) => `npx skills add ${src} --skill <name>`).join(" | ")
  );
}

function runDoctor({
  repoRoot = path.resolve(__dirname, ".."),
  homeDir = os.homedir(),
  nodeVersion = process.versions.node,
} = {}) {
  const resolvedRoot = path.resolve(repoRoot);
  const resolvedHome = path.resolve(homeDir);
  const agyRoot = path.join(resolvedHome, ".gemini", "config");
  const claudeRoot = path.join(resolvedHome, ".claude");

  const checks = [
    checkNodeVersion(nodeVersion),
    buildParityCheck("agy-skill-parity", "antigravity", "Antigravity agent-team skill bundle matches core/", collectSkillBundlePairs(resolvedRoot, path.join(agyRoot, "skills", "agent-team"))),
    checkAgyHooksParity(resolvedRoot, agyRoot),
    checkAgyHooksConfig(agyRoot),
    checkAgyRulesParity(resolvedRoot, agyRoot),
    buildParityCheck("claude-skill-parity", "claude-code", "Claude Code agent-team skill bundle matches core/", collectSkillBundlePairs(resolvedRoot, path.join(claudeRoot, "skills", "agent-team"))),
    buildParityCheck("claude-agents-parity", "claude-code", "All managed Claude Code agents match core/agents/", collectDirPairs(path.join(resolvedRoot, "core", "agents"), path.join(claudeRoot, "agents"), { recursive: false })),
    checkClaudeHooksParity(resolvedRoot, claudeRoot),
    checkClaudeSettingsConfig(claudeRoot),
    checkLegacyAlwaysOnRules(agyRoot),
    checkCompanionSkills(agyRoot, claudeRoot),
  ];

  const summary = { pass: 0, warn: 0, fail: 0 };
  for (const check of checks) summary[check.status] += 1;
  return { checks, summary };
}

function parseArgs(argv = []) {
  let json = false;
  let homeDir = null;
  let help = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") help = true;
    else if (arg === "--json") json = true;
    else if (arg === "--home") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) throw new Error("--home requires a directory path");
      homeDir = next;
      i += 1;
    } else if (arg.startsWith("--home=")) {
      const val = arg.slice("--home=".length);
      if (!val.trim()) throw new Error("--home requires a directory path");
      homeDir = val;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return { json, homeDir, help };
}

function formatHumanReport(report) {
  const lines = [];
  let lastCategory = null;
  for (const check of report.checks) {
    if (check.category !== lastCategory) {
      if (lastCategory !== null) lines.push("");
      lines.push(`[${check.category}]`);
      lastCategory = check.category;
    }
    lines.push(`  [${check.status.toUpperCase()}] ${check.id}: ${check.message}`);
    if (check.status !== "pass" && check.fixHint) lines.push(`         Fix: ${check.fixHint}`);
  }
  lines.push("", `Summary: ${report.summary.pass} passed, ${report.summary.warn} warnings, ${report.summary.fail} failed`);
  return lines.join("\n");
}

function main() {
  try {
    const parsed = parseArgs(process.argv.slice(2));
    if (parsed.help) { console.log(USAGE_TEXT); process.exit(0); }
    const report = runDoctor(parsed.homeDir ? { homeDir: parsed.homeDir } : {});
    console.log(parsed.json ? JSON.stringify(report, null, 2) : formatHumanReport(report));
    process.exit(report.summary.fail > 0 ? 1 : 0);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

if (require.main === module) main();

module.exports = { runDoctor, COMPANION_SKILLS, LEGACY_ALWAYS_ON_RULES };
