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

function Start-App {
    $pythonw = Join-Path $Venv 'Scripts\pythonw.exe'
    Start-Process $pythonw -ArgumentList '-m', 'guitar_lessons', 'launch' -WorkingDirectory $Root
    foreach ($i in 1..100) {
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
