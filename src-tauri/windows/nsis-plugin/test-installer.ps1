param(
    [string]$InstallerPath,
    [string]$ReferenceExe,
    [string]$UpdaterPublicKey
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../../..')).Path
$target = Join-Path $repo 'src-tauri/target/kairos-nsis'
$compiler = Join-Path $env:LOCALAPPDATA 'tauri/NSIS/makensis.exe'
$plugins = Join-Path $target 'plugins'
$scratch = Join-Path $target ('test-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $scratch | Out-Null

function Invoke-Setup([string]$file, [string]$arguments) {
    $process = Start-Process -FilePath $file -ArgumentList $arguments -WindowStyle Hidden -PassThru
    if (-not $process.WaitForExit(90000)) {
        Stop-Process -InputObject $process
        throw "Installer timed out: $file $arguments"
    }
    if ($process.ExitCode -ne 0) { throw "Installer exited $($process.ExitCode): $file $arguments" }
}

function Assert-Uninstalled([string]$executable) {
    $deadline = (Get-Date).AddSeconds(20)
    while (Test-Path -LiteralPath $executable) {
        if ((Get-Date) -ge $deadline) { throw "Uninstaller did not remove $executable" }
        Start-Sleep -Milliseconds 250
    }
}

$fixtureName = 'kairos-nsis-fixture-' + [Guid]::NewGuid().ToString('N') + '.exe'
$fixture = Join-Path $scratch $fixtureName
# Copy only the OS loopback probe to a unique name so the plugin test cannot match an existing app.
Copy-Item -LiteralPath (Join-Path $env:SystemRoot 'System32/ping.exe') -Destination $fixture
$probe = Join-Path $scratch 'plugin-test.exe'
$testScript = Join-Path $scratch 'plugin-test.nsi'
if (($scratch + $plugins) -match '[$"\r\n]') { throw 'Unsupported NSIS fixture path' }
$script = @'
Unicode true
SilentInstall silent
RequestExecutionLevel user
Name "Kairos NSIS plugin regression"
OutFile "OUT_FILE"
!addplugindir /x86-unicode "PLUGIN_DIR"
!include LogicLib.nsh
Section
  nsis_tauri_utils::SemverCompare "1.2.0" "1.10.0"
  Pop $0
  StrCmp $0 "-1" +2
    Goto semver_failed
  nsis_tauri_utils::SemverCompare "1.10.0" "1.10.0-rc.1"
  Pop $0
  StrCmp $0 "1" +2
    Goto semver_failed
  nsis_tauri_utils::SemverCompare "1.0.0" "1.0.0"
  Pop $0
  StrCmp $0 "0" +2
    Goto semver_failed
  nsis_tauri_utils::StrReplace "Close {{product_name}}" "{{product_name}}" "Kairos"
  Pop $0
  StrCmp $0 "Close Kairos" +2
    Goto string_failed
  nsis_tauri_utils::FindProcess "FIXTURE_NAME"
  Pop $0
  StrCmp $0 "0" +2
    Goto find_failed
  nsis_tauri_utils::KillProcess "FIXTURE_NAME"
  Pop $0
  StrCmp $0 "0" +2
    Goto close_failed
  SetErrorLevel 0
  Goto done
semver_failed:
  SetErrorLevel 21
  Goto done
string_failed:
  SetErrorLevel 22
  Goto done
find_failed:
  SetErrorLevel 23
  Goto done
close_failed:
  SetErrorLevel 24
done:
SectionEnd
'@
$script.Replace('OUT_FILE', $probe).Replace('PLUGIN_DIR', $plugins).Replace('FIXTURE_NAME', $fixtureName) |
    Set-Content -LiteralPath $testScript -Encoding utf8
& $compiler /V2 $testScript
if ($LASTEXITCODE -ne 0) { throw 'Could not build the isolated NSIS test executable' }
$child = Start-Process -FilePath $fixture -ArgumentList '-t 127.0.0.1' -WindowStyle Hidden -PassThru
try {
    Invoke-Setup $probe '/S'
    if (-not $child.WaitForExit(10000)) { throw 'Plugin reported success but the fixture is still running' }
} finally {
    if (-not $child.HasExited) { Stop-Process -InputObject $child }
}
Write-Output 'PASS: rebuilt NSIS DLL semantic-version ordering, string replacement, process detection and closure'

if (-not $InstallerPath) { return }
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or -not $ReferenceExe -or -not $UpdaterPublicKey) {
    throw 'Product install/upgrade/uninstall is only allowed on a disposable GitHub-hosted runner'
}

$candidate = (Resolve-Path -LiteralPath $InstallerPath).Path
$expected = (Get-FileHash -LiteralPath $ReferenceExe).Hash
$appData = Join-Path $env:APPDATA 'app.kairos.desktop'
$database = Join-Path $appData 'kairos.sqlite3'
$defaultInstall = Join-Path $env:LOCALAPPDATA 'Kairos'
$registry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Kairos'
$vendorRegistry = 'HKCU:\Software\kairos\Kairos'
if ((Test-Path -LiteralPath $appData) -or (Test-Path -LiteralPath $defaultInstall) -or
    (Test-Path -LiteralPath $registry) -or (Test-Path -LiteralPath $vendorRegistry) -or (Get-Process kairos -ErrorAction SilentlyContinue)) {
    throw 'Installer regression requires a clean hosted profile'
}
$install = Join-Path $scratch 'product'
$exe = Join-Path $install 'kairos.exe'
$uninstall = Join-Path $install 'uninstall.exe'
$installedNotices = Join-Path $install 'licenses/nsis-plugin'

function Assert-InstalledNotices {
    Get-ChildItem -LiteralPath (Join-Path $target 'notices') -File | ForEach-Object {
        $actual = Join-Path $installedNotices $_.Name
        if ((Get-FileHash -LiteralPath $actual).Hash -ne (Get-FileHash -LiteralPath $_.FullName).Hash) {
            throw "Installed NSIS plugin evidence differs: $($_.Name)"
        }
    }
}

$downloads = Join-Path $env:USERPROFILE 'Downloads'
$downloadFolder = Join-Path $downloads ('Kairos-ci-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $downloadFolder | Out-Null
$downloadCandidate = Join-Path $downloadFolder (Split-Path -Leaf $candidate)
Copy-Item -LiteralPath $candidate -Destination $downloadCandidate
if ((Get-FileHash -LiteralPath $downloadCandidate).Hash -ne (Get-FileHash -LiteralPath $candidate).Hash) {
    throw 'The Downloads fixture bytes differ from the tested installer'
}
Add-Type -Path (Join-Path $PSScriptRoot 'low-backup-test-process.cs')
$downloadTokens = [LowBackupTestProcess]::Observe($downloadCandidate)
if ($downloadTokens -notmatch 'Launcher integrity=(S-1-16-(8192|8448|12288)); installer integrity=\1; same user=True') {
    throw "Unexpected standard Downloads launch token: $downloadTokens"
}
Write-Output "Downloads launch evidence: $downloadTokens"
Invoke-Setup $downloadCandidate "/S /D=$install"
if ((Get-FileHash -LiteralPath $exe).Hash -ne $expected) { throw 'Fresh installation did not install the validated candidate' }
Assert-InstalledNotices
Invoke-Setup $uninstall '/S'
Assert-Uninstalled $exe
Write-Output 'PASS: NSIS fresh installation directly from Downloads with Start-Process and removal'

$preview = Join-Path $scratch 'previous-preview.exe'
& curl.exe --fail --location --silent --show-error --retry 3 --output $preview 'https://github.com/YidanPan/Kairos/releases/download/v1.0.0-preview.1/Kairos_1.0.0_x64-setup.exe'
if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $preview).Hash -ne '82A8B3B0BF2170A61F1C66DE9C6C5FDE079F354BA71475EF60F8FB84B8232AD2') {
    throw 'Unexpected historical preview installer'
}
Invoke-Setup $preview "/S /D=$install"
if ((Get-FileHash -LiteralPath $exe).Hash -ne '8A6D44FEAB9DAF54D3328866E1B9BE52A4217C981810A954506467FE78293D4C') {
    throw 'Unexpected installed preview application'
}
$oldBinary = Join-Path $scratch 'preview-verified.exe'
Copy-Item -LiteralPath $exe -Destination $oldBinary
# Fail before copying any files when the backup utility cannot read the source.
# This is the disposable hosted profile checked above, and the old app has not started.
$logDir = Join-Path $env:LOCALAPPDATA 'app.kairos.desktop/installer-logs'
$previousLogs = @(Get-ChildItem -LiteralPath $logDir -File -ErrorAction SilentlyContinue | ForEach-Object Name)
if (Test-Path -LiteralPath $database) { throw 'Expected a clean preview before creating the corrupt fixture' }
New-Item -ItemType Directory -Path $appData -Force | Out-Null
Set-Content -LiteralPath $database -Value 'synthetic corrupt SQLite fixture' -Encoding ascii
$corruptHash = (Get-FileHash -LiteralPath $database).Hash
$attempt = Start-Process -FilePath $candidate -ArgumentList "/S /UPDATE /D=$install" -WindowStyle Hidden -PassThru
if (-not $attempt.WaitForExit(90000)) {
    Stop-Process -InputObject $attempt
    throw 'The failed-backup installer did not stop'
}
$failureLogs = @(Get-ChildItem -LiteralPath $logDir -File | Where-Object Name -NotIn $previousLogs)
if ($attempt.ExitCode -ne 2 -or $failureLogs.Count -ne 1 -or
    (Get-Content -LiteralPath $failureLogs[0].FullName -Raw) -notmatch 'FAIL:' -or
    (Get-FileHash -LiteralPath $database).Hash -ne $corruptHash -or
    (Get-FileHash -LiteralPath $exe).Hash -ne '8A6D44FEAB9DAF54D3328866E1B9BE52A4217C981810A954506467FE78293D4C') {
    throw 'Failed backup did not preserve the old executable and source database with a diagnostic'
}
Move-Item -LiteralPath $database -Destination (Join-Path $scratch 'corrupt-fixture.sqlite3')
Write-Output 'PASS: failed backup aborted NSIS before replacement and left a diagnostic'

