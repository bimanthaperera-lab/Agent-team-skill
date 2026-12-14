#!/usr/bin/env node
"use strict";

/**
 * Canonical Git & Secrets PreToolUse guardrail evaluator.
 * Shared by Antigravity (.agents/hooks/pre-tool-use.js) and Claude Code (.claude/hooks/pre-tool-use.sh).
 *
 * Returns: { decision: "allow" | "deny" | "force_ask", reason?: string }
 */

const fs = require("fs");
const {
  splitShellSegments,
  extractSubstitutions,
  tokenizeArgs,
  parseGitCommand,
  splitFlagsAndPositionals,
  unwrapShellWrapper,
} = require("./shell-parser.js");
const { resolveCurrentBranch } = require("./git-branch.js");

const SAFE_ENV_TEMPLATES = new Set([".env.example", ".env.sample", ".env.template"]);
const PROTECTED_BRANCHES = new Set(["main", "master", "refs/heads/main", "refs/heads/master"]);

function isDotPath(value) {
  return /^\.[/\\]?$/.test(value);
}

function isSensitiveEnvToken(rawToken) {
  const cleaned = rawToken.replace(/^['"]|['"]$/g, "").replace(/\\/g, "/");
  const base = cleaned.split("/").pop();
  if (!base) return false;
  const lower = base.toLowerCase();
  if (SAFE_ENV_TEMPLATES.has(lower)) return false;
  return /^\.env(?:[.*?[]|$)/.test(lower);
}

function isProtectedRef(ref) {
  return PROTECTED_BRANCHES.has(ref.replace(/^\+/, "").trim());
}

function isRemoteUrl(value) {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(value) || /^[^/:\s]+@[^/:\s]+:/.test(value);
}

function hasShortFlag(flags, letter) {
  return flags.some((f) => /^-[a-zA-Z]+$/.test(f) && f.slice(1).includes(letter));
}

function normalizeOptions(optionsOrDepth) {
  if (typeof optionsOrDepth === "number") {
    return { depth: optionsOrDepth };
  }
  if (optionsOrDepth && typeof optionsOrDepth === "object") {
    return optionsOrDepth;
  }
  return {};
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

function checkGitTokens(tokens, opts = {}) {
  const parsed = parseGitCommand(tokens);
  if (!parsed) return null;
  const { subcmd, args } = parsed;

  if (subcmd === "reset") {
    const { flags } = splitFlagsAndPositionals(args);
    if (flags.includes("--hard")) {
      return { decision: "deny", reason: "Blocked by guardrail: 'git reset --hard' is destructive and requires explicit user execution/approval." };
    }
  }

  if (subcmd === "clean") {
    const { flags } = splitFlagsAndPositionals(args);
    if (flags.includes("--force") || hasShortFlag(flags, "f")) {
      return { decision: "deny", reason: "Blocked by guardrail: 'git clean -f' is destructive and requires explicit user execution/approval." };
    }
  }

  if (subcmd === "checkout") {
    const { flags, positionals } = splitFlagsAndPositionals(args, new Set(["-b", "-B", "--orphan"]));
    if (flags.includes("--force") || hasShortFlag(flags, "f")) {
      return { decision: "deny", reason: "Blocked by guardrail: 'git checkout -f/--force' discards uncommitted work and requires explicit user approval." };
    }
    if (positionals.some(({ tok }) => isDotPath(tok.value))) {
      return { decision: "deny", reason: "Blocked by guardrail: 'git checkout -- .' / 'git checkout .' discards uncommitted work and requires explicit user approval." };
    }
  }

  if (subcmd === "restore") {
    const { positionals } = splitFlagsAndPositionals(args, new Set(["-s", "--source"]));
    if (positionals.some(({ tok }) => isDotPath(tok.value))) {
      return { decision: "deny", reason: "Blocked by guardrail: 'git restore .' discards uncommitted work and requires explicit user approval." };
    }
  }

  if (subcmd === "push") {
    const { flags, positionals } = splitFlagsAndPositionals(args, new Set(["-o", "--push-option", "--repo", "--receive-pack", "--exec"]));
    if (flags.some((f) => f === "--force" || f.startsWith("--force-")) || hasShortFlag(flags, "f")) {
      return { decision: "deny", reason: "Blocked by guardrail: force pushing ('git push --force' / '-f') requires explicit user execution/approval." };
    }
    if (flags.includes("--no-verify")) {
      return { decision: "deny", reason: "Blocked by guardrail: bypassing Git hooks ('git push --no-verify') is not allowed." };
    }
    const isDelete = flags.includes("--delete") || hasShortFlag(flags, "d");
    const hasRepoFlag = flags.some((f) => f === "--repo" || f.startsWith("--repo="));
    const isSingleRemoteUrl = positionals.length === 1 && !hasRepoFlag && isRemoteUrl(positionals[0].tok.value);
    const refspecs = isSingleRemoteUrl
      ? []
      : positionals.length > 1
        ? positionals.slice(1).map((p) => p.tok.value)
        : positionals.map((p) => p.tok.value);
    let pendingForceAsk = null;
    let pushesCurrentBranch = false;
    for (const ref of refspecs) {
      if (ref.startsWith("+")) {
        return { decision: "deny", reason: `Blocked by guardrail: force-push refspec ('${ref}') requires explicit user execution/approval.` };
      }
      const colonIdx = ref.indexOf(":");
      const dest = colonIdx >= 0 ? ref.slice(colonIdx + 1) : ref;
      if (colonIdx === 0 && isProtectedRef(dest)) {
        return { decision: "deny", reason: `Blocked by guardrail: deleting protected branch ('${ref}') is not allowed.` };
      }
      if (isDelete && isProtectedRef(dest)) {
        return { decision: "deny", reason: `Blocked by guardrail: deleting protected branch ('${dest}') is not allowed.` };
      }
      const hasRefspecContext = positionals.length > 1 || hasRepoFlag;
      if (!pendingForceAsk && hasRefspecContext && isProtectedRef(dest)) {
        pendingForceAsk = { decision: "force_ask", reason: `Guardrail confirmation required: direct push to protected branch '${dest}' requires explicit user approval.` };
      }
      if (!pendingForceAsk && positionals.length === 1 && colonIdx >= 0 && isProtectedRef(dest)) {
        pendingForceAsk = { decision: "force_ask", reason: `Guardrail confirmation required: direct push to protected branch '${dest}' requires explicit user approval.` };
      }
      if (!isDelete && hasRefspecContext && (ref === "HEAD" || dest === "HEAD" || ref === ":")) {
        pushesCurrentBranch = true;
      }
    }
    if (flags.includes("--all") || flags.includes("--mirror")) {
      const flag = flags.includes("--mirror") ? "--mirror" : "--all";
      return {
        decision: "force_ask",
        reason: `Guardrail confirmation required: 'git push ${flag}' may push protected branches or alter remote refs and requires explicit user approval.`,
      };
    }
    if (pendingForceAsk) return pendingForceAsk;
    const noExplicitRefspec =
      positionals.length === 0 ||
      isSingleRemoteUrl ||
      (positionals.length === 1 && !hasRepoFlag && !positionals[0].tok.value.includes(":"));
    if (!isDelete && (noExplicitRefspec || pushesCurrentBranch)) {
      const resolveBranchFn = typeof opts.resolveBranch === "function" ? opts.resolveBranch : resolveCurrentBranch;
      const branch = resolveBranchFn({ cwd: opts.cwd, repoDirs: parsed.repoDirs, gitDir: parsed.gitDir });
      if (typeof branch === "string" && isProtectedRef(branch)) {
        return {
          decision: "force_ask",
          reason: `Guardrail confirmation required: direct push while on protected branch '${branch}' requires explicit user approval.`,
        };
      }
    }
  }

  if (subcmd === "commit") {
    const { flags } = splitFlagsAndPositionals(args, new Set(["-m", "--message", "-F", "--file", "-C", "--reuse-message", "-c", "--reedit-message", "--author", "--date", "-t", "--template", "--fixup", "--squash"]));
    const hasShortNoVerify = flags.some((f) => {
      if (!/^-[a-zA-Z]+$/.test(f)) return false;
      const letters = f.slice(1);
      const idxM = letters.indexOf("m");
      return (idxM >= 0 ? letters.slice(0, idxM) : letters).includes("n");
    });
    if (flags.includes("--no-verify") || hasShortNoVerify) {
      return { decision: "deny", reason: "Blocked by guardrail: bypassing Git hooks ('--no-verify' / '-n') is not allowed." };
    }
    if (flags.includes("--amend")) {
      return { decision: "deny", reason: "Blocked by guardrail: rewriting commit history ('git commit --amend') requires explicit user approval." };
    }
  }

  if (subcmd === "branch") {
    const { flags } = splitFlagsAndPositionals(args);
    const hasDelete = flags.includes("--delete") || hasShortFlag(flags, "d");
    const hasForce = flags.includes("--force") || hasShortFlag(flags, "f");
    if (hasShortFlag(flags, "D") || (hasDelete && hasForce)) {
      return { decision: "deny", reason: "Blocked by guardrail: force-deleting a branch ('git branch -D' / '-df') requires explicit user approval." };
    }
  }

  if (subcmd === "rebase") {
    return { decision: "deny", reason: "Blocked by guardrail: history rewrite ('git rebase') requires explicit user approval." };
  }

  if (subcmd === "stash") {
    const { positionals } = splitFlagsAndPositionals(args);
    const action = positionals[0] ? positionals[0].tok.value.toLowerCase() : "";
    if (action === "drop" || action === "clear") {
      return { decision: "deny", reason: "Blocked by guardrail: 'git stash drop/clear' is destructive and requires explicit user approval." };
    }
  }

  if (subcmd === "add") {
    const { flags, positionals } = splitFlagsAndPositionals(args);
    if (flags.includes("--all") || hasShortFlag(flags, "A")) {
      return { decision: "deny", reason: "Blocked by guardrail: avoid blind 'git add .' / 'git add -A'. Stage specific task-related files intentionally." };
    }
    for (const { tok } of positionals) {
      if (isDotPath(tok.value)) {
        return { decision: "deny", reason: "Blocked by guardrail: avoid blind 'git add .' / 'git add -A'. Stage specific task-related files intentionally." };
      }
      if (isSensitiveEnvToken(tok.value)) {
        return { decision: "deny", reason: `Blocked by guardrail: never stage or commit secret env files ('${tok.raw}'). Only template files like .env.example are allowed.` };
      }
    }
  }

  return null;
}

function evaluateCommand(cmd, optionsOrDepth = {}) {
  const opts = normalizeOptions(optionsOrDepth);
  const depth = typeof opts.depth === "number" ? opts.depth : 0;
  if (typeof cmd !== "string" || !cmd.trim() || depth > 5) {
    return { decision: "allow" };
  }
  const childOpts = { cwd: opts.cwd, resolveBranch: opts.resolveBranch, depth: depth + 1 };

  let worst = { decision: "allow" };
  const record = (res) => {
    if (!res || res.decision === "allow") return;
    if (res.decision === "deny") worst = res;
    else if (res.decision === "force_ask" && worst.decision === "allow") worst = res;
  };

  for (const sub of extractSubstitutions(cmd)) {
    record(evaluateCommand(sub, childOpts));
    if (worst.decision === "deny") return worst;
  }

  for (const rawSeg of splitShellSegments(cmd)) {
    const seg = rawSeg.trim().replace(/^[({\s]+/, "").replace(/[)}\s]+$/, "");
    const tokens = tokenizeArgs(seg);
    if (!tokens.length) continue;

    record(checkGitTokens(tokens, opts));
    if (worst.decision === "deny") return worst;

    const wrapped = unwrapShellWrapper(tokens);
    if (wrapped) {
      record(evaluateCommand(wrapped, childOpts));
      if (worst.decision === "deny") return worst;
    }
  }

  return worst;
}

function runCli() {
  const isClaude = process.argv.includes("--claude");
  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf8");
  } catch {
    if (!isClaude) process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
    process.exit(0);
  }

  if (!raw || !raw.trim()) {
    if (!isClaude) process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
    process.exit(0);
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    if (!isClaude) process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
    process.exit(0);
  }

  const cmd = isClaude
    ? (payload && payload.tool_input && typeof payload.tool_input.command === "string" ? payload.tool_input.command : "")
    : (() => {
        const args = payload && payload.toolCall && payload.toolCall.args ? payload.toolCall.args : {};
        return args.CommandLine || args.commandLine || args.command || "";
      })();

  const cwd = extractCwd(payload);
  const result = evaluateCommand(cmd, { cwd });
  if (isClaude) {
    if (result.decision === "deny" || result.decision === "force_ask") {
      process.stderr.write(`Blocked by pre-tool-use guardrail: ${result.reason}\n`);
      process.exit(2);
    }
    process.exit(0);
  } else {
    const out = result.decision === "allow"
      ? { decision: "allow" }
      : { decision: result.decision, reason: result.reason };
    process.stdout.write(JSON.stringify(out) + "\n");
    process.exit(0);
  }
}

if (require.main === module) {
  runCli();
}

module.exports = {
  evaluateCommand,
  splitShellSegments,
  tokenizeArgs,
  isSensitiveEnvToken,
};
