param([Parameter(Mandatory)][string]$Scratch)
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:LOCALAPPDATA 'tauri/NSIS/makensis.exe'
$root = Join-Path (Resolve-Path -LiteralPath $Scratch).Path ('file-open-probe-' + [Guid]::NewGuid())
$victim = Join-Path $root 'Kairos'
$logs = Join-Path $root 'low'
$program = Join-Path $victim 'kairos.exe'
$lock = Join-Path $victim 'licenses/nsis-plugin/Cargo.lock'
$result = Join-Path $logs 'result.txt'
$source = Join-Path $root 'probe.nsi'
$exe = Join-Path $root 'probe.exe'
if ($root -match '[$"\r\n]') { throw 'Unsupported NSIS fixture path' }
New-Item -ItemType Directory -Path (Split-Path -Parent $lock),$logs | Out-Null
Set-Content -LiteralPath $program,$lock -Value 'Synthetic original file' -Encoding ascii
$before = (Get-FileHash -LiteralPath $program,$lock).Hash -join ':'
$nsis = @'
Unicode true
SilentInstall silent
RequestExecutionLevel user
Name "Kairos original NSIS file-open probe"
OutFile "OUTPUT"
!macro CheckOutput PATH
  System::Call 'kernel32::CreateFileW(w "${PATH}", i 0x40000000, i 3, p 0, i 2, i 0x80, p 0) p.r1 ?e'
  Pop $2
  FileWrite $0 "${PATH} Win32 $2$\r$\n"
  StrCmp $1 "-1" +2
  System::Call 'kernel32::CloseHandle(p r1)'
!macroend
Section
  ClearErrors
  FileOpen $0 "RESULT" w
  IfErrors failed
  !insertmacro CheckOutput "APP_FILE"
  !insertmacro CheckOutput "LOCK_FILE"
  FileClose $0
  SetErrorLevel 0
  Goto done
failed:
  SetErrorLevel 40
done:
SectionEnd
'@
$nsis.Replace('OUTPUT',$exe).Replace('RESULT',$result).Replace('APP_FILE',$program).Replace('LOCK_FILE',$lock) |
    Set-Content -LiteralPath $source -Encoding utf8
& $compiler /V2 $source
if ($LASTEXITCODE -ne 0) { throw 'Unable to compile the isolated file-open probe' }
foreach ($entry in @(@{Path=$exe;Label='L'}, @{Path=$logs;Label='(OI)(CI)L'})) {
    $acl = Start-Process (Join-Path $env:SystemRoot 'System32/icacls.exe') -ArgumentList ('"{0}" /setintegritylevel "{1}"' -f $entry.Path,$entry.Label) -PassThru
    if (-not $acl.WaitForExit(15000) -or $acl.ExitCode -ne 0) { throw "Unable to label $($entry.Path)" }
}
if (-not ('LowBackupTestProcess' -as [type])) {
    Add-Type -Path (Join-Path $PSScriptRoot 'low-backup-test-process.cs')
}
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$previousTemp = $env:TEMP
$previousTmp = $env:TMP
try {
    # The NSIS System plug-in must extract to a directory this Low process can write.
    $env:TEMP = $logs
    $env:TMP = $logs
    if ([LowBackupTestProcess]::Run($exe, '', $sid) -ne 0) { throw 'Low NSIS file-open probe failed' }
} finally {
    $env:TEMP = $previousTemp
    $env:TMP = $previousTmp
}
$evidence = Get-Content -LiteralPath $result
if ($evidence.Count -ne 2 -or $evidence[0] -notmatch 'kairos\.exe Win32 5$' -or
    $evidence[1] -notmatch 'Cargo\.lock Win32 5$' -or
    ((Get-FileHash -LiteralPath $program,$lock).Hash -join ':') -ne $before) {
    throw "Unexpected native errors or changed fixture files ($evidence)"
}
$evidence
Write-Output 'PASS: directly verified Low NSIS token; native overwrite open failed with Win32 5 at both Medium files'