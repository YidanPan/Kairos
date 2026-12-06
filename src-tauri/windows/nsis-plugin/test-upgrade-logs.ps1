param(
    [Parameter(Mandatory)][string]$Candidate,
    [Parameter(Mandatory)][string]$Install,
    [Parameter(Mandatory)][string]$OldBinary,
    [Parameter(Mandatory)][string]$Expected,
    [Parameter(Mandatory)][string]$Scratch
)

$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'The installer matrix requires a disposable GitHub-hosted Windows profile'
}
$data = Join-Path $env:APPDATA 'app.kairos.desktop'
$database = Join-Path $data 'kairos.sqlite3'
$primary = Join-Path $env:LOCALAPPDATA 'app.kairos.desktop/installer-logs'
$fallback = Join-Path $env:TEMP 'Kairos/installer-logs'
$exe = Join-Path $Install 'kairos.exe'
$prior = (Get-FileHash -LiteralPath $OldBinary).Hash
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$logs = Join-Path $Scratch 'log-directory-cases'
New-Item -ItemType Directory -Path $logs | Out-Null

function Archive-Fixture([string]$path, [string]$label) {
    if (Test-Path -LiteralPath $path) {
        Rename-Item -LiteralPath $path -NewName "$label-$([Guid]::NewGuid())"
    }
}

function Set-WriteDenied([string]$path) {
    New-Item -ItemType Directory -Path $path -Force | Out-Null
    & icacls.exe $path /deny ("*$sid" + ':(WD,AD)') | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Unable to deny writes to fixture $path" }
}

function Restore-Write([string]$path) {
    & icacls.exe $path /remove:d "*$sid" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Unable to restore fixture permissions on $path" }
}

function Get-Logs([string]$directory) {
    if (Test-Path -LiteralPath $directory -PathType Container) {
        Get-ChildItem -LiteralPath $directory -Filter 'upgrade-*.log' -File
    }
}

function Invoke-Case([string]$name, [int]$exitCode, [string]$logSource, [string]$pattern, [string]$backupDirectory) {
    Copy-Item -LiteralPath $OldBinary -Destination $exe -Force
    $sourceHash = (Get-FileHash -LiteralPath $database).Hash
    $before = @(Get-Logs $logSource | ForEach-Object Name)
    $p = Start-Process $Candidate -ArgumentList "/S /UPDATE /D=$Install" -WindowStyle Hidden -PassThru
    if (-not $p.WaitForExit(90000)) { Stop-Process -InputObject $p; throw "$name installer timed out" }
    $actual = (Get-FileHash -LiteralPath $exe).Hash
    $wanted = if ($exitCode -eq 0) { $Expected } else { $prior }
    if ($p.ExitCode -ne $exitCode -or $actual -ne $wanted -or (Get-FileHash -LiteralPath $database).Hash -ne $sourceHash) {
        throw "$name exit $($p.ExitCode), expected $exitCode; executable $actual, expected $wanted; or source database changed"
    }
    $newLogs = @(Get-Logs $logSource | Where-Object Name -NotIn $before)
    if ($pattern) {
        if ($newLogs.Count -ne 1) { throw "$name expected one new log, found $($newLogs.Count)" }
        $diagnostics = Get-Content -LiteralPath $newLogs[0].FullName -Raw -Encoding utf8
        if ($diagnostics -notmatch $pattern) { throw "$name diagnostic mismatch: $diagnostics" }
        $diagnostics.TrimEnd() | Write-Output
    }
    if ($exitCode -eq 0) {
        $match = [regex]::Match($diagnostics, '(?m)PASS: verified and saved (.+)$')
        if (-not $match.Success) { throw "$name did not report a verified backup path" }
        $saved = $match.Groups[1].Value.TrimEnd([char]13)
        if ($backupDirectory -and
            (Get-Item -LiteralPath (Split-Path -Parent $saved)).FullName -ine (Get-Item -LiteralPath $backupDirectory).FullName) {
            throw "$name selected $saved instead of $backupDirectory"
        }
        python -c 'import pathlib,sqlite3,sys; p=pathlib.Path(sys.argv[1]); db=sqlite3.connect(p.as_uri()+"?mode=ro",uri=True); assert db.execute("pragma integrity_check").fetchall()==[("ok",)]; assert db.execute("pragma foreign_key_check").fetchall()==[]; assert db.execute("select title from tasks where id=?",("updater-task",)).fetchone()==("Updater fixture",)' $saved
        if ($LASTEXITCODE -ne 0) { throw "$name published snapshot validation failed" }
    }
    Write-Output "PASS $name (NSIS $exitCode; source SQLite SHA-256 unchanged)"
}

