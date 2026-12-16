#!/usr/bin/env node
"use strict";

/**
 * Canonical File-Edit & Secret-File PreToolUse guardrail evaluator.
 * Shared by Antigravity (.agents/hooks/file-guard.js) and Claude Code (.claude/hooks/file-guard.sh).
 *
 * Returns: { decision: "allow" | "deny" | "force_ask", reason?: string }
 */

const fs = require("fs");
const path = require("path");
const { isSensitiveEnvToken } = require("./git-guard.js");
const { evaluateBlastRadius } = require("./blast-radius.js");

const DEFAULT_MAX_LINES = 400;

const ELIGIBLE_CODE_EXTENSIONS = new Set([
  ".js", ".cjs", ".mjs", ".ts", ".tsx", ".jsx",
  ".py", ".go", ".rs", ".java", ".cs", ".rb",
  ".php", ".swift", ".kt", ".vue", ".svelte",
  ".css", ".scss",
]);

const EXCLUDED_FILENAMES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "cargo.lock",
  "gemfile.lock",
]);

const EXCLUDED_DIR_SEGMENTS = [
  "/migrations/",
  "/generated/",
  "/dist/",
  "/build/",
  "/.next/",
  "/fixtures/",
  "/__fixtures__/",
];

function normalizeNewlines(text) {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function countLines(text) {
  if (typeof text !== "string" || text.length === 0) return 0;
  const normalized = normalizeNewlines(text);
  const trimmed = normalized.endsWith("\n") ? normalized.slice(0, -1) : normalized;
  if (trimmed.length === 0) return 1;
  return trimmed.split("\n").length;
}

function isCodeFileEligibleForLineLimit(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) return false;
  const lower = filePath.trim().replace(/\\/g, "/").toLowerCase();
  const base = path.posix.basename(lower);
  if (!base || EXCLUDED_FILENAMES.has(base)) return false;

  const padded = "/" + lower.replace(/^\/+/, "");
  if (EXCLUDED_DIR_SEGMENTS.some((seg) => padded.includes(seg))) return false;

  return ELIGIBLE_CODE_EXTENSIONS.has(path.posix.extname(base));
}

function defaultReadExistingFile(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function safeReadExisting(reader, filePath) {
  try {
    const content = reader(filePath);
    return typeof content === "string" ? content : null;
  } catch {
    return null;
  }
}

function projectEditedLineCount(existingContent, edits) {
  let projected = normalizeNewlines(existingContent);
  let extraDelta = 0;

  for (const edit of edits) {
    if (!edit || typeof edit !== "object") continue;
    const oldStr = typeof edit.oldText === "string" ? normalizeNewlines(edit.oldText) : "";
    const newStr = typeof edit.newText === "string" ? normalizeNewlines(edit.newText) : "";

    if (oldStr.length > 0 && projected.includes(oldStr)) {
      projected = projected.replace(oldStr, () => newStr);
    } else {
      extraDelta += countLines(newStr) - countLines(oldStr);
    }
  }

  return Math.max(0, countLines(projected) + extraDelta);
}

function buildOverLimitReason(filePath, existingLines, targetLines, maxLines, isLegacy) {
  if (isLegacy) {
    return `Guardrail §3 (400-line file limit): legacy oversized file '${filePath}' would grow from ${existingLines} to ${targetLines} lines (limit: ${maxLines}). Extract newly added logic into a separate cohesive module so the monolith does not grow further.`;
  }
  return `Guardrail §3 (400-line file limit): '${filePath}' would be ${targetLines} lines (limit: ${maxLines}). Split responsibilities into cohesive sub-modules before expanding this file, or explicitly approve an exception.`;
}

function checkLineBudget(filePath, existingLines, targetLines, maxLines, overLimitDecision) {
  if (existingLines <= maxLines && targetLines > maxLines) {
    return { decision: overLimitDecision, reason: buildOverLimitReason(filePath, existingLines, targetLines, maxLines, false) };
  }
  if (existingLines > maxLines && targetLines > existingLines) {
    return { decision: overLimitDecision, reason: buildOverLimitReason(filePath, existingLines, targetLines, maxLines, true) };
  }
  return { decision: "allow" };
}

function evaluateFileEdit(input, options = {}) {
  if (!input || typeof input !== "object") return { decision: "allow" };

  const filePath = typeof input.filePath === "string" ? input.filePath.trim() : "";
  if (!filePath) return { decision: "allow" };

  // 1. Sensitive .env files: always deny (safe templates allowed via shared git-guard logic)
  if (isSensitiveEnvToken(filePath)) {
    return {
      decision: "deny",
      reason: `Blocked by guardrail: direct writes/edits to secret env files ('${filePath}') are not allowed. Use template files like .env.example.`,
    };
  }

  // 2. 400-Line Source File Guardrail (Option A)
  const lineCheck = evaluateLineLimit(input, filePath, options);
  if (lineCheck.decision !== "allow") return lineCheck;

  // 3. Runtime Mass-Edit Blast-Radius Guardrail (max 3 silent files by default in CLI mode)
  if (options.trackBlastRadius === true) {
    return evaluateBlastRadius(filePath, {
      cwd: options.cwd,
      maxSilentFiles: options.maxSilentFiles,
      windowMs: options.windowMs,
      now: options.now,
      ledgerDir: options.ledgerDir,
      overLimitDecision: options.overLimitDecision,
    });
  }

  return { decision: "allow" };
}

function evaluateLineLimit(input, filePath, options) {
  if (!isCodeFileEligibleForLineLimit(filePath)) return { decision: "allow" };

  const maxLines =
    typeof options.maxLines === "number" && Number.isFinite(options.maxLines) && options.maxLines > 0
      ? options.maxLines
      : DEFAULT_MAX_LINES;
  const overLimitDecision =
    options.overLimitDecision === "deny" ||
    options.overLimitDecision === "allow" ||
    options.overLimitDecision === "force_ask"
      ? options.overLimitDecision
      : "force_ask";

  if (overLimitDecision === "allow") return { decision: "allow" };

  const reader = typeof options.readExistingFile === "function" ? options.readExistingFile : defaultReadExistingFile;
  const mode =
    input.mode === "write" || input.mode === "edit" || input.mode === "append"
      ? input.mode
      : typeof input.content === "string"
        ? "write"
        : Array.isArray(input.edits)
          ? "edit"
          : null;

  if (mode === "write") {
    if (typeof input.content !== "string") return { decision: "allow" };
    const newLines = countLines(input.content);
    if (newLines <= maxLines) return { decision: "allow" };

    const existing = safeReadExisting(reader, filePath);
    const existingLines = existing !== null ? countLines(existing) : 0;
    return checkLineBudget(filePath, existingLines, newLines, maxLines, overLimitDecision);
  }

  if (mode === "append") {
    if (typeof input.content !== "string") return { decision: "allow" };
    const existing = safeReadExisting(reader, filePath);
    if (existing === null) {
      return checkLineBudget(filePath, 0, countLines(input.content), maxLines, overLimitDecision);
    }
    return checkLineBudget(
      filePath,
      countLines(existing),
      countLines(existing + input.content),
      maxLines,
      overLimitDecision
    );
  }

  if (mode === "edit") {
    if (!Array.isArray(input.edits) || input.edits.length === 0) return { decision: "allow" };
    const existing = safeReadExisting(reader, filePath);
    if (existing === null) return { decision: "allow" };

    const existingLines = countLines(existing);
    const projectedLines = projectEditedLineCount(existing, input.edits);
    return checkLineBudget(filePath, existingLines, projectedLines, maxLines, overLimitDecision);
  }

  return { decision: "allow" };
}

function mapEditItems(items, oldKey, newKey) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      oldText: typeof item[oldKey] === "string" ? item[oldKey] : "",
      newText: typeof item[newKey] === "string" ? item[newKey] : "",
    }));
}

