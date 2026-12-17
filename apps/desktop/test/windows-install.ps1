# Run in a disposable Windows x64 profile only. This exercises the actual installer.
param([Parameter(Mandatory)][string]$Setup)
$ErrorActionPreference = 'Stop'
$Setup = (Resolve-Path -LiteralPath $Setup).Path
$homeDir = Join-Path $env:LOCALAPPDATA 'Programs\Commandary'
$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'Commandary.lnk'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Commandary'
$marker = [guid]::NewGuid().ToString()
if ((Test-Path $homeDir) -or (Test-Path $link) -or (Test-Path $key)) {
    throw 'Use a clean profile without Commandary or an existing shortcut.'
}

function Assert-SetupRefused {
    $setupProcess = Start-Process -FilePath $Setup -ArgumentList '/S' -Wait -PassThru
    if ($setupProcess.ExitCode -eq 0 -or (Test-Path $homeDir)) {
        throw 'Setup did not stop before writing files.'
    }
}

[IO.File]::WriteAllText($link, $marker)
Assert-SetupRefused
if ([IO.File]::ReadAllText($link) -ne $marker) { throw 'Existing link changed.' }
Remove-Item -LiteralPath $link

New-Item -Path $key | Out-Null
New-ItemProperty -Path $key -Name Probe -Value $marker | Out-Null
Assert-SetupRefused
if ((Get-ItemPropertyValue $key Probe) -ne $marker) { throw 'Existing entry changed.' }
Remove-ItemProperty -LiteralPath $key -Name Probe
Remove-Item -LiteralPath $key

$install = Start-Process -FilePath $Setup -ArgumentList '/S' -Wait -PassThru
if ($install.ExitCode -ne 0 -or !(Test-Path $link) -or !(Test-Path $key)) {
    throw 'Clean setup failed.'
}
$sample = Join-Path $homeDir 'user library.json'
& "$homeDir\bin\cmdry.cmd" init $sample
if ($LASTEXITCODE -ne 0) { throw 'cmdry failed.' }
& "$homeDir\bin\commandary.cmd" add $sample command:status 'Working tree status' 'git status --short'
if ($LASTEXITCODE -ne 0) { throw 'commandary failed.' }
$before = (Get-FileHash -LiteralPath $sample).Hash
[IO.File]::WriteAllText($link, $marker)
New-ItemProperty -Path $key -Name Probe -Value $marker | Out-Null
$remove = Start-Process -FilePath "$homeDir\Uninstall.exe" -ArgumentList '/S' -Wait -PassThru
if ($remove.ExitCode -ne 0 -or (Test-Path "$homeDir\Commandary.exe")) { throw 'Removal failed.' }
if ((Get-FileHash -LiteralPath $sample).Hash -ne $before) { throw 'Library changed.' }
if ([IO.File]::ReadAllText($link) -ne $marker) { throw 'Replacement link lost.' }
if ((Get-ItemPropertyValue $key Probe) -ne $marker) { throw 'Foreign value lost.' }
if ((Get-ItemProperty $key).UninstallString) { throw 'Stale uninstall entry.' }
Write-Output 'PASS: setup collisions, both CLI aliases, selective uninstall. Discard test profile.'
