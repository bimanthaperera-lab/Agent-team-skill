param(
    [switch]$Global,
    [string]$ProjectPath = "",
    [switch]$Help
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    [Console]::Error.WriteLine("Error: Node.js ('node') is required to run sync.ps1. Install Node.js >= 18 and retry.")
    exit 1
}

$SyncScript = Join-Path $PSScriptRoot "scripts\sync.js"
$NodeArgs = @()

if ($Help) {
    $NodeArgs += "--help"
}
if ($Global) {
    $NodeArgs += "--global"
}
if ($ProjectPath -ne "") {
    $NodeArgs += "--project"
    $NodeArgs += $ProjectPath
}

& node $SyncScript @NodeArgs
exit $LASTEXITCODE
