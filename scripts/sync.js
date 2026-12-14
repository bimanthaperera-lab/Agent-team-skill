#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  mergeAntigravityHooksConfig,
  mergeClaudeSettings,
  mergeJsonFile,
} = require("./lib/json-merge.js");

const LF_TEXT_EXTS = new Set([".md", ".js", ".sh", ".json", ".yml", ".yaml", ".ps1"]);
const EXEC_EXTS = new Set([".sh", ".js"]);

const GLOBAL_CORE_RULE_FRONTMATTER = [
  "---",
  "trigger: always_on",
  'description: "Shared core rules: auto-route non-trivial tasks to the agent-team skill and enforce the non-negotiable engineering, secrets, and Git safety floor."',
  "---",
].join("\n");

const USAGE_TEXT = [
  "Usage:",
  "  node scripts/sync.js                   Sync core/ into this repo's .claude/ & .agents/",
  "  node scripts/sync.js --project <path>  Install adapters, skills, agents, rules & hooks into a target project",
  "  node scripts/sync.js --global          Install skills, agents, hooks & configs globally (~/.gemini/config & ~/.claude)",
].join("\n");

function parseArgs(argv = []) {
  const args = Array.isArray(argv) ? argv : [];
  let mode = "repo";
  let targetDir = null;
  let help = false;
  let seenGlobal = false;
  let seenProject = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "--global") {
      seenGlobal = true;
      mode = "global";
    } else if (arg === "--project") {
      const next = args[i + 1];
      if (!next || next.startsWith("-")) throw new Error("--project requires a directory path");
      seenProject = true;
      mode = "project";
      targetDir = next;
      i += 1;
    } else if (arg.startsWith("--project=")) {
      const val = arg.slice("--project=".length);
      if (!val.trim()) throw new Error("--project requires a directory path");
      seenProject = true;
      mode = "project";
      targetDir = val;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (seenGlobal && seenProject) throw new Error("Cannot combine --global and --project");
  return { mode, targetDir, help };
}

function generateGlobalCoreRule(agentsMdContent) {
  const normalized = String(agentsMdContent || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const body = normalized.length > 0 && !normalized.endsWith("\n") ? `${normalized}\n` : normalized;
  return `${GLOBAL_CORE_RULE_FRONTMATTER}\n\n${body}`;
}

function setPosixExecutable(filePath) {
  if (process.platform === "win32") return;
  try { fs.chmodSync(filePath, 0o755); } catch { /* ignore unsupported fs */ }
}

function copyFileLf(src, dest, { executable = false } = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (LF_TEXT_EXTS.has(path.extname(dest).toLowerCase())) {
    const normalized = fs.readFileSync(src, "utf8").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const out = normalized.length > 0 && !normalized.endsWith("\n") ? `${normalized}\n` : normalized;
    fs.writeFileSync(dest, out, "utf8");
  } else {
    fs.copyFileSync(src, dest);
  }
  if (executable) setPosixExecutable(dest);
}

function copyDirRecursive(srcDir, destDir, { executableExts = null } = {}) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, { executableExts });
    } else if (entry.isFile()) {
      const executable = executableExts ? executableExts.has(path.extname(entry.name).toLowerCase()) : false;
      copyFileLf(srcPath, destPath, { executable });
    }
  }
}

function buildRepoPaths(repoRoot) {
  return {
    coreAgents: path.join(repoRoot, "core", "agents"),
    coreHooks: path.join(repoRoot, "core", "hooks"),
    corePlaybooks: path.join(repoRoot, "core", "playbooks"),
    coreSkills: path.join(repoRoot, "core", "skills"),
    agyRules: path.join(repoRoot, ".agents", "rules"),
    agyHooks: path.join(repoRoot, ".agents", "hooks"),
    agyHooksConfig: path.join(repoRoot, ".agents", "hooks.json"),
    claudeHooks: path.join(repoRoot, ".claude", "hooks"),
    claudeSettings: path.join(repoRoot, ".claude", "settings.json"),
    agentsMd: path.join(repoRoot, "AGENTS.md"),
    claudeMd: path.join(repoRoot, "CLAUDE.md"),
  };
}

