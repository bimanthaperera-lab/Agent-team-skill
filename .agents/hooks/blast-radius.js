#!/usr/bin/env node
"use strict";

/**
 * Runtime Mass-Edit Blast-Radius Guardrail (Pure-FS, Zero Dependencies).
 * Tracks distinct files edited within a sliding window per workspace so an agent
 * cannot silently modify 4+ (or 10-15) files without explicit user approval.
 * Auto-resets on Git HEAD change (after a verified Sprint commit) or window expiry.
 */

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const DEFAULT_MAX_SILENT_FILES = 3;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

const EXEMPT_BASENAMES = new Set(["project_plan.md", "memory.md"]);
const EXEMPT_PATH_FRAGMENTS = [
  "/.gemini/antigravity/brain/",
  "/.claude/plans/",
];

function normalizePathKey(filePath, isWin = process.platform === "win32") {
  const posix = String(filePath || "").replace(/\\/g, "/");
  return isWin ? posix.toLowerCase() : posix;
}

function isExemptFromBlastRadius(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) return true;
  const normalized = filePath.trim().replace(/\\/g, "/").toLowerCase();
  const base = path.posix.basename(normalized);
  if (EXEMPT_BASENAMES.has(base)) return true;
  const padded = "/" + normalized.replace(/^\/+/, "");
  return EXEMPT_PATH_FRAGMENTS.some((frag) => padded.includes(frag));
}

function findGitRoot(startDir) {
  let cur = path.resolve(startDir);
  for (let i = 0; i < 64; i += 1) {
    if (fs.existsSync(path.join(cur, ".git"))) return cur;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return null;
}

function resolveGitDirFromRoot(gitRoot) {
  const dotGit = path.join(gitRoot, ".git");
  try {
    const stat = fs.statSync(dotGit);
    if (stat.isDirectory()) return dotGit;
    if (stat.isFile()) {
      const text = fs.readFileSync(dotGit, "utf8");
      const match = /^gitdir:\s*(.+)$/m.exec(text);
      if (match) return path.resolve(gitRoot, match[1].trim());
    }
  } catch {
    return null;
  }
  return null;
}

function readGitHeadFingerprint(gitRoot) {
  if (!gitRoot) return "no-git";
  const gitDir = resolveGitDirFromRoot(gitRoot);
  if (!gitDir) return "no-git";
  try {
    const headRaw = fs.readFileSync(path.join(gitDir, "HEAD"), "utf8").trim();
    if (!headRaw.startsWith("ref:")) return headRaw;
    const refRel = headRaw.slice(4).trim();
    const directRef = path.join(gitDir, ...refRel.split("/"));
    if (fs.existsSync(directRef)) {
      return `${refRel}:${fs.readFileSync(directRef, "utf8").trim()}`;
    }
    const commonDirFile = path.join(gitDir, "commondir");
    const commonDir = fs.existsSync(commonDirFile)
      ? path.resolve(gitDir, fs.readFileSync(commonDirFile, "utf8").trim())
      : gitDir;
    const commonRef = path.join(commonDir, ...refRel.split("/"));
    if (fs.existsSync(commonRef)) {
      return `${refRel}:${fs.readFileSync(commonRef, "utf8").trim()}`;
    }
    return headRaw;
  } catch {
    return "no-git";
  }
}

function getLedgerPath(workspaceRoot, ledgerDir) {
  const dir = ledgerDir || process.env.AGENT_TEAM_BLAST_LEDGER_DIR || path.join(os.tmpdir(), "agent-team-blast-radius");
  const hash = crypto.createHash("sha256").update(normalizePathKey(workspaceRoot)).digest("hex").slice(0, 16);
  return path.join(dir, `ledger-${hash}.json`);
}

function readLedger(ledgerPath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(ledgerPath, "utf8"));
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.files)) {
      return parsed;
    }
  } catch {
    // Missing or malformed ledger starts clean.
  }
  return null;
}