$helper = Join-Path $logs 'candidate-helper.exe'
Copy-Item -LiteralPath $exe -Destination $helper
if ((Get-FileHash -LiteralPath $helper).Hash -ne $Expected) { throw 'Expected the installed candidate as the backup helper' }

function Invoke-Helper([string]$name, [string]$profile, [int]$exitCode, [string]$pattern) {
    $response = Join-Path $logs "$name.result"
    $arguments = '--backup-before-update "{0}" "{1}" "{2}" "{3}"' -f $profile,$env:LOCALAPPDATA,$env:TEMP,$response
    $p = Start-Process $helper -ArgumentList $arguments -Wait -PassThru
    $result = Get-Content -LiteralPath $response -Raw -Encoding Unicode
    if ($p.ExitCode -ne $exitCode -or $result -notmatch $pattern -or $result -notmatch 'KAIROS_BACKUP_RESULT_V1') {
        throw "$name helper exited $($p.ExitCode): $result"
    }
    Write-Output "PASS $name (helper $exitCode)"
    $result.TrimEnd() | Write-Output
}

Archive-Fixture $primary 'original-primary'
Invoke-Case 'missing primary directory' 0 $primary 'Primary log directory: selected'
Invoke-Case 'existing primary directory and repeat upgrade' 0 $primary 'Primary log directory: selected'
Archive-Fixture $primary 'used-primary'
Set-Content -LiteralPath $primary -Value 'fixture log-name collision' -Encoding ascii
Invoke-Case 'primary same-name file uses fallback' 0 $fallback '(?s)Primary log directory.*Win32 267.*Fallback log directory: selected'
Archive-Fixture $primary 'collision'

Set-WriteDenied $primary
try {
    Invoke-Case 'primary write denied uses fallback' 0 $fallback '(?s)Primary log directory.*Win32 5.*Fallback log directory: selected'
    Archive-Fixture $fallback 'used-fallback'
    Set-WriteDenied $fallback
    try {
        Invoke-Case 'both log directories deny writes' 2 $primary ''
        Invoke-Helper 'native-errors-for-both-roots' $data 14 '(?s)Primary log directory.*Win32 5.*Fallback log directory.*Win32 5'
    } finally {
        Restore-Write $fallback
    }
} finally {
    Restore-Write $primary
}

Invoke-Helper 'mismatched-roaming-profile' (Join-Path $logs 'app.kairos.desktop') 16 'differs from the helper'
Copy-Item -LiteralPath $OldBinary -Destination $exe -Force
$lockedHash = (Get-FileHash -LiteralPath $database).Hash
$lock = [IO.File]::Open($database, 'Open', 'Read', 'None')
try {
    Invoke-Helper 'database-locked' $data 20 'sharing violation|os error 32|unable to open database'
    $p = Start-Process $Candidate -ArgumentList "/S /UPDATE /D=$Install" -WindowStyle Hidden -PassThru
    if (-not $p.WaitForExit(90000)) { Stop-Process -InputObject $p; throw 'Locked database installer timed out' }
    if ($p.ExitCode -ne 2 -or (Get-FileHash -LiteralPath $exe).Hash -ne $prior) { throw 'Locked source did not preserve the old app' }
} finally {
    $lock.Dispose()
}
if ((Get-FileHash -LiteralPath $database).Hash -ne $lockedHash) { throw 'Locked source was changed' }
Write-Output 'PASS locked source fails closed through NSIS'

$original = Join-Path $logs 'unchanged-fixture.sqlite3'
$custom = Join-Path $logs '示例 备份'
$defaultBackup = Join-Path $data 'backups'
$localBackup = Join-Path $env:LOCALAPPDATA 'Kairos Upgrade Backups'
$lowBackup = Join-Path $env:USERPROFILE 'AppData/LocalLow/Kairos Upgrade Backups'
Copy-Item -LiteralPath $database -Destination $original

function Set-BackupPreference([string]$directory) {
    python -c 'import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute("insert or replace into app_settings values (?,?)",("backup-directory",sys.argv[2])); db.commit()' $database $directory
    if ($LASTEXITCODE -ne 0) { throw 'Unable to set the synthetic backup preference' }
}