function syncSkillBundle(paths, skillsDest, record) {
  if (!fs.existsSync(paths.coreSkills)) return;
  fs.mkdirSync(skillsDest, { recursive: true });
  for (const entry of fs.readdirSync(paths.coreSkills, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const destSkill = path.join(skillsDest, entry.name);
    fs.rmSync(destSkill, { recursive: true, force: true });
    copyDirRecursive(path.join(paths.coreSkills, entry.name), destSkill);
    if (entry.name === "agent-team") {
      for (const [src, sub] of [[paths.coreAgents, "agents"], [paths.corePlaybooks, "playbooks"]]) {
        if (!fs.existsSync(src)) continue;
        const destSub = path.join(destSkill, sub);
        fs.rmSync(destSub, { recursive: true, force: true });
        copyDirRecursive(src, destSub);
      }
    }
    record(destSkill, `Synced skill -> ${destSkill}`);
  }
}

function syncClaudeAgents(paths, agentsDest, record) {
  if (!fs.existsSync(paths.coreAgents)) return;
  fs.mkdirSync(agentsDest, { recursive: true });
  for (const entry of fs.readdirSync(paths.coreAgents, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const destFile = path.join(agentsDest, entry.name);
    copyFileLf(path.join(paths.coreAgents, entry.name), destFile);
    record(destFile, `Synced agent -> ${destFile}`);
  }
}

function syncCoreHooks(paths, hooksDest, record, { executable = true } = {}) {
  if (!fs.existsSync(paths.coreHooks)) return;
  fs.mkdirSync(hooksDest, { recursive: true });
  for (const entry of fs.readdirSync(paths.coreHooks, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
    const destFile = path.join(hooksDest, entry.name);
    copyFileLf(path.join(paths.coreHooks, entry.name), destFile, { executable });
    record(destFile, `Synced core hook -> ${destFile}`);
  }
}

function copyHooksDir(srcDir, destDir, record) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, { executableExts: EXEC_EXTS });
      record(destPath, `Synced hooks -> ${destPath}`);
    } else if (entry.isFile()) {
      copyFileLf(srcPath, destPath, { executable: EXEC_EXTS.has(path.extname(entry.name).toLowerCase()) });
      record(destPath, `Synced hook -> ${destPath}`);
    }
  }
}

function copyIfMissing(srcPath, destPath, hint, record, log) {
  if (!fs.existsSync(srcPath)) return;
  if (!fs.existsSync(destPath)) {
    copyFileLf(srcPath, destPath);
    record(destPath, `Copied -> ${destPath}`);
  } else {
    log(`Skipped ${destPath} (already exists; ${hint})`);
  }
}

function mergeConfigFile(srcPath, destPath, mergeFn, record, warnLogger) {
  if (!fs.existsSync(srcPath)) return;
  const srcObj = JSON.parse(fs.readFileSync(srcPath, "utf8"));
  const res = mergeJsonFile(destPath, (destObj) => mergeFn(srcObj, destObj), { logger: warnLogger });
  if (res.status === "created" || res.status === "merged") {
    record(destPath, `${res.status === "created" ? "Created" : "Merged"} config -> ${destPath}`);
  }
}

function syncGlobal(paths, homeDir, record, warnLogger) {
  const agyRoot = path.join(path.resolve(homeDir), ".gemini", "config");
  const claudeRoot = path.join(path.resolve(homeDir), ".claude");

  syncSkillBundle(paths, path.join(agyRoot, "skills"), record);
  syncCoreHooks(paths, path.join(agyRoot, "hooks"), record);
  const agyPreTool = path.join(paths.agyHooks, "pre-tool-use.js");
  if (fs.existsSync(agyPreTool)) {
    const destPreTool = path.join(agyRoot, "hooks", "pre-tool-use.js");
    copyFileLf(agyPreTool, destPreTool, { executable: true });
    record(destPreTool, `Synced hook -> ${destPreTool}`);
  }
  mergeConfigFile(paths.agyHooksConfig, path.join(agyRoot, "hooks.json"), mergeAntigravityHooksConfig, record, warnLogger);

  const rulesDest = path.join(agyRoot, "rules");
  fs.mkdirSync(rulesDest, { recursive: true });
  if (fs.existsSync(paths.agentsMd)) {
    const coreRuleDest = path.join(rulesDest, "agent-team-core.md");
    fs.writeFileSync(coreRuleDest, generateGlobalCoreRule(fs.readFileSync(paths.agentsMd, "utf8")), "utf8");
    record(coreRuleDest, `Generated global rule -> ${coreRuleDest}`);
  }
  const gitSafetySrc = path.join(paths.agyRules, "git-safety.md");
  if (fs.existsSync(gitSafetySrc)) {
    const gitSafetyDest = path.join(rulesDest, "git-safety.md");
    copyFileLf(gitSafetySrc, gitSafetyDest);
    record(gitSafetyDest, `Synced global rule -> ${gitSafetyDest}`);
  }

  syncSkillBundle(paths, path.join(claudeRoot, "skills"), record);
  syncClaudeAgents(paths, path.join(claudeRoot, "agents"), record);
  copyHooksDir(paths.claudeHooks, path.join(claudeRoot, "hooks"), record);
  syncCoreHooks(paths, path.join(claudeRoot, "hooks"), record);
  mergeConfigFile(
    paths.claudeSettings,
    path.join(claudeRoot, "settings.json"),
    (src, dest) => mergeClaudeSettings(src, dest, { globalMode: true }),
    record,
    warnLogger
  );
}

