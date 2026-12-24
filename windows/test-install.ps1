# Run by the automated Windows checks: installs, opens, updates and repairs the app for real.
param([string]$Checkout)
$ErrorActionPreference = 'Stop'
function Assert([bool]$Ok, [string]$What) { if (-not $Ok) { throw "FAILED: $What" } else { Write-Host "ok: $What" } }
function Servers { @(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*guitar_lessons serve*' -and $_.ExecutablePath -notlike '*\venv\*' }) }

# A stand-in for GitHub, with a branch the update can pull from
$origin = Join-Path $env:RUNNER_TEMP 'origin'
git clone --quiet $Checkout $origin
git -C $origin checkout --quiet -B main
git -C $origin config user.email test@example.com
git -C $origin config user.name Test

$install = Join-Path $Checkout 'windows\install.ps1'
powershell -NoProfile -ExecutionPolicy Bypass -File $install -Source $origin -SkipWinget -NoPause
Assert ($LASTEXITCODE -eq 0) 'install'
. (Join-Path $Checkout 'windows\common.ps1')

$desktop = [Environment]::GetFolderPath('Desktop')
$link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desktop 'Guitar Lessons.lnk'))
Assert (Test-Path $link.TargetPath) 'the desktop icon points at a real program'
function Open-Icon { Start-Process $link.TargetPath -ArgumentList $link.Arguments -WorkingDirectory $link.WorkingDirectory }
function Wait-Running { foreach ($i in 1..100) { if (Test-AppRunning) { return $true }; Start-Sleep -Milliseconds 250 }; return $false }

Open-Icon
Assert (Wait-Running) 'the icon starts the app'
Open-Icon
Start-Sleep 3
Assert ((Servers).Count -eq 1) "a second click doesn't start a second server"
Assert ((Invoke-WebRequest $Url -UseBasicParsing).Content -like '*Guitar Lessons*') 'the screens load'

$keep = Join-Path $Data 'keep-me.txt'
Set-Content $keep 'x'
powershell -NoProfile -ExecutionPolicy Bypass -File $install -Source $origin -SkipWinget -NoPause
Assert ($LASTEXITCODE -eq 0) 'installing again'
Assert (Test-Path $keep) 'installing again keeps the data'

$update = Join-Path $App 'windows\update.ps1'
Set-Content (Join-Path $origin 'new-file.txt') 'x'
git -C $origin add . ; git -C $origin commit --quiet -m 'A good update'
powershell -NoProfile -ExecutionPolicy Bypass -File $update -NoPause
Assert ($LASTEXITCODE -eq 0) 'update'
Assert (Test-Path (Join-Path $App 'new-file.txt')) 'the update arrived'
Assert (Test-AppRunning) 'the app is open after the update'

$good = git -C $App rev-parse HEAD
Add-Content (Join-Path $origin 'server\guitar_lessons\app.py') 'raise RuntimeError("broken on purpose")'
git -C $origin commit --quiet -am 'A broken update'
powershell -NoProfile -ExecutionPolicy Bypass -File $update -NoPause
Assert ($LASTEXITCODE -eq 1) 'a broken update is reported'
Assert ((git -C $App rev-parse HEAD) -eq $good) 'and undone'
Assert (Test-AppRunning) 'and the working version is open'
Assert (Test-Path $keep) 'and the data is still there'

# Worse: a version that passes its check, upgrades the real data and then doesn't start
git -C $origin reset --hard --quiet HEAD~1
$db = Join-Path $origin 'server\guitar_lessons\db.py'
(Get-Content $db -Raw).Replace('SCHEMA_VERSION = len(MIGRATIONS)', "MIGRATIONS.append('CREATE TABLE extra(x);')`nSCHEMA_VERSION = len(MIGRATIONS)") | Set-Content $db -NoNewline
$main = Join-Path $origin 'server\guitar_lessons\__main__.py'
(Get-Content $main -Raw).Replace('    server.run()', '    raise RuntimeError("broken on purpose")') | Set-Content $main -NoNewline
git -C $origin commit --quiet -am 'An update that breaks after changing the data'
powershell -NoProfile -ExecutionPolicy Bypass -File $update -NoPause
Assert ($LASTEXITCODE -eq 1) 'an update that breaks late is reported'
Assert ((git -C $App rev-parse HEAD) -eq $good) 'and undone too'
Assert (Test-AppRunning) 'and the old version can still read the data'

# The installer repairs a damaged app folder
Stop-App
Remove-Item (Join-Path $App '.git') -Recurse -Force
git -C $origin reset --hard --quiet $good
powershell -NoProfile -ExecutionPolicy Bypass -File $install -Source $origin -SkipWinget -NoPause
Assert ($LASTEXITCODE -eq 0) 'installing over a damaged app'
Assert (Test-Path $keep) 'and the data is still there'
Assert (Start-App) 'and the app opens'
Stop-App
Assert (-not (Test-AppRunning)) 'quit'
