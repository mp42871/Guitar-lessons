# Gets the newest version. If anything goes wrong, it goes back to the version that worked.
param([switch]$NoPause)
. (Join-Path $PSScriptRoot 'common.ps1')
$git = @('-C', $App)
$kept = Join-Path $Root 'data-before-update'
$before = $null
$started = $false
try {
    $before = (& git @git rev-parse HEAD)
    if ($LASTEXITCODE -ne 0) { throw "The app's folder is damaged. Run the installer again." }
    try { Invoke-Step 'Saving a backup' $Python @('-m', 'guitar_lessons', 'backup') }
    catch { Write-Host "That didn't work, but the update keeps its own copy of the data. Carrying on..." }
    Stop-App
    Copy-Database $Data $kept
    Invoke-Step 'Getting the newest version' 'git' ($git + @('pull', '--ff-only'))
    Install-Server
    # Tried on a copy of the data, so most bad versions never touch the real data
    Invoke-Step 'Checking the new version' $Python @('-m', 'guitar_lessons', 'check')
    & (Join-Path $App 'windows\make-shortcuts.ps1')
    $started = $true
    if (-not (Start-App)) { throw "The new version didn't start." }
    Write-Host 'Guitar Lessons is up to date.' -ForegroundColor Green
    $code = 0
} catch {
    Write-Host "Not updated: $($_.Exception.Message)" -ForegroundColor Red
    $code = 1
    try {
        if ($started) {
            # The new version may have changed the data in a way the old one can't read
            Stop-AppForSure
            Copy-Database $kept $Data
        }
        if ($before) {
            Invoke-Step 'Going back to the version you had' 'git' ($git + @('reset', '--hard', '--quiet', $before))
            Install-Server
        }
        if (Start-App) { Write-Host 'The version you had is running again. Nothing was lost.' }
        else { throw 'It did not start.' }
    } catch {
        Write-Host "The app isn't running. Run the installer again. Your data is safe in $Data." -ForegroundColor Red
    }
}
if (-not $NoPause) { Read-Host 'Press Enter to close this window' | Out-Null }
exit $code
