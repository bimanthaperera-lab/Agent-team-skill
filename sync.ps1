param(
    [switch]$Global,
    [string]$ProjectPath = ""
)

$ErrorActionPreference = "Stop"

$ScriptDir = $PSScriptRoot
$CoreAgents = Join-Path $ScriptDir "core\agents"
$CorePlaybooks = Join-Path $ScriptDir "core\playbooks"
$CoreSkills = Join-Path $ScriptDir "core\skills"
$AntigravityRules = Join-Path $ScriptDir ".agents\rules"
$AntigravityHooks = Join-Path $ScriptDir ".agents\hooks"
$AntigravityHooksConfig = Join-Path $ScriptDir ".agents\hooks.json"
$ClaudeHooks = Join-Path $ScriptDir ".claude\hooks"
$ClaudeSettings = Join-Path $ScriptDir ".claude\settings.json"
$AgentsMd = Join-Path $ScriptDir "AGENTS.md"
$ClaudeMd = Join-Path $ScriptDir "CLAUDE.md"

function Sync-SkillBundle {
    param([string]$SkillsDest)
    if (-not (Test-Path $SkillsDest)) {
        New-Item -ItemType Directory -Path $SkillsDest -Force | Out-Null
    }
    Get-ChildItem -Path $CoreSkills -Directory | ForEach-Object {
        $SkillName = $_.Name
        $DestSkill = Join-Path $SkillsDest $SkillName
        if (Test-Path $DestSkill) {
            Remove-Item -Recurse -Force $DestSkill
        }
        Copy-Item -Recurse -Force $_.FullName $DestSkill
        if ($SkillName -eq "agent-team") {
            $BundledAgents = Join-Path $DestSkill "agents"
            if (Test-Path $BundledAgents) {
                Remove-Item -Recurse -Force $BundledAgents
            }
            Copy-Item -Recurse -Force $CoreAgents $BundledAgents

            if (Test-Path $CorePlaybooks) {
                $BundledPlaybooks = Join-Path $DestSkill "playbooks"
                if (Test-Path $BundledPlaybooks) {
                    Remove-Item -Recurse -Force $BundledPlaybooks
                }
                Copy-Item -Recurse -Force $CorePlaybooks $BundledPlaybooks
            }
        }
        Write-Host "Synced skill -> $DestSkill"
    }
}

function Sync-ClaudeAgents {
    param([string]$AgentsDest)
    # Non-destructive sync: only copy/overwrite managed agent files so unrelated user agents are preserved.
    if (-not (Test-Path $AgentsDest)) {
        New-Item -ItemType Directory -Path $AgentsDest -Force | Out-Null
    }
    Get-ChildItem -Path $CoreAgents -File | ForEach-Object {
        $DestFile = Join-Path $AgentsDest $_.Name
        Copy-Item -Force $_.FullName $DestFile
        Write-Host "Synced agent -> $DestFile"
    }
}

function Copy-IfMissing {
    param(
        [string]$SourcePath,
        [string]$DestPath,
        [string]$MergeHint = "merge manually if needed"
    )
    if (-not (Test-Path $DestPath)) {
        Copy-Item -Force $SourcePath $DestPath
        Write-Host "Copied -> $DestPath"
    } else {
        Write-Host "Skipped $DestPath (already exists; $MergeHint)"
    }
}

if ($Global) {
    # Antigravity global discovery root is ~/.gemini/config/skills
    Sync-SkillBundle (Join-Path $HOME ".gemini\config\skills")
    Sync-SkillBundle (Join-Path $HOME ".claude\skills")
    Sync-ClaudeAgents (Join-Path $HOME ".claude\agents")
} elseif ($ProjectPath -ne "") {
    Sync-SkillBundle (Join-Path $ProjectPath ".agents\skills")
    Sync-SkillBundle (Join-Path $ProjectPath ".claude\skills")
    Sync-ClaudeAgents (Join-Path $ProjectPath ".claude\agents")

    $DestRules = Join-Path $ProjectPath ".agents\rules"
    $DestAgyHooks = Join-Path $ProjectPath ".agents\hooks"
    $DestClaudeHooks = Join-Path $ProjectPath ".claude\hooks"
    New-Item -ItemType Directory -Path $DestRules -Force | Out-Null
    New-Item -ItemType Directory -Path $DestAgyHooks -Force | Out-Null
    New-Item -ItemType Directory -Path $DestClaudeHooks -Force | Out-Null

    Copy-Item -Recurse -Force (Join-Path $AntigravityRules "*") $DestRules
    Copy-Item -Recurse -Force (Join-Path $AntigravityHooks "*") $DestAgyHooks
    Copy-Item -Recurse -Force (Join-Path $ClaudeHooks "*") $DestClaudeHooks

    Copy-IfMissing $AntigravityHooksConfig (Join-Path $ProjectPath ".agents\hooks.json") "merge hooks manually if needed"
    Copy-IfMissing $ClaudeSettings (Join-Path $ProjectPath ".claude\settings.json") "merge hooks manually if needed"
    Copy-IfMissing $AgentsMd (Join-Path $ProjectPath "AGENTS.md") "merge agent-team routing rules manually if needed"
    Copy-IfMissing $ClaudeMd (Join-Path $ProjectPath "CLAUDE.md") "merge Claude adapter notes manually if needed"

    Write-Host "Synced rules, hooks, and adapter files into $ProjectPath"
} else {
    Sync-SkillBundle (Join-Path $ScriptDir ".agents\skills")
    Sync-SkillBundle (Join-Path $ScriptDir ".claude\skills")
    Sync-ClaudeAgents (Join-Path $ScriptDir ".claude\agents")
}

Write-Host "Done. Antigravity (.agents) and Claude Code (.claude) are in sync with core/."
