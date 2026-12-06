param(
    [Parameter(Mandatory)][string]$Installer,
    [Parameter(Mandatory)][string]$Install,
    [Parameter(Mandatory)][string]$Evidence
)

$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'The packaged upgrade check requires a disposable GitHub-hosted profile.'
}
$data = Join-Path $env:APPDATA 'app.kairos.desktop'
if (Test-Path -LiteralPath $data) { throw 'Expected no existing Kairos data' }
New-Item -ItemType Directory -Path $data | Out-Null
$db = Join-Path $data 'kairos.sqlite3'
$language = Join-Path $data 'language.json'
Set-Content -LiteralPath $language -Value '"zh-CN"' -Encoding ascii

$seed = @'
from pathlib import Path
import sqlite3
import sys

with sqlite3.connect(sys.argv[1]) as db:
    db.execute("pragma foreign_keys=on")
    migrations = sorted(Path("src-tauri/migrations").glob("*.sql"))
    assert len(migrations) == 8
    for migration in migrations:
        db.executescript(migration.read_text(encoding="utf-8"))
    db.execute("pragma user_version=8")
    db.executescript(Path("tests/fixtures/updater-data.sql").read_text(encoding="utf-8"))
'@
$seed | python - $db
if ($LASTEXITCODE -ne 0) { throw 'Could not seed the isolated schema 8 fixture' }

$compare = @'
from pathlib import Path
import sqlite3
import sys

def verified_rows(path):
    with sqlite3.connect(Path(path).as_uri() + "?mode=ro", uri=True) as db:
        assert db.execute("pragma user_version").fetchone() == (8,)
        assert db.execute("pragma integrity_check").fetchall() == [("ok",)]
        assert db.execute("pragma foreign_key_check").fetchall() == []
        queries = (
            "select id, title, category_id from tasks order by id",
            "select id, name from categories order by id",
            "select id, task_id, title from subtasks order by id",
            "select task_id, completed_at from task_completions order by task_id",
            "select task_id, overrides, rules from task_alert_preferences order by task_id",
            "select key, value from app_settings order by key",
        )
        return [db.execute(query).fetchall() for query in queries]

source = verified_rows(sys.argv[1])
assert source[0] == [("updater-task", "Updater fixture", "updater-category")]
assert source == verified_rows(sys.argv[2])
'@

$exe = Join-Path $Install 'kairos.exe'
$notice = Join-Path $Install 'licenses/nsis-plugin/Cargo.lock'
$uninstaller = Join-Path $Install 'uninstall.exe'
$databaseHash = (Get-FileHash -LiteralPath $db).Hash
$languageHash = (Get-FileHash -LiteralPath $language).Hash
$programHash = (Get-FileHash -LiteralPath $exe).Hash
$noticeHash = (Get-FileHash -LiteralPath $notice).Hash
$uninstallHash = (Get-FileHash -LiteralPath $uninstaller).Hash
$logRoot = Join-Path $env:LOCALAPPDATA 'app.kairos.desktop'
$backupLogs = Join-Path $logRoot 'installer-logs'
$targetLogs = Join-Path $logRoot 'install-target-logs'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$proof = Join-Path $Evidence 'windows-upgrade-check.txt'

function Get-Logs([string]$Directory) {
    Get-ChildItem -LiteralPath $Directory -Filter 'upgrade-*.log' -File -ErrorAction SilentlyContinue
}

function Test-Upgrade([string]$Label, [int]$ExpectedExit) {
    $previousBackupLogs = @(Get-Logs $backupLogs | Select-Object -ExpandProperty Name)
    $previousTargetLogs = @(Get-Logs $targetLogs | Select-Object -ExpandProperty Name)
    $process = Start-Process -FilePath $Installer -ArgumentList "/S /UPDATE /D=$Install" -PassThru
    if (-not $process.WaitForExit(120000)) { throw "Installer timed out in $Label" }
    if ($process.ExitCode -ne $ExpectedExit) { throw "$Label returned $($process.ExitCode), expected $ExpectedExit" }

    $backup = @(Get-Logs $backupLogs | Where-Object Name -NotIn $previousBackupLogs)
    if ($backup.Count -ne 1) { throw "Expected one verified backup log in $Label" }
    $record = Get-Content -LiteralPath $backup[0].FullName -Raw -Encoding utf8
    $match = [regex]::Match($record, '(?m)PASS: verified and saved (.+)$')
    if (-not $match.Success) { throw "No verified backup in $Label" }
    $snapshot = $match.Groups[1].Value.TrimEnd([char]13)
    $compare | python - $db $snapshot
    if ($LASTEXITCODE -ne 0) { throw "The published snapshot was inconsistent in $Label" }

    if ((Get-FileHash -LiteralPath $db).Hash -ne $databaseHash -or
        (Get-FileHash -LiteralPath $language).Hash -ne $languageHash -or
        (Get-FileHash -LiteralPath $exe).Hash -ne $programHash -or
        (Get-FileHash -LiteralPath $notice).Hash -ne $noticeHash -or
        (Get-FileHash -LiteralPath $uninstaller).Hash -ne $uninstallHash) {
        throw "Installed files or source data changed unexpectedly in $Label"
    }
    if ($ExpectedExit -eq 3) {
        $logs = @(Get-Logs $targetLogs | Where-Object Name -NotIn $previousTargetLogs)
        $diagnostic = ($logs | ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw -Encoding utf8 }) -join [char]10
        if ($diagnostic -notmatch 'Open existing file for replacement[^\r\n]*Cargo\.lock[^\r\n]*Win32 5') {
            throw 'Expected the PR #14 installation target preflight diagnostic'
        }
    }
    $snapshotHash = (Get-FileHash -LiteralPath $snapshot).Hash
    "PASS $Label (NSIS exit $ExpectedExit); database $databaseHash; language $languageHash; snapshot $snapshotHash" |
        Tee-Object -FilePath $proof -Append
}

& icacls.exe $notice /deny ("*$identity" + ':(WD)') | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not set the fixture resource ACL' }
try {
    Test-Upgrade 'target resource denies replacement' 3
} finally {
    & icacls.exe $notice /remove:d "*$identity" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not restore the fixture resource ACL' }
}
Test-Upgrade 'writable target upgrades and preserves verified data' 0