. (Join-Path $PSScriptRoot 'common.ps1')
$shell = New-Object -ComObject WScript.Shell

function New-Shortcut([string]$Path, [string]$Target, [string]$Arguments, [string]$About) {
    $link = $shell.CreateShortcut($Path)
    $link.TargetPath = $Target
    $link.Arguments = $Arguments
    $link.WorkingDirectory = $Root
    $link.Description = $About
    $icon = Join-Path $PSScriptRoot 'icon.ico'
    if (Test-Path $icon) { $link.IconLocation = $icon }
    $link.Save()
}

# GetFolderPath finds the desktop even when OneDrive has moved it
$desktop = [Environment]::GetFolderPath('Desktop')
$menu = [Environment]::GetFolderPath('Programs')
$pythonw = Join-Path $Venv 'Scripts\pythonw.exe'
foreach ($folder in $desktop, $menu) {
    New-Shortcut (Join-Path $folder 'Guitar Lessons.lnk') $pythonw '-m guitar_lessons launch' 'Open Guitar Lessons'
}
$update = '-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $PSScriptRoot 'update.ps1') + '"'
New-Shortcut (Join-Path $menu 'Update Guitar Lessons.lnk') 'powershell.exe' $update 'Get the newest version of Guitar Lessons'