Invoke-Case 'existing default backup directory' 0 $primary 'Primary backup result: selected' $defaultBackup
Archive-Fixture $defaultBackup 'used-default-backups'
Invoke-Case 'missing default backup directory' 0 $primary 'Primary backup result: selected' $defaultBackup
& attrib.exe +R $defaultBackup
if ($LASTEXITCODE -ne 0) { throw 'Unable to set the synthetic read-only attribute' }
try {
    Invoke-Case 'read-only backup directory uses LocalAppData' 0 $primary '(?s)destination is marked read-only.*Fallback backup result \(LocalAppData\): selected' $localBackup
} finally {
    & attrib.exe -R $defaultBackup
}

Set-WriteDenied $defaultBackup
try {
    Invoke-Case 'denied Roaming backup uses LocalAppData' 0 $primary '(?s)Primary backup failure:.*\[Win32 5\].*Fallback backup result \(LocalAppData\): selected' $localBackup
    $existing = @(Get-ChildItem -LiteralPath $localBackup -Filter 'Kairos-*.sqlite3' -File | Get-FileHash)
    Invoke-Case 'repeat emergency backup preserves existing snapshots' 0 $primary 'Fallback backup result \(LocalAppData\): selected' $localBackup
    foreach ($file in $existing) {
        if ((Get-FileHash -LiteralPath $file.Path).Hash -ne $file.Hash) { throw "Existing snapshot changed: $($file.Path)" }
    }

    Set-WriteDenied $localBackup
    try {
        Invoke-Case 'denied LocalAppData tries LocalAppDataLow' 0 $primary '(?s)Fallback backup result \(LocalAppData\):.*\[Win32 5\].*Fallback backup result \(LocalAppDataLow\): selected' $lowBackup
        Set-WriteDenied $lowBackup
        try {
            Invoke-Case 'all persistent backup paths denied' 2 $primary '(?s)Primary backup failure:.*\[Win32 5\].*Fallback backup result \(LocalAppData\):.*\[Win32 5\].*Fallback backup result \(LocalAppDataLow\):.*\[Win32 5\].*FAIL: No persistent backup destination'
            Invoke-Helper 'persistent-backup-permission-diagnostics' $data 23 '(?s)Primary:.*\[Win32 5\].*LocalAppData:.*\[Win32 5\].*LocalAppDataLow:.*\[Win32 5\]'
        } finally { Restore-Write $lowBackup }
    } finally { Restore-Write $localBackup }
} finally { Restore-Write $defaultBackup }

Archive-Fixture $defaultBackup 'verified-default-backups'
Set-Content -LiteralPath $defaultBackup -Value 'default backup path is a file' -Encoding ascii
$sentinelHash = (Get-FileHash -LiteralPath $defaultBackup).Hash
Invoke-Case 'default backup path file uses persistent fallback' 0 $primary '(?s)Primary backup failure:.*\[Win32 267\].*Fallback backup result \(LocalAppData\): selected' $localBackup
if ((Get-FileHash -LiteralPath $defaultBackup).Hash -ne $sentinelHash) { throw 'Default path sentinel changed' }
Archive-Fixture $defaultBackup 'default-file-sentinel'

try {
    Set-Content -LiteralPath $custom -Value 'fixture backup-folder collision' -Encoding ascii
    Set-BackupPreference $custom
    Invoke-Case 'unavailable custom path preserves preference and falls back' 0 $primary '(?s)Primary backup failure:.*\[Win32 267\].*preference unchanged' $localBackup
    Archive-Fixture $custom 'destination-collision'
    Invoke-Case 'Unicode custom path created and respected' 0 $primary 'PASS: verified and saved .*示例 备份' $custom
    Set-WriteDenied $custom
    try {
        Invoke-Case 'custom destination ACL denial preserves preference' 0 $primary '(?s)Primary backup failure:.*\[Win32 5\].*preference unchanged' $localBackup
    } finally { Restore-Write $custom }

    $junction = Join-Path $logs 'redirected-custom'
    $targetDir = Join-Path $logs 'junction-target'
    New-Item -ItemType Directory -Path $targetDir | Out-Null
    New-Item -ItemType Junction -Path $junction -Target $targetDir | Out-Null
    Set-BackupPreference $junction
    Invoke-Case 'unsafe reparse point uses persistent fallback' 0 $primary '(?s)Primary backup failure:.*reparse point.*Fallback backup result \(LocalAppData\): selected' $localBackup
    if (Get-ChildItem -LiteralPath $targetDir -Force) { throw 'Installer wrote through an unsafe reparse point' }

    $tempOnly = Join-Path $env:TEMP ('kairos-snapshot-fixture-' + [Guid]::NewGuid())
    Set-BackupPreference $tempOnly
    Invoke-Case 'temporary custom directory is rejected for snapshots' 0 $primary '(?s)Primary backup failure:.*temporary directories.*Fallback backup result \(LocalAppData\): selected' $localBackup
    if (Test-Path -LiteralPath $tempOnly) { throw 'Installer created a snapshot folder inside TEMP' }

    Copy-Item -LiteralPath $original -Destination $database -Force
    python -c 'import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute("pragma foreign_keys=off"); db.execute("update subtasks set task_id=? where id=?",("missing-task","updater-subtask")); db.commit(); assert db.execute("pragma foreign_key_check").fetchall()' $database
    if ($LASTEXITCODE -ne 0) { throw 'Unable to create the broken foreign-key fixture' }
    Invoke-Case 'broken foreign key rejects snapshot' 2 $primary 'FAIL: Validate temporary backup'
} finally {
    Copy-Item -LiteralPath $original -Destination $database -Force
}
Invoke-Case 'repeat after previous failures' 0 $primary 'PASS: verified and saved'

