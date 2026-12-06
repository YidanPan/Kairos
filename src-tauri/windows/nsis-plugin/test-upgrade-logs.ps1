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

function Invoke-Case([string]$name, [int]$exitCode, [string]$logSource, [string]$pattern) {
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
Copy-Item -LiteralPath $database -Destination $original
try {
    Set-Content -LiteralPath $custom -Value 'fixture backup-folder collision' -Encoding ascii
    python -c 'import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute("insert or replace into app_settings values (?,?)",("backup-directory",sys.argv[2])); db.commit()' $database $custom
    if ($LASTEXITCODE -ne 0) { throw 'Unable to create the destination-write fixture' }
    Invoke-Case 'backup destination is a file' 2 $primary 'FAIL: Create backup directory'
    Archive-Fixture $custom 'destination-collision'
    Invoke-Case 'Unicode and spaces in backup path' 0 $primary 'PASS: verified and saved .*示例 备份'

    Copy-Item -LiteralPath $original -Destination $database -Force
    python -c 'import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute("pragma foreign_keys=off"); db.execute("update subtasks set task_id=? where id=?",("missing-task","updater-subtask")); db.commit(); assert db.execute("pragma foreign_key_check").fetchall()' $database
    if ($LASTEXITCODE -ne 0) { throw 'Unable to create the broken foreign-key fixture' }
    Invoke-Case 'broken foreign key rejects snapshot' 2 $primary 'FAIL: Validate temporary backup'
} finally {
    Copy-Item -LiteralPath $original -Destination $database -Force
}
Invoke-Case 'repeat after previous failures' 0 $primary 'PASS: verified and saved'