$old = Start-Process -FilePath $exe -WindowStyle Hidden -PassThru
try {
    $deadline = (Get-Date).AddSeconds(25)
    while (-not (Test-Path -LiteralPath $database)) {
        if ($old.HasExited -or (Get-Date) -ge $deadline) { throw 'The historical app did not initialize its disposable profile' }
        Start-Sleep -Milliseconds 250
    }
    $env:KAIROS_TEST_DATABASE = $database
    $env:KAIROS_TEST_UPDATER_SQL = Join-Path $repo 'tests/fixtures/updater-data.sql'
    @'
import os, pathlib, sqlite3, time
with sqlite3.connect(os.environ['KAIROS_TEST_DATABASE']) as db:
    for _ in range(50):
        if db.execute("pragma user_version").fetchone()[0] == 8:
            break
        time.sleep(0.1)
    else:
        raise SystemExit("Historical preview did not migrate to schema 8")
    db.executescript(pathlib.Path(os.environ["KAIROS_TEST_UPDATER_SQL"]).read_text(encoding="utf-8"))
'@ | python -
    if ($LASTEXITCODE -ne 0 -or $old.HasExited) { throw 'The old app is not running with a seeded disposable database' }
    $language = Join-Path $appData 'language.json'
    Set-Content -LiteralPath $language -Value '"zh-CN"' -Encoding ascii
    $languageHash = (Get-FileHash -LiteralPath $language).Hash

    # A separately running historical app is not the updater process. The
    # installer must leave that instance alive and request a tray Exit.
    $running = Start-Process $candidate -ArgumentList "/S /UPDATE /D=$install" -WindowStyle Hidden -PassThru
    if (-not $running.WaitForExit(30000) -or $running.ExitCode -ne 3 -or $old.HasExited -or
        (Get-FileHash -LiteralPath $exe).Hash -ne (Get-FileHash -LiteralPath $oldBinary).Hash) {
        throw 'A running historical Kairos instance did not block installation safely'
    }
    Write-Output 'PASS: running historical app blocks NSIS without forcing the app to exit'
    # Dispose only the test-owned process before invoking the signed independent updater fixture.
    Stop-Process -InputObject $old
    if (-not $old.WaitForExit(15000)) { throw 'Could not close the test-owned previous app' }
    $before = @(Get-ChildItem -LiteralPath (Join-Path $appData 'backups') -File -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty Name)
    $env:KAIROS_TEST_UPDATER_ARTIFACT = $candidate
    $env:KAIROS_TEST_UPDATER_PUBLIC = (Resolve-Path -LiteralPath $UpdaterPublicKey).Path
    $env:KAIROS_TEST_UPDATER_INSTALL_DIR = $install
    & cargo test --manifest-path (Join-Path $repo 'src-tauri/Cargo.toml') --locked updates::native_tests::applies_windows_updater_to_hosted_fixture -- --exact --ignored
    if ($LASTEXITCODE -ne 0) { throw 'Tauri could not hand off the signed update to NSIS' }
    # The updater starts NSIS asynchronously. Opening kairos.exe for hashing while
    # NSIS is still writing the executable can block the write on Windows.
    $deadline = (Get-Date).AddSeconds(90)
    $installedSbom = Join-Path $installedNotices 'sbom.cdx.json'
    while (-not (Test-Path -LiteralPath $installedSbom -PathType Leaf)) {
        if ((Get-Date) -ge $deadline) {
            $actualHash = if (Test-Path -LiteralPath $exe -PathType Leaf) { (Get-FileHash -LiteralPath $exe).Hash } else { 'missing' }
            $noticeCount = @(Get-ChildItem -LiteralPath $installedNotices -File -ErrorAction SilentlyContinue).Count
            $backupCount = @(Get-ChildItem -LiteralPath (Join-Path $appData 'backups') -File -ErrorAction SilentlyContinue).Count
            Write-Output "Updater state: installed image SHA-256 $actualHash; expected $expected; notices $noticeCount; backups $backupCount"
            try {
                $processes = @(Get-CimInstance Win32_Process -Filter "Name LIKE '%-installer.exe'" -OperationTimeoutSec 5 |
                    Where-Object { $_.CommandLine -like "*$install*" })
                Add-Type -AssemblyName UIAutomationClient
                foreach ($process in $processes) {
                    Write-Output "Updater process $($process.Name) with PID $($process.ProcessId)"
                    $condition = [System.Windows.Automation.PropertyCondition]::new(
                        [System.Windows.Automation.AutomationElement]::ProcessIdProperty, [int]$process.ProcessId)
                    $scope = [System.Windows.Automation.TreeScope]
                    $root = [System.Windows.Automation.AutomationElement]::RootElement
                    foreach ($window in $root.FindAll($scope::Children, $condition)) {
                        Write-Output "Updater window: $($window.Current.Name)"
                        $names = @($window.FindAll($scope::Descendants,
                            [System.Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name } |
                            Where-Object { $_ } | Select-Object -First 20)
                        if ($names) { Write-Output ($names -join ' | ') }
                    }
                }
            } catch {
                Write-Output "Unable to collect the installer window state: $($_.Exception.Message)"
            }
            throw 'The updater did not install the validated candidate'
        }
        Start-Sleep -Milliseconds 250
    }
    $installer = @(Get-CimInstance Win32_Process -Filter "Name LIKE '%-installer.exe'" -OperationTimeoutSec 5 |
        Where-Object { $_.CommandLine -like "*$install*" } |
        ForEach-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue })
    foreach ($process in $installer) {
        if (-not $process.WaitForExit(15000)) { throw 'The updater installer did not exit after copying the application' }
    }
    if ((Get-FileHash -LiteralPath $exe).Hash -ne $expected) { throw 'The updater installed an unexpected executable' }
    Assert-InstalledNotices
    $snapshots = @(Get-ChildItem -LiteralPath (Join-Path $appData 'backups') -Filter 'Kairos-*.sqlite3' -File |
        Where-Object Name -NotIn $before)
    if (-not $snapshots) { throw 'Upgrade did not create a safety snapshot' }
    $env:KAIROS_TEST_SNAPSHOT = $snapshots[0].FullName
    @'
import os, pathlib, sqlite3
for name in ('KAIROS_TEST_DATABASE', 'KAIROS_TEST_SNAPSHOT'):
    path = pathlib.Path(os.environ[name])
    with sqlite3.connect(path.as_uri() + '?mode=ro', uri=True) as db:
        assert db.execute("pragma quick_check").fetchone() == ('ok',)
        assert db.execute("pragma user_version").fetchone() == (8,)
        assert db.execute("pragma foreign_key_check").fetchall() == []
        expected = {
            "select title, category_id from tasks where id='updater-task'": ('Updater fixture', 'updater-category'),
            "select name from categories where id='updater-category'": ('Updater category',),
            "select title from subtasks where id='updater-subtask'": ('Updater subtask',),
            "select completed_at from task_completions where task_id='updater-task'": ('2026-01-01T12:00:00Z',),
            "select overrides, rules from task_alert_preferences where task_id='updater-task'": (1, '[]'),
            "select value from app_settings where key='updater-fixture'": ('keep',),
            "select value from app_settings where key='daily-greeting'": ('{"date":"2026-01-01","text":"中文 Kairos QA"}',),
        }
        for query, values in expected.items():
            assert db.execute(query).fetchone() == values, (name, query)
'@ | python -
    if ($LASTEXITCODE -ne 0) { throw 'Upgrade safety snapshot or task integrity check failed' }
    if ((Get-FileHash -LiteralPath $language).Hash -ne $languageHash) { throw 'The upgrade changed the language preference' }
    Write-Output 'PASS: Tauri applied a signed NSIS update after the previous app exited; safety snapshot and fixture data verified'
} finally {
    if (-not $old.HasExited) { Stop-Process -InputObject $old }
}

& (Join-Path $PSScriptRoot 'test-nsis-low-write.ps1') -Scratch $scratch
& (Join-Path $PSScriptRoot 'test-install-write.ps1') -Candidate $candidate -Install $install -OldBinary $oldBinary -Expected $expected -Scratch $scratch
& (Join-Path $PSScriptRoot 'test-upgrade-logs.ps1') -Candidate $candidate -Install $install -OldBinary $oldBinary -Expected $expected -Scratch $scratch
$databaseHash = (Get-FileHash -LiteralPath $database).Hash
Invoke-Setup $uninstall '/S'
Assert-Uninstalled $exe
if ((Test-Path -LiteralPath $installedNotices) -or (Get-FileHash -LiteralPath $database).Hash -ne $databaseHash -or
    (Get-FileHash -LiteralPath $language).Hash -ne $languageHash) {
    throw 'Candidate uninstall did not remove the plugin notices and preserve the isolated database'
}
Write-Output 'PASS: candidate uninstalled with byte-identical user database'