# Label only the disposable files and directories. Windows launches an image with
# a lower integrity label under that label without changing the owner's SID.
$lowHelper = Join-Path $logs 'low-backup-helper.exe'
$lowWhoami = Join-Path $logs 'low-whoami.exe'
$lowLogRoot = Join-Path $env:TEMP ('kairos-low-profile-' + [Guid]::NewGuid())
Copy-Item -LiteralPath $helper -Destination $lowHelper
Copy-Item -LiteralPath (Join-Path $env:SystemRoot 'System32/whoami.exe') -Destination $lowWhoami
New-Item -ItemType Directory -Path $lowLogRoot | Out-Null
foreach ($image in @($lowHelper, $lowWhoami)) {
    & icacls.exe $image /setintegritylevel L | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Unable to lower test image integrity: $image" }
}
foreach ($dir in @($lowLogRoot, $lowBackup)) {
    & icacls.exe $dir /setintegritylevel '(OI)(CI)L' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Unable to label disposable test directory: $dir" }
}
if ((& $lowWhoami /groups | Out-String) -notmatch 'S-1-16-4096' -or
    (& $lowWhoami /user | Out-String) -notmatch [regex]::Escape($sid)) {
    throw 'The Low-integrity fixture does not run with the original account SID at Low'
}
python -c 'import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); assert db.execute("pragma journal_mode=delete").fetchone()==("delete",)' $database
if ($LASTEXITCODE -ne 0) { throw 'Could not prepare a standalone Roaming fixture for the Low helper' }
$sourceHash = (Get-FileHash -LiteralPath $database).Hash
$response = Join-Path $lowLogRoot 'launch.result'
$argsLine = '--backup-before-update "{0}" "{1}" "{2}" "{3}"' -f $data,$env:LOCALAPPDATA,$lowLogRoot,$response
$process = Start-Process $lowHelper -ArgumentList $argsLine -WindowStyle Hidden -PassThru
if (-not $process.WaitForExit(90000)) { Stop-Process -InputObject $process; throw 'Low helper timed out' }
$result = @(Get-Content -LiteralPath $response -Encoding Unicode)
if ($process.ExitCode -ne 0 -or $result[3] -ne 'Verified persistent fallback snapshot.' -or
    (Split-Path -Parent $result[4]) -ine $lowBackup -or
    (Get-FileHash -LiteralPath $database).Hash -ne $sourceHash) {
    throw "Low helper did not verify a persistent snapshot in LocalAppDataLow: $($result -join ' | ')"
}
$lowLog = Get-Content -LiteralPath $result[2] -Raw -Encoding utf8
if ($lowLog -notmatch '(?s)Primary backup failure:.*\[Win32 5\].*Fallback backup result \(LocalAppData\):.*\[Win32 5\].*Fallback backup result \(LocalAppDataLow\): selected') {
    throw "Low-backup diagnostic mismatch: $lowLog"
}
python -c 'import pathlib,sqlite3,sys; p=pathlib.Path(sys.argv[1]); db=sqlite3.connect(p.as_uri()+"?mode=ro",uri=True); assert db.execute("pragma integrity_check").fetchall()==[("ok",)]; assert db.execute("pragma foreign_key_check").fetchall()==[]' $result[4]
if ($LASTEXITCODE -ne 0) { throw 'Read-only validation of the Low helper snapshot failed' }
Write-Output 'PASS real Low-integrity helper: matching user SID, Win32 5 in Roaming and LocalAppData, verified persistent LocalAppDataLow snapshot'
