#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CORE_AGENTS="${SCRIPT_DIR}/core/agents"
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
    --global)
      MODE="global"
      shift
      ;;
    --project)
      MODE="project"
      if [[ $# -lt 2 ]]; then
        echo "Error: --project requires a directory path" >&2
        exit 1
      fi
      TARGET_DIR="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage:"
      echo "  ./sync.sh                      Sync core/ into this repo's .claude/ & .agents/"
      echo "  ./sync.sh --project <path>     Install adapters, skills, agents, rules & hooks into a target project"
      echo "  ./sync.sh --global             Install skills (~/.gemini/config/skills & ~/.claude/skills) and agents (~/.claude/agents) globally"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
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

if [[ "$MODE" == "global" ]]; then
  # Antigravity global discovery root is ~/.gemini/config/skills
  sync_skill_bundle "$HOME/.gemini/config/skills"
  sync_skill_bundle "$HOME/.claude/skills"
  sync_claude_agents "$HOME/.claude/agents"
else
  sync_skill_bundle "${TARGET_DIR}/.agents/skills"
  sync_skill_bundle "${TARGET_DIR}/.claude/skills"
  sync_claude_agents "${TARGET_DIR}/.claude/agents"

  if [[ "$MODE" == "project" ]]; then
    mkdir -p "${TARGET_DIR}/.agents/rules" "${TARGET_DIR}/.agents/hooks" "${TARGET_DIR}/.claude/hooks"
    cp -R "${ANTIGRAVITY_RULES}/." "${TARGET_DIR}/.agents/rules/"
    cp -R "${ANTIGRAVITY_HOOKS}/." "${TARGET_DIR}/.agents/hooks/"
    cp -R "${CLAUDE_HOOKS}/." "${TARGET_DIR}/.claude/hooks/"
    chmod +x "${TARGET_DIR}/.claude/hooks/"*.sh "${TARGET_DIR}/.agents/hooks/"*.js 2>/dev/null || true

    copy_if_missing "$ANTIGRAVITY_HOOKS_CONFIG" "${TARGET_DIR}/.agents/hooks.json" "merge hooks manually if needed"
    copy_if_missing "$CLAUDE_SETTINGS" "${TARGET_DIR}/.claude/settings.json" "merge hooks manually if needed"
    copy_if_missing "$AGENTS_MD" "${TARGET_DIR}/AGENTS.md" "merge agent-team routing rules manually if needed"
    copy_if_missing "$CLAUDE_MD" "${TARGET_DIR}/CLAUDE.md" "merge Claude adapter notes manually if needed"

    echo "Synced rules, hooks, and adapter files into ${TARGET_DIR}"
  fi
fi

echo "Done. Antigravity (.agents) and Claude Code (.claude) are in sync with core/."
