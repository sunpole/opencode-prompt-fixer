#requires -Version 5.1
<#
.SYNOPSIS
Installs (or removes) the Prompt Fixer plugin for OpenCode V2 / OpenCode Desktop into the current user's OpenCode config folder.

.DESCRIPTION
Copies the plugin package into:
  $XDG_CONFIG_HOME/opencode/plugins/opencode-prompt-fixer   (or %USERPROFILE%\.config\opencode\plugins\opencode-prompt-fixer)
together with its runtime npm dependencies (nspell, dictionary-ru, dictionary-en, is-buffer) from node_modules.
Run `npm install` in the repository first (or install the published package with `opencode plugin add opencode-prompt-fixer`).
No network calls are made by this script.

.PARAMETER Uninstall
Removes the installed plugin folder instead of installing it (moves nothing else).

.EXAMPLE
./scripts/install.ps1
./scripts/install.ps1 -Uninstall
#>
[CmdletBinding()]
param(
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$pluginId = 'opencode-prompt-fixer'
$root = Split-Path -Parent $PSScriptRoot
$configBase = if ($env:XDG_CONFIG_HOME) { $env:XDG_CONFIG_HOME } else { Join-Path $HOME '.config' }
$dest = Join-Path $configBase "opencode\plugins\$pluginId"

if ($Uninstall) {
    if (Test-Path -LiteralPath $dest) {
        Remove-Item -LiteralPath $dest -Recurse -Force
        Write-Host "Removed $pluginId from $dest"
    }
    else {
        Write-Host "$pluginId is not installed in $dest"
    }
    exit 0
}

if (-not (Test-Path -LiteralPath (Join-Path $root 'package.json')) -or
    -not (Test-Path -LiteralPath (Join-Path $root 'src\index.ts'))) {
    throw "package.json / src\index.ts were not found next to this script. Run the script from a repository checkout."
}
foreach ($dep in @('nspell', 'dictionary-ru', 'dictionary-en', 'is-buffer')) {
    if (-not (Test-Path -LiteralPath (Join-Path $root "node_modules\$dep"))) {
        throw "node_modules\$dep not found. Run 'npm install' in the repository first (dependencies are needed at runtime)."
    }
}

if (Test-Path -LiteralPath $dest) {
    Remove-Item -LiteralPath $dest -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $dest | Out-Null

foreach ($dir in @('src', 'gui', 'data')) {
    if (Test-Path -LiteralPath (Join-Path $root $dir)) {
        Copy-Item -LiteralPath (Join-Path $root $dir) -Destination (Join-Path $dest $dir) -Recurse -Force
    }
}
foreach ($extra in @('package.json', 'README.md', 'CHANGELOG.md', 'LICENSE', 'CREDITS.md')) {
    $src = Join-Path $root $extra
    if (Test-Path -LiteralPath $src) {
        Copy-Item -LiteralPath $src -Destination (Join-Path $dest $extra) -Force
    }
}
$nm = Join-Path $dest 'node_modules'
New-Item -ItemType Directory -Force -Path $nm | Out-Null
foreach ($dep in @('nspell', 'dictionary-ru', 'dictionary-en', 'is-buffer')) {
    Copy-Item -LiteralPath (Join-Path $root "node_modules\$dep") -Destination (Join-Path $nm $dep) -Recurse -Force
}

Write-Host "Installed Prompt Fixer to $dest"
Write-Host "Next: open (or reload) OpenCode. The plugin is discovered automatically from the plugins folder."
Write-Host "In OpenCode Desktop approve the Prompt Fixer GUI part when asked (capability server-rpc)."
Write-Host "Check 'opencode plugin list' for 'u-prompt-fixer'. Remove with: ./scripts/install.ps1 -Uninstall"
