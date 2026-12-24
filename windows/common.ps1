# Shared by the install and update scripts. Plain ASCII, so older PowerShell versions read it correctly.
$ErrorActionPreference = 'Stop'
$Root   = Join-Path $env:LOCALAPPDATA 'GuitarLessons'
$App    = Join-Path $Root 'app'
$Data   = Join-Path $Root 'data'
$Venv   = Join-Path $Root 'venv'
$Python = Join-Path $Venv 'Scripts\python.exe'
$Url    = 'http://127.0.0.1:47821'

# Runs a program and stops the script if it fails.
function Invoke-Step([string]$What, [string]$Program, [string[]]$Arguments) {
    Write-Host "$What..."
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$What didn't work." }
}

function Test-AppRunning {
    try { return (Invoke-RestMethod "$Url/api/health" -TimeoutSec 3).app -eq 'guitar-lessons' }
    catch { return $false }
}

function Stop-App {
    if (-not (Test-AppRunning)) { return }
    Invoke-RestMethod "$Url/api/quit" -Method Post -Headers @{ 'X-Guitar-App' = '1' } | Out-Null
    foreach ($i in 1..40) {
        if (-not (Test-AppRunning)) { Start-Sleep -Milliseconds 500; return }
        Start-Sleep -Milliseconds 250
    }
    throw "The app didn't close. Restart the computer and try again."
}

# Also ends a copy that is stuck and doesn't answer.
function Stop-AppForSure {
    try { Stop-App } catch { }
    Get-CimInstance Win32_Process |
        Where-Object { $_.CommandLine -match '-m guitar_lessons (serve|launch)' } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 500
}

# An exact copy of the database files, in place of what is there. The app must be closed.
function Copy-Database([string]$From, [string]$To) {
    New-Item -ItemType Directory -Force $To | Out-Null
    Get-ChildItem $To -Filter 'data.db*' -File | Remove-Item -Force
    Get-ChildItem $From -Filter 'data.db*' -File | Copy-Item -Destination $To
}

function Start-App {
    $pythonw = Join-Path $Venv 'Scripts\pythonw.exe'
    Start-Process $pythonw -ArgumentList '-m', 'guitar_lessons', 'launch' -WorkingDirectory $Root
    foreach ($i in 1..160) {
        if (Test-AppRunning) { return $true }
        Start-Sleep -Milliseconds 250
    }
    return $false
}

function Install-Server {
    $server = Join-Path $App 'server'
    Invoke-Step 'Installing the parts the app needs' $Python @('-m', 'pip', 'install', '--quiet',
        '--disable-pip-version-check', '-r', (Join-Path $server 'requirements.lock'), 'setuptools>=80')
    Invoke-Step 'Installing the app' $Python @('-m', 'pip', 'install', '--quiet',
        '--disable-pip-version-check', '--no-deps', '--no-build-isolation', '-e', $server)
}