function writeLedger(ledgerPath, data) {
  try {
    fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
    fs.writeFileSync(ledgerPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  } catch {
    // Never crash tool execution if temp storage is read-only.
  }
}

function parseEnvPositiveInt(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function formatRecentSample(files, workspaceRoot, limit = 4) {
  const rels = files.slice(0, limit).map((f) => {
    const rel = path.relative(workspaceRoot, f).replace(/\\/g, "/");
    return rel && !rel.startsWith("..") ? rel : path.basename(f);
  });
  return files.length > limit ? `${rels.join(", ")} (+${files.length - limit} more)` : rels.join(", ");
}

function evaluateBlastRadius(filePath, options = {}) {
  if (typeof filePath !== "string" || !filePath.trim()) return { decision: "allow" };

  const cwd = options.cwd || process.cwd();
  const resolvedFile = path.isAbsolute(filePath) ? path.resolve(filePath) : path.resolve(cwd, filePath);
  if (isExemptFromBlastRadius(resolvedFile)) return { decision: "allow", exempt: true };

  const maxSilentFiles =
    typeof options.maxSilentFiles === "number" && Number.isFinite(options.maxSilentFiles) && options.maxSilentFiles > 0
      ? Math.floor(options.maxSilentFiles)
      : parseEnvPositiveInt("AGENT_TEAM_MAX_SILENT_FILES", DEFAULT_MAX_SILENT_FILES);

  const windowMs =
    typeof options.windowMs === "number" && Number.isFinite(options.windowMs) && options.windowMs > 0
      ? options.windowMs
      : DEFAULT_WINDOW_MS;

  const overLimitDecision =
    options.overLimitDecision === "deny" ||
    options.overLimitDecision === "allow" ||
    options.overLimitDecision === "force_ask"
      ? options.overLimitDecision
      : "force_ask";

  if (overLimitDecision === "allow") return { decision: "allow" };

  const now = typeof options.now === "number" ? options.now : Date.now();
  const gitRoot = findGitRoot(path.dirname(resolvedFile)) || findGitRoot(cwd);
  const workspaceRoot = gitRoot || path.resolve(cwd);
  const headFingerprint = readGitHeadFingerprint(gitRoot);
  const ledgerPath = getLedgerPath(workspaceRoot, options.ledgerDir);

  let ledger = readLedger(ledgerPath);
  const expired = !ledger || typeof ledger.updatedAt !== "number" || now - ledger.updatedAt > windowMs;
  const headChanged = !ledger || ledger.headFingerprint !== headFingerprint;
  if (expired || headChanged) {
    ledger = { workspaceRoot, headFingerprint, updatedAt: now, files: [] };
  }

  const fileKey = normalizePathKey(resolvedFile);
  const existingKeys = new Set(ledger.files.map((f) => normalizePathKey(f)));

  if (existingKeys.has(fileKey)) {
    ledger.updatedAt = now;
    writeLedger(ledgerPath, ledger);
    return { decision: "allow", count: ledger.files.length, limit: maxSilentFiles };
  }

  if (ledger.files.length < maxSilentFiles) {
    ledger.files.push(resolvedFile);
    ledger.updatedAt = now;
    writeLedger(ledgerPath, ledger);
    return { decision: "allow", count: ledger.files.length, limit: maxSilentFiles };
  }

  const displayTarget = path.relative(workspaceRoot, resolvedFile).replace(/\\/g, "/") || path.basename(resolvedFile);
  const sample = formatRecentSample(ledger.files, workspaceRoot);
  return {
    decision: overLimitDecision,
    count: ledger.files.length + 1,
    limit: maxSilentFiles,
    reason: `Blast-radius guardrail (max ${maxSilentFiles} silent files): already edited ${ledger.files.length} distinct file(s) (${sample}) in this window. Explicit user approval is required before editing '${displayTarget}' (#${ledger.files.length + 1}) — pause and review/commit completed tasks first.`,
  };
}

module.exports = {
  DEFAULT_MAX_SILENT_FILES,
  DEFAULT_WINDOW_MS,
  evaluateBlastRadius,
  isExemptFromBlastRadius,
  readGitHeadFingerprint,
};
