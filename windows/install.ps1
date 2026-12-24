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
    $usual = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python313\python.exe'
    foreach ($try in @(@('py', '-3.13'), @('python'), @($usual))) {
        if (-not (Get-Command $try[0] -ErrorAction SilentlyContinue)) { continue }
        $rest = @($try | Select-Object -Skip 1)
        $found = & $try[0] @rest -c "import sys; print(sys.executable if sys.version_info[:2] == (3, 13) else '')"
        # Python from the Microsoft Store secretly puts files somewhere else, so the app wouldn't find them
        if ($LASTEXITCODE -eq 0 -and $found -and $found -notlike '*\WindowsApps\*') { return $found }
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

    if (Test-Path (Join-Path $app 'windows\common.ps1')) {
        . (Join-Path $app 'windows\common.ps1')
        Stop-App
    }
    if (Test-Path $app) {
        # Installed before: get the newest version. If the folder is damaged, put it aside and start again.
        Write-Host 'Getting the newest version...'
        $ready = $false
        if (Test-Path (Join-Path $app '.git')) {
            git -C $app fetch --quiet origin
            if ($LASTEXITCODE -eq 0) {
                git -C $app reset --hard --quiet '@{upstream}'
                $ready = $LASTEXITCODE -eq 0
            }
        }
        if (-not $ready) { Rename-Item $app ('app-old-' + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
    }
    if (-not (Test-Path $app)) {
        Write-Host 'Getting the app. If a GitHub sign-in window opens, sign in there...'
        git clone $Source $app
        if ($LASTEXITCODE -ne 0) { throw "The app couldn't be downloaded. Check the GitHub sign-in and try again." }
    }

    . (Join-Path $app 'windows\common.ps1')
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
