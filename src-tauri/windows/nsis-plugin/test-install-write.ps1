param(
    [Parameter(Mandatory)][string]$Candidate,
    [Parameter(Mandatory)][string]$Install,
    [Parameter(Mandatory)][string]$OldBinary,
    [Parameter(Mandatory)][string]$Expected,
    [Parameter(Mandatory)][string]$Scratch,
    [string]$Sqlite,
    [switch]$QaProfile
)

$ErrorActionPreference = 'Stop'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$sid = $identity.User.Value
if ($QaProfile) {
    $principal = [Security.Principal.WindowsPrincipal]::new($identity)
    $expectedProfile = 'C:\Users\KairosQA'
    if ($env:USERNAME -ine 'KairosQA' -or $env:USERPROFILE -ine $expectedProfile -or
        $env:APPDATA -ine "$expectedProfile\AppData\Roaming" -or $env:LOCALAPPDATA -ine "$expectedProfile\AppData\Local" -or
        $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -or
        -not [Environment]::UserInteractive -or -not $Sqlite) {
        throw 'This matrix requires the interactive, standard KairosQA profile and its synthetic database.'
    }
} elseif ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'This matrix requires KairosQA or a disposable GitHub-hosted Windows profile.'
}
$install = (Resolve-Path -LiteralPath $Install).Path
$exe = Join-Path $install 'kairos.exe'
$notice = Join-Path $install 'licenses/nsis-plugin/Cargo.lock'
$uninstaller = Join-Path $install 'uninstall.exe'
$data = Join-Path $env:APPDATA 'app.kairos.desktop'
$database = Join-Path $data 'kairos.sqlite3'
$language = Join-Path $data 'language.json'
$logs = Join-Path $env:LOCALAPPDATA 'app.kairos.desktop/install-target-logs'
$backupLogs = Join-Path $env:LOCALAPPDATA 'app.kairos.desktop/installer-logs'
$results = Join-Path $Scratch ('install-file-cases-' + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $results | Out-Null
if ($QaProfile -and -not $install.StartsWith("$env:LOCALAPPDATA\", [StringComparison]::OrdinalIgnoreCase)) {
    throw "The QA installation must be inside KairosQA LocalAppData: $install"
}
foreach ($path in $install, $exe, $notice, $data, $database, $language) {
    $item = Get-Item -LiteralPath $path -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Unsafe fixture path: $path" }
}
if ($QaProfile) { & whoami.exe /user; & whoami.exe /groups }
(Get-CimInstance Win32_OperatingSystem | Select-Object Version,BuildNumber,OSArchitecture) |
    ConvertTo-Json | Set-Content -LiteralPath (Join-Path $results 'windows.json') -Encoding utf8

function Get-Hash([string]$path) { (Get-FileHash -LiteralPath $path).Hash }
$oldHash = Get-Hash $OldBinary
$dbHash = Get-Hash $database
$languageHash = Get-Hash $language

function Query-Fixture([string]$path) {
    $query = "pragma integrity_check; pragma foreign_key_check; select title,category_id from tasks where id='updater-task'; select name from categories where id='updater-category'; select title from subtasks where id='updater-subtask'; select completed_at from task_completions where task_id='updater-task'; select overrides,rules from task_alert_preferences where task_id='updater-task'; select key,hex(value) from app_settings where key in ('updater-fixture','daily-greeting') order by key;"
    if ($Sqlite) {
        $rows = @(& $Sqlite -readonly $path $query)
    } else {
        $python = @"
import pathlib
import sqlite3
import sys

with sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri() + '?mode=ro', uri=True) as db:
    for query in sys.argv[2].split(';'):
        if query.strip():
            for row in db.execute(query):
                print('|'.join(map(str, row)))
"@
        $rows = @($python | python - $path $query)
    }
    if ($LASTEXITCODE -ne 0 -or $rows.Count -ne 8 -or $rows[0] -ne 'ok' -or
        $rows -notcontains 'Updater fixture|updater-category') {
        throw "Unexpected schema 8 fixture data: $($rows -join ', ')"
    }
    $rows -join [char]10
}
$fixture = Query-Fixture $database

function List-Logs([string]$directory) {
    if (Test-Path -LiteralPath $directory -PathType Container) {
        Get-ChildItem -LiteralPath $directory -Filter 'upgrade-*.log' -File | ForEach-Object FullName
    }
}
function Verify-Snapshot([string]$backup) {
    $text = Get-Content -LiteralPath $backup -Raw -Encoding utf8
    $match = [regex]::Match($text, '(?m)^.*PASS: verified and saved (.+)$')
    if (-not $match.Success) { throw "No verified snapshot in $backup" }
    $path = $match.Groups[1].Value.TrimEnd([char]13)
    if (-not $path.StartsWith("$env:USERPROFILE\", [StringComparison]::OrdinalIgnoreCase) -and $QaProfile) {
        throw "Snapshot escaped QA: $path"
    }
    if ((Query-Fixture $path) -cne $fixture) { throw "Snapshot changed fixture records: $path" }
    $path
}

function Set-Denial([string]$path) {
    & icacls.exe $path /deny ("*$sid" + ':(WD,AD)') | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Unable to create an ACL denial on the synthetic file $path" }
}
function Restore-Denial([string]$path) {
    & icacls.exe $path /remove:d "*$sid" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Unable to remove the test ACL on $path" }
}
function Set-Low([string]$path, [string]$label) {
    $acl = Start-Process (Join-Path $env:SystemRoot 'System32/icacls.exe') -ArgumentList ('"{0}" /setintegritylevel "{1}"' -f $path,$label) -PassThru -WindowStyle Hidden
    if (-not $acl.WaitForExit(15000) -or $acl.ExitCode -ne 0) { throw "Could not label disposable fixture $path" }
}

function Invoke-Case([string]$name, [int]$expectedExit, [string]$pattern, [scriptblock]$run) {
    $before = @(List-Logs $logs)
    $beforeBackup = @(List-Logs $backupLogs)
    $noticeHash = Get-Hash $notice
    $uninstallHash = Get-Hash $uninstaller
    $exeHash = Get-Hash $exe
    $code = & $run
    $actual = Get-Hash $exe
    $installLogs = @(@(List-Logs $logs) + @(List-Logs $script:lowLogs) | Where-Object { $_ -notin $before })
    $diagnostic = ($installLogs | ForEach-Object { Get-Content -LiteralPath $_ -Raw -Encoding utf8 }) -join [char]10
    $diagnostic | Set-Content -LiteralPath (Join-Path $results "$name.log") -Encoding utf8
    $expectedExe = if ($expectedExit -eq 0) { $Expected } else { $exeHash }
    if ($code -ne $expectedExit -or $actual -ne $expectedExe -or
        (Get-Hash $database) -ne $dbHash -or (Get-Hash $language) -ne $languageHash -or
        $diagnostic -notmatch $pattern) {
        throw "$name exit $code (expected $expectedExit), program $actual (expected $expectedExe). See $results"
    }
    if ($expectedExit -ne 0 -and ((Get-Hash $notice) -ne $noticeHash -or (Get-Hash $uninstaller) -ne $uninstallHash)) {
        throw "$name left partially replaced resources."
    }
    $newBackup = @(List-Logs $backupLogs | Where-Object { $_ -notin $beforeBackup })
    $snapshot = $null
    if ($name -eq 'low-downloads' -and $newBackup.Count -ne 0) {
        throw 'Low-integrity setup reached the backup phase'
    }
    if ($newBackup.Count -eq 1) {
        Copy-Item -LiteralPath $newBackup[0] -Destination (Join-Path $results "$name-backup.log")
        $snapshot = Verify-Snapshot $newBackup[0]
    } elseif ($name -in 'medium', 'repeat', 'install-root-denied', 'resource-denied') {
        throw "$name expected a readable snapshot."
    }
    if ((Query-Fixture $database) -cne $fixture) { throw "$name changed the fixture records" }
    [pscustomobject]@{
        name=$name; exit=$code; database=$dbHash; language=$languageHash; beforeExe=$exeHash
        afterExe=$actual; beforeNotice=$noticeHash; afterNotice=(Get-Hash $notice); snapshot=$snapshot
        snapshotHash=$(if ($snapshot) { Get-Hash $snapshot }); result='PASS'
    } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $results "$name.json") -Encoding utf8
    Write-Output "PASS install-file $name (NSIS $code; database and language byte-identical)"
}

$arguments = "/S /UPDATE /D=$install"
$standard = {
    $process = Start-Process $Candidate -ArgumentList $arguments -WindowStyle Hidden -PassThru
    if (-not $process.WaitForExit(90000)) { throw 'NSIS installer timed out' }
    $process.ExitCode
}
$script:lowLogs = Join-Path $results 'no-low-logs-yet'
Copy-Item -LiteralPath $OldBinary -Destination $exe -Force
if ((Get-Hash $exe) -ne $oldHash) { throw 'Unexpected older fixture executable' }

# Open handles used to simulate a lock allow read-only hashing but deny subsequent write/delete.
$handle = [IO.File]::Open($exe, 'Open', 'Read', 'Read')
try {
    Invoke-Case 'exe-locked' 3 '(?s)Open existing file for replacement.*kairos\.exe.*Win32 32' $standard
} finally { $handle.Dispose() }
Set-Denial $install
try {
    Invoke-Case 'install-root-denied' 3 '(?s)Reserve installation target.*Win32 5' $standard
} finally { Restore-Denial $install }
Set-Denial $notice
try {
    Invoke-Case 'resource-denied' 3 '(?s)Open existing file for replacement.*Cargo\.lock.*Win32 5' $standard
} finally { Restore-Denial $notice }
& attrib.exe +R $notice
if ($LASTEXITCODE -ne 0) { throw "Could not mark $notice read-only" }
try {
    Invoke-Case 'resource-read-only' 3 'Cargo\.lock: target has the read-only attribute' $standard
} finally { & attrib.exe -R $notice }

# A standard QA user may have only Modify access in the public results folder.
# Use its private LocalAppData so setting labels on these fixtures also works there.
$lowScratch = Join-Path $env:LOCALAPPDATA ('kairos-install-low-' + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $lowScratch | Out-Null
$lowTemp = Join-Path $lowScratch 'temp'
$lowDownloads = Join-Path $lowScratch 'Downloads'
$lowInstaller = Join-Path $lowDownloads 'candidate.exe'
$script:lowLogs = Join-Path $lowTemp 'Kairos/install-target-logs'
New-Item -ItemType Directory -Path $lowTemp, $lowDownloads | Out-Null
Set-Low $lowDownloads '(OI)(CI)L'
Set-Low $lowTemp '(OI)(CI)L'
# A new file written to this disposable Downloads inherits its label. Writing
# bytes avoids copying any security metadata from the source installer.
[IO.File]::WriteAllBytes($lowInstaller, [IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $Candidate).Path))
$localCandidate = Join-Path $lowScratch 'candidate.exe'
Copy-Item -LiteralPath $Candidate -Destination $localCandidate
if ((Get-Hash $lowInstaller) -ne (Get-Hash $localCandidate)) {
    throw 'The Low and ordinary LocalAppData fixtures differ in file contents'
}
if (-not ('LowBackupTestProcess' -as [type])) {
    Add-Type -Path (Join-Path $PSScriptRoot 'low-backup-test-process.cs')
}
$localTokens = [LowBackupTestProcess]::Observe($localCandidate)
$lowTokens = [LowBackupTestProcess]::Observe($lowInstaller)
if ($localTokens -notmatch 'Launcher integrity=(S-1-16-(8192|8448|12288)); installer integrity=\1; same user=True' -or
    $lowTokens -notmatch 'Launcher integrity=S-1-16-(8192|8448|12288); installer integrity=S-1-16-4096; same user=True') {
    throw "Unexpected installer launch tokens. LocalAppData: $localTokens; Low EXE: $lowTokens"
}
Write-Output "LocalAppData launch evidence: $localTokens"
Write-Output "Low Downloads launch evidence: $lowTokens"
$low = {
    $oldTemp = $env:TEMP
    $oldTmp = $env:TMP
    try {
        $env:TEMP = $lowTemp
        $env:TMP = $lowTemp
        [LowBackupTestProcess]::Run($lowInstaller, $arguments, $sid)
    } finally {
        $env:TEMP = $oldTemp
        $env:TMP = $oldTmp
    }
}
Invoke-Case 'low-downloads' 3 '(?s)NSIS installer token:.*integrity=0x1000.*Install/backup helper token:.*integrity=0x1000.*below Medium integrity.*Win32 5' $low
$script:lowLogs = Join-Path $results 'no-additional-low-logs'
$Candidate = $localCandidate
Invoke-Case 'medium' 0 '(?s)NSIS installer token:.*integrity=0x[23]000.*PASS: committed' $standard
Invoke-Case 'repeat' 0 'PASS: committed' $standard
"Evidence: $results"