function extractFileEditInput(payload, isClaude) {
  if (!payload || typeof payload !== "object") return { filePath: "" };

  if (isClaude) {
    const toolName = typeof payload.tool_name === "string" ? payload.tool_name : "";
    const toolInput = payload.tool_input && typeof payload.tool_input === "object" ? payload.tool_input : {};
    const filePath = typeof toolInput.file_path === "string" ? toolInput.file_path : "";

    if (toolName === "Write" || (!toolName && typeof toolInput.content === "string")) {
      return { filePath, mode: "write", content: typeof toolInput.content === "string" ? toolInput.content : "" };
    }
    if (toolName === "Edit" || (!toolName && (typeof toolInput.old_string === "string" || typeof toolInput.new_string === "string"))) {
      return { filePath, mode: "edit", edits: mapEditItems([toolInput], "old_string", "new_string") };
    }
    if (toolName === "MultiEdit" || (!toolName && Array.isArray(toolInput.edits))) {
      return { filePath, mode: "edit", edits: mapEditItems(toolInput.edits, "old_string", "new_string") };
    }
    return { filePath };
  }

  const toolCall = payload.toolCall && typeof payload.toolCall === "object" ? payload.toolCall : {};
  const args = toolCall.args && typeof toolCall.args === "object" ? toolCall.args : {};
  const filePath =
    [args.Path, args.path, args.TargetFile, args.file_path].find((v) => typeof v === "string" && v.length > 0) || "";

  const writeContent = args.Content ?? args.CodeContent ?? args.content;
  if (typeof writeContent === "string") {
    return args.Append === true || args.append === true
      ? { filePath, mode: "append", content: writeContent }
      : { filePath, mode: "write", content: writeContent };
  }
  if (Array.isArray(args.Edits)) {
    return { filePath, mode: "edit", edits: mapEditItems(args.Edits, "Target", "Replacement") };
  }
  if (Array.isArray(args.ReplacementChunks)) {
    return { filePath, mode: "edit", edits: mapEditItems(args.ReplacementChunks, "TargetContent", "ReplacementContent") };
  }

  const oldText = args.Target ?? args.TargetContent ?? args.OldString ?? args.old_string;
  const newText = args.Replacement ?? args.ReplacementContent ?? args.NewString ?? args.new_string;
  if (typeof oldText === "string" || typeof newText === "string") {
    return {
      filePath,
      mode: "edit",
      edits: [{ oldText: typeof oldText === "string" ? oldText : "", newText: typeof newText === "string" ? newText : "" }],
    };
  }
  return { filePath };
}

function runCli() {
  const isClaude = process.argv.includes("--claude");
  const allowAndExit = () => {
    if (!isClaude) process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
    process.exit(0);
  };

  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf8");
  } catch {
    allowAndExit();
  }
  if (!raw || !raw.trim()) allowAndExit();

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    allowAndExit();
  }

  const result = evaluateFileEdit(extractFileEditInput(payload, isClaude), { trackBlastRadius: true });

  if (isClaude) {
    if (result.decision === "deny" || result.decision === "force_ask") {
      process.stderr.write(`Blocked by file-guard guardrail: ${result.reason}\n`);
      process.exit(2);
    }
    process.exit(0);
  }

  const out = result.decision === "allow" ? { decision: "allow" } : { decision: result.decision, reason: result.reason };
  process.stdout.write(JSON.stringify(out) + "\n");
  process.exit(0);
}

if (require.main === module) {
  runCli();
}

module.exports = {
  evaluateFileEdit,
  extractFileEditInput,
  countLines,
  isCodeFileEligibleForLineLimit,
};