function syncProject(paths, dest, record, warnLogger, log) {
  syncSkillBundle(paths, path.join(dest, ".agents", "skills"), record);
  syncSkillBundle(paths, path.join(dest, ".claude", "skills"), record);
  syncClaudeAgents(paths, path.join(dest, ".claude", "agents"), record);
  if (fs.existsSync(paths.agyRules)) {
    const rulesDest = path.join(dest, ".agents", "rules");
    copyDirRecursive(paths.agyRules, rulesDest);
    record(rulesDest, `Synced rules -> ${rulesDest}`);
  }
  copyHooksDir(paths.agyHooks, path.join(dest, ".agents", "hooks"), record);
  syncCoreHooks(paths, path.join(dest, ".agents", "hooks"), record);
  copyHooksDir(paths.claudeHooks, path.join(dest, ".claude", "hooks"), record);
  syncCoreHooks(paths, path.join(dest, ".claude", "hooks"), record);

  mergeConfigFile(paths.agyHooksConfig, path.join(dest, ".agents", "hooks.json"), mergeAntigravityHooksConfig, record, warnLogger);
  mergeConfigFile(
    paths.claudeSettings,
    path.join(dest, ".claude", "settings.json"),
    (src, destObj) => mergeClaudeSettings(src, destObj, { globalMode: false }),
    record,
    warnLogger
  );
  copyIfMissing(paths.agentsMd, path.join(dest, "AGENTS.md"), "merge agent-team routing rules manually if needed", record, log);
  copyIfMissing(paths.claudeMd, path.join(dest, "CLAUDE.md"), "merge Claude adapter notes manually if needed", record, log);
}

function runSync({
  mode = "repo",
  targetDir = null,
  repoRoot = path.resolve(__dirname, ".."),
  homeDir = os.homedir(),
  logger = console,
} = {}) {
  const resolvedRoot = path.resolve(repoRoot);
  const paths = buildRepoPaths(resolvedRoot);
  const synced = [];
  const warnings = [];
  const log = (msg) => { if (logger && typeof logger.log === "function") logger.log(msg); };
  const warnLogger = {
    warn: (msg) => {
      warnings.push(msg);
      if (logger && typeof logger.warn === "function") logger.warn(msg);
    },
  };
  const record = (destPath, msg) => { synced.push(destPath); log(msg); };

  if (mode === "global") {
    syncGlobal(paths, homeDir, record, warnLogger);
  } else if (mode === "project") {
    if (!targetDir) throw new Error("targetDir is required for project mode");
    syncProject(paths, path.resolve(targetDir), record, warnLogger, log);
  } else if (mode === "repo") {
    const dest = targetDir ? path.resolve(targetDir) : resolvedRoot;
    syncSkillBundle(paths, path.join(dest, ".agents", "skills"), record);
    syncSkillBundle(paths, path.join(dest, ".claude", "skills"), record);
    syncClaudeAgents(paths, path.join(dest, ".claude", "agents"), record);
    syncCoreHooks(paths, path.join(dest, ".agents", "hooks"), record, { executable: false });
    syncCoreHooks(paths, path.join(dest, ".claude", "hooks"), record, { executable: false });
  } else {
    throw new Error(`Unknown sync mode: ${mode}`);
  }

  log("Done. Antigravity (.agents) and Claude Code (.claude) are in sync with core/.");
  return { mode, synced, warnings };
}

function main() {
  try {
    const parsed = parseArgs(process.argv.slice(2));
    if (parsed.help) {
      console.log(USAGE_TEXT);
      process.exit(0);
    }
    runSync({ mode: parsed.mode, targetDir: parsed.targetDir });
    process.exit(0);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

if (require.main === module) main();

module.exports = { runSync, parseArgs, generateGlobalCoreRule };
