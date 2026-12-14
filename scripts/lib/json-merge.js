"use strict";

const fs = require("node:fs");
const path = require("node:path");

const MANAGED_CLAUDE_HOOK_SCRIPTS = [
  "pre-tool-use.sh",
  "file-guard.sh",
  "stop.sh",
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findManagedScriptInCommand(command) {
  if (typeof command !== "string") return null;
  for (const script of MANAGED_CLAUDE_HOOK_SCRIPTS) {
    const pattern = new RegExp(`(?:^|[/\\\\"'\\s])(${escapeRegex(script)})(?:$|["'\\s])`);
    if (pattern.test(command)) {
      return script;
    }
  }
  return null;
}

function findManagedScriptInEntry(entry) {
  if (!isPlainObject(entry) || !Array.isArray(entry.hooks)) return null;
  for (const hook of entry.hooks) {
    const found = findManagedScriptInCommand(hook && hook.command);
    if (found) return found;
  }
  return null;
}

function rewriteEntryForGlobalMode(entry) {
  const cloned = deepClone(entry);
  if (!isPlainObject(cloned) || !Array.isArray(cloned.hooks)) {
    return cloned;
  }
  for (const hook of cloned.hooks) {
    if (!isPlainObject(hook) || typeof hook.command !== "string") continue;
    for (const script of MANAGED_CLAUDE_HOOK_SCRIPTS) {
      const pattern = new RegExp(
        `(?:bash\\s+)?["']?\\.claude/hooks/${escapeRegex(script)}["']?`
      );
      if (pattern.test(hook.command)) {
        hook.command = hook.command.replace(
          pattern,
          `bash "$HOME/.claude/hooks/${script}"`
        );
      }
    }
  }
  return cloned;
}

function mergeAntigravityHooksConfig(srcObj, destObj) {
  const result = isPlainObject(destObj) ? deepClone(destObj) : {};
  const src = isPlainObject(srcObj) ? srcObj : {};
  for (const [key, value] of Object.entries(src)) {
    result[key] = deepClone(value);
  }
  return result;
}

function mergeClaudeSettings(templateObj, destObj, { globalMode = false } = {}) {
  const result = isPlainObject(destObj) ? deepClone(destObj) : {};
  const templateHooks = isPlainObject(templateObj && templateObj.hooks)
    ? templateObj.hooks
    : {};

  if (!isPlainObject(result.hooks)) {
    result.hooks = {};
  }

  for (const [eventName, templateEntries] of Object.entries(templateHooks)) {
    if (!Array.isArray(templateEntries)) continue;
    const mergedList = Array.isArray(result.hooks[eventName])
      ? deepClone(result.hooks[eventName])
      : [];

    for (const rawEntry of templateEntries) {
      const entry = globalMode
        ? rewriteEntryForGlobalMode(rawEntry)
        : deepClone(rawEntry);
      const managedScript = findManagedScriptInEntry(entry);

      if (managedScript) {
        let firstIdx = -1;
        for (let i = 0; i < mergedList.length; i += 1) {
          if (findManagedScriptInEntry(mergedList[i]) === managedScript) {
            firstIdx = i;
            break;
          }
        }
        if (firstIdx !== -1) {
          mergedList[firstIdx] = entry;
          for (let i = mergedList.length - 1; i > firstIdx; i -= 1) {
            if (findManagedScriptInEntry(mergedList[i]) === managedScript) {
              mergedList.splice(i, 1);
            }
          }
        } else {
          mergedList.push(entry);
        }
      } else {
        const serialized = JSON.stringify(entry);
        const exists = mergedList.some((item) => JSON.stringify(item) === serialized);
        if (!exists) {
          mergedList.push(entry);
        }
      }
    }

    result.hooks[eventName] = mergedList;
  }

  return result;
}

function writePrettyLfJson(destPath, data) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const text = JSON.stringify(data, null, 2).replace(/\r\n/g, "\n") + "\n";
  fs.writeFileSync(destPath, text, "utf8");
}

function mergeJsonFile(destPath, mergeFn, { logger } = {}) {
  if (!fs.existsSync(destPath)) {
    const created = mergeFn({});
    writePrettyLfJson(destPath, created);
    return { status: "created" };
  }

  let existing;
  try {
    const raw = fs.readFileSync(destPath, "utf8");
    existing = JSON.parse(raw);
  } catch (err) {
    const reason = `Invalid JSON in ${destPath} (${err.message}); skipping merge.`;
    if (logger && typeof logger.warn === "function") logger.warn(reason);
    return { status: "skipped", reason };
  }

  if (!isPlainObject(existing)) {
    const reason = `${destPath} does not contain a JSON object root; skipping merge.`;
    if (logger && typeof logger.warn === "function") logger.warn(reason);
    return { status: "skipped", reason };
  }

  const merged = mergeFn(existing);
  writePrettyLfJson(destPath, merged);
  return { status: "merged" };
}

module.exports = {
  MANAGED_CLAUDE_HOOK_SCRIPTS,
  mergeAntigravityHooksConfig,
  mergeClaudeSettings,
  mergeJsonFile,
};
