#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CORE_AGENTS="${SCRIPT_DIR}/core/agents"
CORE_HOOKS="${SCRIPT_DIR}/core/hooks"
CORE_PLAYBOOKS="${SCRIPT_DIR}/core/playbooks"
CORE_SKILLS="${SCRIPT_DIR}/core/skills"
ANTIGRAVITY_RULES="${SCRIPT_DIR}/.agents/rules"
ANTIGRAVITY_HOOKS="${SCRIPT_DIR}/.agents/hooks"
ANTIGRAVITY_HOOKS_CONFIG="${SCRIPT_DIR}/.agents/hooks.json"
CLAUDE_HOOKS="${SCRIPT_DIR}/.claude/hooks"
CLAUDE_SETTINGS="${SCRIPT_DIR}/.claude/settings.json"
AGENTS_MD="${SCRIPT_DIR}/AGENTS.md"
CLAUDE_MD="${SCRIPT_DIR}/CLAUDE.md"

MODE="repo"
TARGET_DIR="${SCRIPT_DIR}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --global) MODE="global"; shift ;;
    --project)
      MODE="project"
      [[ $# -ge 2 ]] || { echo "Error: --project requires a directory path" >&2; exit 1; }
      TARGET_DIR="$2"; shift 2 ;;
    -h|--help)
      echo "Usage:"
      echo "  ./sync.sh                      Sync core/ into this repo's .claude/ & .agents/"
      echo "  ./sync.sh --project <path>     Install adapters, skills, agents, rules & hooks into a target project"
      echo "  ./sync.sh --global             Install skills, agents, Antigravity hooks & rules globally (~/.gemini/config & ~/.claude)"
      exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

sync_skill_bundle() {
  local skills_dest="$1"
  mkdir -p "$skills_dest"
  for skill_path in "${CORE_SKILLS}"/*; do
    [[ -d "$skill_path" ]] || continue
    local skill_name
    skill_name="$(basename "$skill_path")"
    rm -rf "${skills_dest}/${skill_name}"
    cp -R "$skill_path" "${skills_dest}/${skill_name}"
    # Bundle core/agents and core/playbooks inside agent-team skill so it stays self-contained anywhere it is installed
    if [[ "$skill_name" == "agent-team" ]]; then
      rm -rf "${skills_dest}/${skill_name}/agents"
      mkdir -p "${skills_dest}/${skill_name}/agents"
      cp -R "${CORE_AGENTS}/." "${skills_dest}/${skill_name}/agents/"

      if [[ -d "$CORE_PLAYBOOKS" ]]; then
        rm -rf "${skills_dest}/${skill_name}/playbooks"
        mkdir -p "${skills_dest}/${skill_name}/playbooks"
        cp -R "${CORE_PLAYBOOKS}/." "${skills_dest}/${skill_name}/playbooks/"
      fi
    fi
    echo "Synced skill -> ${skills_dest}/${skill_name}"
  done
}

sync_claude_agents() {
  local agents_dest="$1"
  # Non-destructive sync: only copy/overwrite managed agent files so unrelated user agents are preserved.
  mkdir -p "$agents_dest"
  for agent_file in "${CORE_AGENTS}"/*; do
    [[ -f "$agent_file" ]] || continue
    local agent_name
    agent_name="$(basename "$agent_file")"
    cp -f "$agent_file" "${agents_dest}/${agent_name}"
    echo "Synced agent -> ${agents_dest}/${agent_name}"
  done
}

sync_core_hooks() {
  local hooks_dest="$1"
  mkdir -p "$hooks_dest"
  if [[ -d "$CORE_HOOKS" ]]; then
    for hook_file in "${CORE_HOOKS}"/*.js; do
      [[ -f "$hook_file" ]] || continue
      local hook_name
      hook_name="$(basename "$hook_file")"
      cp -f "$hook_file" "${hooks_dest}/${hook_name}"
      chmod +x "${hooks_dest}/${hook_name}" 2>/dev/null || true
      echo "Synced core hook -> ${hooks_dest}/${hook_name}"
    done
  fi
}

copy_if_missing() {
  local src="$1"
  local dest="$2"
  local hint="${3:-merge manually if needed}"
  if [[ ! -f "$dest" ]]; then
    cp "$src" "$dest"
    echo "Copied -> ${dest}"
  else
    echo "Skipped ${dest} (already exists; ${hint})"
  fi
}

merge_antigravity_hooks_config() {
  local src="$1" dest="$2" key="agent-team-git-and-secrets-guard"
  mkdir -p "$(dirname "$dest")"
  if [[ ! -f "$dest" ]]; then cp "$src" "$dest"; echo "Copied -> ${dest}"; return; fi
  if ! command -v node >/dev/null 2>&1; then
    echo "Skipped ${dest} (already exists and 'node' is unavailable; merge '${key}' manually)"
    return
  fi
  local node_src="$src" node_dest="$dest"
  if command -v cygpath >/dev/null 2>&1; then
    node_src="$(cygpath -w "$src")"; node_dest="$(cygpath -w "$dest")"
  fi
  node -e '
    const fs = require("fs");
    const [srcPath, destPath, key] = process.argv.slice(1);
    const src = JSON.parse(fs.readFileSync(srcPath, "utf8"));
    let dest;
    try { dest = JSON.parse(fs.readFileSync(destPath, "utf8")); }
    catch (e) { console.error("Warning: invalid JSON in " + destPath + " (" + e.message + "); skipping merge."); process.exit(0); }
    if (!dest || typeof dest !== "object" || Array.isArray(dest)) {
      console.error("Warning: " + destPath + " is not a JSON object; skipping merge."); process.exit(0);
    }
    dest[key] = src[key];
    fs.writeFileSync(destPath, JSON.stringify(dest, null, 2) + "\n", "utf8");
    console.log("Merged " + key + " -> " + destPath);
  ' "$node_src" "$node_dest" "$key"
}

sync_global_antigravity_rules() {
  local rules_dest="$1" core_rule="$1/agent-team-core.md"
  mkdir -p "$rules_dest"
  {
    printf '%s\n' '---' 'trigger: always_on' \
      'description: "Shared core rules: auto-route non-trivial tasks to the agent-team skill and enforce the non-negotiable engineering, secrets, and Git safety floor."' \
      '---' ''
    cat "$AGENTS_MD"
  } > "$core_rule"
  echo "Generated global rule -> ${core_rule}"
  if [[ -f "${ANTIGRAVITY_RULES}/git-safety.md" ]]; then
    cp -f "${ANTIGRAVITY_RULES}/git-safety.md" "${rules_dest}/git-safety.md"
    echo "Synced global rule -> ${rules_dest}/git-safety.md"
  fi
}

if [[ "$MODE" == "global" ]]; then
  # Antigravity global discovery root is ~/.gemini/config
  sync_skill_bundle "$HOME/.gemini/config/skills"
  sync_skill_bundle "$HOME/.claude/skills"
  sync_claude_agents "$HOME/.claude/agents"

  sync_core_hooks "$HOME/.gemini/config/hooks"
  if [[ -f "${ANTIGRAVITY_HOOKS}/pre-tool-use.js" ]]; then
    cp -f "${ANTIGRAVITY_HOOKS}/pre-tool-use.js" "$HOME/.gemini/config/hooks/pre-tool-use.js"
    chmod +x "$HOME/.gemini/config/hooks/pre-tool-use.js" 2>/dev/null || true
    echo "Synced hook -> $HOME/.gemini/config/hooks/pre-tool-use.js"
  fi
  merge_antigravity_hooks_config "$ANTIGRAVITY_HOOKS_CONFIG" "$HOME/.gemini/config/hooks.json"
  sync_global_antigravity_rules "$HOME/.gemini/config/rules"
else
  sync_skill_bundle "${TARGET_DIR}/.agents/skills"
  sync_skill_bundle "${TARGET_DIR}/.claude/skills"
  sync_claude_agents "${TARGET_DIR}/.claude/agents"

  if [[ "$MODE" == "project" ]]; then
    mkdir -p "${TARGET_DIR}/.agents/rules" "${TARGET_DIR}/.agents/hooks" "${TARGET_DIR}/.claude/hooks"
    cp -R "${ANTIGRAVITY_RULES}/." "${TARGET_DIR}/.agents/rules/"
    cp -R "${ANTIGRAVITY_HOOKS}/." "${TARGET_DIR}/.agents/hooks/"
    cp -R "${CLAUDE_HOOKS}/." "${TARGET_DIR}/.claude/hooks/"
    sync_core_hooks "${TARGET_DIR}/.agents/hooks"
    sync_core_hooks "${TARGET_DIR}/.claude/hooks"
    chmod +x "${TARGET_DIR}/.claude/hooks/"*.sh "${TARGET_DIR}/.claude/hooks/"*.js "${TARGET_DIR}/.agents/hooks/"*.js 2>/dev/null || true

    copy_if_missing "$ANTIGRAVITY_HOOKS_CONFIG" "${TARGET_DIR}/.agents/hooks.json" "merge hooks manually if needed"
    copy_if_missing "$CLAUDE_SETTINGS" "${TARGET_DIR}/.claude/settings.json" "merge hooks manually if needed"
    copy_if_missing "$AGENTS_MD" "${TARGET_DIR}/AGENTS.md" "merge agent-team routing rules manually if needed"
    copy_if_missing "$CLAUDE_MD" "${TARGET_DIR}/CLAUDE.md" "merge Claude adapter notes manually if needed"

    echo "Synced rules, hooks, and adapter files into ${TARGET_DIR}"
  else
    sync_core_hooks "${TARGET_DIR}/.agents/hooks"
    sync_core_hooks "${TARGET_DIR}/.claude/hooks"
  fi
fi

echo "Done. Antigravity (.agents) and Claude Code (.claude) are in sync with core/."
