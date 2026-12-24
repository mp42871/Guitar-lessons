# Installs Guitar Lessons for this Windows user. It's safe to run again: that repairs the app
# and never touches the family's data.
param(
    [string]$Source = 'https://github.com/mp42871/Guitar-lessons.git',
    [switch]$SkipWinget,
    [switch]$NoPause
)
$ErrorActionPreference = 'Stop'

function Update-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
                [Environment]::GetEnvironmentVariable('Path', 'User')
}

function Install-Program([string]$Id, [string]$Name) {
    Write-Host "Installing $Name..."
    winget install --id $Id --exact --scope user --silent --accept-package-agreements --accept-source-agreements
    if ($LASTEXITCODE -ne 0) { throw "$Name couldn't be installed. Check the internet connection and try again." }
    Update-Path
}

function Find-Python {
    foreach ($try in @(@('py', '-3.13'), @('python'))) {
        if (-not (Get-Command $try[0] -ErrorAction SilentlyContinue)) { continue }
        $rest = @($try | Select-Object -Skip 1)
        $found = & $try[0] @rest -c "import sys; print(sys.executable if sys.version_info[:2] == (3, 13) else '')"
        if ($LASTEXITCODE -eq 0 -and $found) { return $found }
    }
    return $null
}

try {
    $root = Join-Path $env:LOCALAPPDATA 'GuitarLessons'
    $app  = Join-Path $root 'app'
    New-Item -ItemType Directory -Force $root | Out-Null

    $basePython = Find-Python
    if (-not $basePython -and -not $SkipWinget) {
        Install-Program 'Python.Python.3.13' 'Python'
        $basePython = Find-Python
    }
    if (-not $basePython) { throw 'Python 3.13 is missing.' }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        if ($SkipWinget) { throw 'Git is missing.' }
        Install-Program 'Git.Git' 'Git'
    }

    if (-not (Test-Path (Join-Path $app '.git'))) {
        Write-Host 'Getting the app. If a GitHub sign-in window opens, sign in there...'
        git clone $Source $app
        if ($LASTEXITCODE -ne 0) { throw "The app couldn't be downloaded. Check the GitHub sign-in and try again." }
    }

    . (Join-Path $app 'windows\common.ps1')
    Stop-App
    Invoke-Step 'Preparing Python' $basePython @('-m', 'venv', $Venv)
    Install-Server
    & (Join-Path $app 'windows\make-shortcuts.ps1')
    Write-Host ''
    Write-Host 'Guitar Lessons is installed. Open it from the icon on the desktop.' -ForegroundColor Green
    $code = 0
} catch {
    Write-Host ''
    Write-Host "Not installed: $($_.Exception.Message)" -ForegroundColor Red
    $code = 1
}
if (-not $NoPause) { Read-Host 'Press Enter to close this window' | Out-Null }
exit $code
