[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$envFile = Join-Path (Split-Path -Parent $PSScriptRoot) '.env'
if (-not (Test-Path -LiteralPath $envFile -PathType Leaf)) {
    throw "Local environment file not found: $envFile. Copy .env.example to .env first."
}

$allowedNames = @(
    'ATLASSIAN_SITE_URL',
    'ATLASSIAN_EMAIL',
    'ATLASSIAN_API_TOKEN',
    'GH_TOKEN'
)
$seenNames = @{}
$lineNumber = 0

foreach ($line in Get-Content -LiteralPath $envFile) {
    $lineNumber++
    $trimmedLine = $line.Trim()
    if (-not $trimmedLine -or $trimmedLine.StartsWith('#')) {
        continue
    }

    $separator = $line.IndexOf('=')
    if ($separator -lt 1) {
        throw "Invalid .env entry on line $lineNumber; expected NAME=value."
    }

    $name = $line.Substring(0, $separator).Trim()
    if ($allowedNames -notcontains $name) {
        throw "Unsupported .env key on line ${lineNumber}: $name"
    }
    if ($seenNames.ContainsKey($name)) {
        throw "Duplicate .env key on line ${lineNumber}: $name"
    }
    $seenNames[$name] = $true

    $value = $line.Substring($separator + 1).Trim()
    if ($value.Length -ge 2 -and $value.StartsWith('"') -and $value.EndsWith('"')) {
        $value = $value.Substring(1, $value.Length - 2)
    }
    if ($value) {
        [Environment]::SetEnvironmentVariable($name, $value, 'Process')
        Write-Output "Loaded $name"
    }
}
