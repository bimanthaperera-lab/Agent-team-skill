"use strict";

/**
 * Quote-aware shell segment splitter, command-substitution extractor,
 * argument tokenizer, wrapper unwrapper, and Git command prefix parser.
 */

const GIT_GLOBAL_VALUE_FLAGS = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--super-prefix",
  "--config-env",
]);

const SHELL_WRAPPER_BINS = new Set([
  "bash",
  "sh",
  "zsh",
  "dash",
  "ksh",
  "cmd",
  "cmd.exe",
  "powershell",
  "powershell.exe",
  "pwsh",
  "pwsh.exe",
]);

const PASSTHROUGH_PREFIXES = new Set(["sudo", "command", "exec", "nohup", "time", "timeout"]);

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
      if (current.trim()) segments.push(current.trim());
      current = "";
      continue;
    }
    if (ch === "&") {
      if (cmd[i + 1] === "&") {
        if (current.trim()) segments.push(current.trim());
        current = "";
        i++;
        continue;
      }
      const prev = i > 0 ? cmd[i - 1] : "";
      const next = i + 1 < cmd.length ? cmd[i + 1] : "";
      const isRedirect = prev === ">" || prev === "<" || next === ">";
      if (current.trim() && !isRedirect) {
        segments.push(current.trim());
        current = "";
        continue;
      }
    }
    if (ch === "|") {
      if (current.trim()) segments.push(current.trim());
      current = "";
      if (cmd[i + 1] === "|") i++;
      continue;
    }
    current += ch;
  }
  if (current.trim()) segments.push(current.trim());
  return segments;
}

function extractSubstitutions(cmd) {
  const inner = [];
  let quote = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (quote === "'") {
      if (ch === "'") quote = null;
      continue;
    }
    if (quote === '"') {
      if (ch === "\\" && i + 1 < cmd.length) {
        i++;
        continue;
      }
      if (ch === '"') {
        quote = null;
        continue;
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "$" && cmd[i + 1] === "(") {
      let depth = 1;
      let j = i + 2;
      let subQuote = null;
      while (j < cmd.length && depth > 0) {
        const c = cmd[j];
        if (subQuote) {
          if (c === "\\" && subQuote === '"' && j + 1 < cmd.length) j++;
          else if (c === subQuote) subQuote = null;
        } else if (c === "'" || c === '"') {
          subQuote = c;
        } else if (c === "(") {
          depth++;
        } else if (c === ")") {
          depth--;
        }
        j++;
      }
      const extracted = cmd.slice(i + 2, j - (depth === 0 ? 1 : 0)).trim();
      if (extracted) inner.push(extracted);
      i = j - 1;
      continue;
    }
    if (ch === "`") {
      let j = i + 1;
      while (j < cmd.length && cmd[j] !== "`") {
        if (cmd[j] === "\\" && j + 1 < cmd.length) j++;
        j++;
      }
      const extracted = cmd.slice(i + 1, j).trim();
      if (extracted) inner.push(extracted);
      i = j;
    }
  }
  return inner;
}

function tokenizeArgs(str) {
  const tokens = [];
  let i = 0;
  while (i < str.length) {
    while (i < str.length && /\s/.test(str[i])) i++;
    if (i >= str.length) break;
    let raw = "";
    let value = "";
    let quoted = false;
    while (i < str.length && !/\s/.test(str[i])) {
      const ch = str[i];
      if (ch === "'" || ch === '"') {
        quoted = true;
        const q = ch;
        raw += ch;
        i++;
        while (i < str.length && str[i] !== q) {
          if (q === '"' && str[i] === "\\" && i + 1 < str.length && '"\\$`'.includes(str[i + 1])) {
            raw += str[i] + str[i + 1];
            value += str[i + 1];
            i += 2;
          } else {
            raw += str[i];
            value += str[i];
            i++;
          }
        }
        if (i < str.length && str[i] === q) {
          raw += str[i];
          i++;
        }
      } else {
        raw += ch;
        value += ch;
        i++;
      }
    }
    tokens.push({ raw, value, quoted });
  }
  return tokens;
}

function baseName(tokenValue) {
  const normalized = tokenValue.replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  return (idx >= 0 ? normalized.slice(idx + 1) : normalized).toLowerCase();
}

