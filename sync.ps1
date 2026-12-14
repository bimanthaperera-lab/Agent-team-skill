param(
    [switch]$Global,
    [string]$ProjectPath = ""
)

$ErrorActionPreference = "Stop"

$ScriptDir = $PSScriptRoot
$CoreAgents = Join-Path $ScriptDir "core\agents"
$CoreHooks = Join-Path $ScriptDir "core\hooks"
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

function Sync-CoreHooks {
    param([string]$HooksDest)
    if (-not (Test-Path $HooksDest)) { New-Item -ItemType Directory -Path $HooksDest -Force | Out-Null }
    if (Test-Path $CoreHooks) {
        Get-ChildItem -Path $CoreHooks -Filter "*.js" -File | ForEach-Object {
            $DestFile = Join-Path $HooksDest $_.Name
            Copy-Item -Force $_.FullName $DestFile
            Write-Host "Synced core hook -> $DestFile"
        }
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

function Merge-AntigravityHooksConfig {
    param([string]$SourcePath, [string]$DestPath)
    $HookKey = "agent-team-git-and-secrets-guard"
    $ParentDir = Split-Path -Parent $DestPath
    if (-not (Test-Path $ParentDir)) { New-Item -ItemType Directory -Path $ParentDir -Force | Out-Null }
    if (-not (Test-Path $DestPath)) {
        Copy-Item -Force $SourcePath $DestPath
        Write-Host "Copied -> $DestPath"
        return
    }
    try {
        $SrcObj = Get-Content -Raw -Encoding UTF8 $SourcePath | ConvertFrom-Json
        $DestObj = Get-Content -Raw -Encoding UTF8 $DestPath | ConvertFrom-Json
    } catch {
        Write-Warning "Could not parse existing $DestPath ($($_.Exception.Message)); skipping merge."
        return
    }
    if ($null -eq $DestObj -or $DestObj -is [System.Array] -or $DestObj -isnot [PSCustomObject]) {
        Write-Warning "$DestPath is not a JSON object; skipping merge."
        return
    }
    if ($DestObj.PSObject.Properties.Match($HookKey).Count -gt 0) {
        $DestObj.$HookKey = $SrcObj.$HookKey
    } else {
        $DestObj | Add-Member -MemberType NoteProperty -Name $HookKey -Value $SrcObj.$HookKey
    }
    $JsonText = (($DestObj | ConvertTo-Json -Depth 20) -replace "`r`n", "`n") + "`n"
    [System.IO.File]::WriteAllText($DestPath, $JsonText, [System.Text.UTF8Encoding]::new($false))
    Write-Host "Merged $HookKey -> $DestPath"
}

function Sync-GlobalAntigravityRules {
    param([string]$RulesDest)
    if (-not (Test-Path $RulesDest)) { New-Item -ItemType Directory -Path $RulesDest -Force | Out-Null }
    $Frontmatter = @(
        '---'
        'trigger: always_on'
        'description: "Shared core rules: auto-route non-trivial tasks to the agent-team skill and enforce the non-negotiable engineering, secrets, and Git safety floor."'
        '---'
    ) -join "`n"
    $AgentsBody = ([System.IO.File]::ReadAllText($AgentsMd, [System.Text.Encoding]::UTF8)) -replace "`r`n", "`n"
    $CoreRulePath = Join-Path $RulesDest "agent-team-core.md"
    [System.IO.File]::WriteAllText($CoreRulePath, "$Frontmatter`n`n$AgentsBody", [System.Text.UTF8Encoding]::new($false))
    Write-Host "Generated global rule -> $CoreRulePath"

    $GitSafetySrc = Join-Path $AntigravityRules "git-safety.md"
    if (Test-Path $GitSafetySrc) {
        $GitSafetyDest = Join-Path $RulesDest "git-safety.md"
        Copy-Item -Force $GitSafetySrc $GitSafetyDest
        Write-Host "Synced global rule -> $GitSafetyDest"
    }
}

if ($Global) {
    # Antigravity global discovery root is ~/.gemini/config
    Sync-SkillBundle (Join-Path $HOME ".gemini\config\skills")
    Sync-SkillBundle (Join-Path $HOME ".claude\skills")
    Sync-ClaudeAgents (Join-Path $HOME ".claude\agents")

    $GlobalAgyHooks = Join-Path $HOME ".gemini\config\hooks"
    Sync-CoreHooks $GlobalAgyHooks
    $AgyPreToolUse = Join-Path $AntigravityHooks "pre-tool-use.js"
    if (Test-Path $AgyPreToolUse) {
        $DestPreToolUse = Join-Path $GlobalAgyHooks "pre-tool-use.js"
        Copy-Item -Force $AgyPreToolUse $DestPreToolUse
        Write-Host "Synced hook -> $DestPreToolUse"
    }
    Merge-AntigravityHooksConfig $AntigravityHooksConfig (Join-Path $HOME ".gemini\config\hooks.json")
    Sync-GlobalAntigravityRules (Join-Path $HOME ".gemini\config\rules")
} elseif ($ProjectPath -ne "") {
    Sync-SkillBundle (Join-Path $ProjectPath ".agents\skills")
    Sync-SkillBundle (Join-Path $ProjectPath ".claude\skills")
    Sync-ClaudeAgents (Join-Path $ProjectPath ".claude\agents")

    $DestRules = Join-Path $ProjectPath ".agents\rules"
    $DestAgyHooks = Join-Path $ProjectPath ".agents\hooks"
    $DestClaudeHooks = Join-Path $ProjectPath ".claude\hooks"
    New-Item -ItemType Directory -Path $DestRules, $DestAgyHooks, $DestClaudeHooks -Force | Out-Null

    Copy-Item -Recurse -Force (Join-Path $AntigravityRules "*") $DestRules
    Copy-Item -Recurse -Force (Join-Path $AntigravityHooks "*") $DestAgyHooks
    Copy-Item -Recurse -Force (Join-Path $ClaudeHooks "*") $DestClaudeHooks
    Sync-CoreHooks $DestAgyHooks
    Sync-CoreHooks $DestClaudeHooks

    Copy-IfMissing $AntigravityHooksConfig (Join-Path $ProjectPath ".agents\hooks.json") "merge hooks manually if needed"
    Copy-IfMissing $ClaudeSettings (Join-Path $ProjectPath ".claude\settings.json") "merge hooks manually if needed"
    Copy-IfMissing $AgentsMd (Join-Path $ProjectPath "AGENTS.md") "merge agent-team routing rules manually if needed"
    Copy-IfMissing $ClaudeMd (Join-Path $ProjectPath "CLAUDE.md") "merge Claude adapter notes manually if needed"

    Write-Host "Synced rules, hooks, and adapter files into $ProjectPath"
} else {
    Sync-SkillBundle (Join-Path $ScriptDir ".agents\skills")
    Sync-SkillBundle (Join-Path $ScriptDir ".claude\skills")
    Sync-ClaudeAgents (Join-Path $ScriptDir ".claude\agents")
    Sync-CoreHooks (Join-Path $ScriptDir ".agents\hooks")
    Sync-CoreHooks (Join-Path $ScriptDir ".claude\hooks")
}

Write-Host "Done. Antigravity (.agents) and Claude Code (.claude) are in sync with core/."
