"use strict";

/**
 * Pure filesystem Git current-branch resolver (no child processes).
 * Supports standard .git directories, worktree/submodule .git pointer files,
 * chained -C repoDirs, and explicit --git-dir overrides.
 */

const fs = require("node:fs");
const path = require("node:path");

const MAX_WALK_DEPTH = 256;
const HEAD_REF_PREFIX = "ref: refs/heads/";

function resolveGitEntry(candidate) {
  let stat;
  try {
    stat = fs.statSync(candidate);
  } catch {
    return null;
  }

  if (stat.isDirectory()) {
    return candidate;
  }

  if (stat.isFile()) {
    let content;
    try {
      content = fs.readFileSync(candidate, "utf8");
    } catch {
      return null;
    }
    const firstLine = content.split(/\r?\n/, 1)[0] || "";
    const match = firstLine.match(/^gitdir:\s*(.+)$/);
    if (!match) return null;
    const target = match[1].trim();
    if (!target) return null;
    return path.resolve(path.dirname(candidate), target);
  }

  return null;
}

function findGitDir(startDir) {
  let current = startDir;
  for (let i = 0; i < MAX_WALK_DEPTH; i++) {
    const resolved = resolveGitEntry(path.join(current, ".git"));
    if (resolved) return resolved;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

function readHeadBranch(gitDirPath) {
  let headContent;
  try {
    headContent = fs.readFileSync(path.join(gitDirPath, "HEAD"), "utf8");
  } catch {
    return null;
  }
  const firstLine = (headContent.split(/\r?\n/, 1)[0] || "").trim();
  if (!firstLine.startsWith(HEAD_REF_PREFIX)) return null;
  const branch = firstLine.slice(HEAD_REF_PREFIX.length).trim();
  return branch || null;
}

function resolveCurrentBranch({ cwd, repoDirs, gitDir } = {}) {
  let dir = typeof cwd === "string" && cwd.trim() ? path.resolve(cwd) : process.cwd();

  if (Array.isArray(repoDirs)) {
    for (const rel of repoDirs) {
      if (typeof rel === "string" && rel.length > 0) {
        dir = path.resolve(dir, rel);
      }
    }
  }

  const resolvedGitDir =
    typeof gitDir === "string" && gitDir.trim()
      ? resolveGitEntry(path.resolve(dir, gitDir))
      : findGitDir(dir);

  if (!resolvedGitDir) return null;
  return readHeadBranch(resolvedGitDir);
}

module.exports = {
  resolveCurrentBranch,
};