function parseGitCommand(tokens) {
  let idx = 0;
  const repoDirs = [];
  let gitDir = null;

  while (idx < tokens.length) {
    const val = tokens[idx].value;
    if (val === "&") {
      idx++;
      continue;
    }
    if (!tokens[idx].quoted && /^[A-Za-z_][A-Za-z0-9_]*=/.test(val)) {
      if (val.startsWith("GIT_DIR=") && val.length > 8) gitDir = val.slice(8);
      idx++;
      continue;
    }
    const lower = baseName(val);
    if (lower === "env") {
      idx++;
      while (idx < tokens.length) {
        const t = tokens[idx].value;
        if (t === "-C" || t === "--chdir") {
          if (idx + 1 < tokens.length) repoDirs.push(tokens[idx + 1].value);
          idx += 2;
          continue;
        }
        if (t.startsWith("--chdir=")) {
          const dirVal = t.slice("--chdir=".length);
          if (dirVal) repoDirs.push(dirVal);
          idx++;
          continue;
        }
        if (t === "-u" || t === "--unset") {
          idx += 2;
          continue;
        }
        if (t.startsWith("-") || /^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
          if (t.startsWith("GIT_DIR=") && t.length > 8) gitDir = t.slice(8);
          idx++;
          continue;
        }
        break;
      }
      continue;
    }
    if (PASSTHROUGH_PREFIXES.has(lower)) {
      idx++;
      while (idx < tokens.length && tokens[idx].value.startsWith("-")) idx++;
      if (lower === "timeout" && idx < tokens.length && /^\d+(?:\.\d+)?[smhd]?$/i.test(tokens[idx].value)) {
        idx++;
      }
      continue;
    }
    break;
  }

  if (idx >= tokens.length) return null;
  const bin = baseName(tokens[idx].value);
  if (bin !== "git" && bin !== "git.exe") return null;
  idx++;

  while (idx < tokens.length) {
    const val = tokens[idx].value;
    if (!val.startsWith("-") || val.length <= 1) break;
    if (val === "-C") {
      if (idx + 1 < tokens.length) repoDirs.push(tokens[idx + 1].value);
      idx += 2;
      continue;
    }
    if (val.startsWith("-C") && val.length > 2) {
      repoDirs.push(val.slice(2));
      idx++;
      continue;
    }
    if (val === "--git-dir") {
      if (idx + 1 < tokens.length) gitDir = tokens[idx + 1].value || null;
      idx += 2;
      continue;
    }
    if (val.startsWith("--git-dir=")) {
      gitDir = val.slice("--git-dir=".length) || null;
      idx++;
      continue;
    }
    if (GIT_GLOBAL_VALUE_FLAGS.has(val)) {
      idx += 2;
      continue;
    }
    idx++;
  }

  if (idx >= tokens.length) return null;
  return { subcmd: tokens[idx].value.toLowerCase(), args: tokens.slice(idx + 1), repoDirs, gitDir };
}

function splitFlagsAndPositionals(args, valueFlags = new Set()) {
  const flags = [];
  const positionals = [];
  let afterDoubleDash = false;
  for (let i = 0; i < args.length; i++) {
    const tok = args[i];
    if (afterDoubleDash) {
      positionals.push({ tok, afterDoubleDash: true });
      continue;
    }
    if (tok.value === "--") {
      afterDoubleDash = true;
      continue;
    }
    if (tok.value.startsWith("-") && tok.value.length > 1) {
      flags.push(tok.value);
      if (valueFlags.has(tok.value) && i + 1 < args.length) i++;
      continue;
    }
    positionals.push({ tok, afterDoubleDash: false });
  }
  return { flags, positionals };
}

function unwrapShellWrapper(tokens) {
  let idx = 0;
  while (idx < tokens.length && (tokens[idx].value === "&" || (!tokens[idx].quoted && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[idx].value)))) {
    idx++;
  }
  if (idx >= tokens.length) return null;
  const bin = baseName(tokens[idx].value);
  if (!SHELL_WRAPPER_BINS.has(bin)) return null;
  const isPowerShell = bin === "powershell" || bin === "powershell.exe" || bin === "pwsh" || bin === "pwsh.exe";

  for (let i = idx + 1; i < tokens.length; i++) {
    const flag = tokens[i].value.toLowerCase();
    if (flag === "/c" || flag === "-command" || (isPowerShell && flag === "-c")) {
      if (i + 1 >= tokens.length) return null;
      if (tokens.length === i + 2) return tokens[i + 1].value;
      return tokens.slice(i + 1).map((t) => t.raw).join(" ");
    }
    if (flag === "-c" || flag === "-lc" || flag === "-ic") {
      return i + 1 < tokens.length ? tokens[i + 1].value : null;
    }
  }
  return null;
}

module.exports = {
  splitShellSegments,
  extractSubstitutions,
  tokenizeArgs,
  parseGitCommand,
  splitFlagsAndPositionals,
  unwrapShellWrapper,
};
