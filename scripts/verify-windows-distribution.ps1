param(
    [Parameter(Mandatory)][string]$UpdaterPublicKey
)

$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Windows installation acceptance requires a clean GitHub-hosted runner'
}

$release = 'src-tauri/target/x86_64-pc-windows-msvc/release'
$exe = Join-Path $release 'kairos.exe'
$sqlite = (& $exe --sqlite-version | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $sqlite -ne '3.54.1') { throw "Unexpected SQLite version: $sqlite" }
$installers = @(Get-ChildItem -LiteralPath (Join-Path $release 'bundle/nsis') -Filter 'Kairos_*_x64-setup.exe' -File)
if ($installers.Count -ne 1 -or $installers[0].Length -eq 0) { throw 'Expected one non-empty x64 NSIS installer' }
Get-FileHash -Algorithm SHA256 -LiteralPath $installers[0].FullName
$extract = Join-Path $env:RUNNER_TEMP 'kairos-nsis'
$sevenZip = Join-Path $env:ProgramFiles '7-Zip/7z.exe'
& $sevenZip x -y "-o$extract" $installers[0].FullName
if ($LASTEXITCODE -ne 0) { throw 'Unable to extract the NSIS installer' }
$images = @(Get-ChildItem -LiteralPath $extract -Recurse -File -Filter 'kairos.exe')
if ($images.Count -ne 1) { throw "Expected one staged app in the NSIS package; found $($images.Count)" }
$installedExe = $images[0].FullName
$payload = $images[0].DirectoryName
$packagedSqlite = (& $installedExe --sqlite-version | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $packagedSqlite -ne '3.54.1') { throw "Unexpected packaged SQLite version: $packagedSqlite" }
$pe = [IO.BinaryReader]::new([IO.File]::OpenRead($installedExe))
try {
  $pe.BaseStream.Position = 0x3c
  $pe.BaseStream.Position = $pe.ReadUInt32()
  if ($pe.ReadUInt32() -ne 0x4550 -or $pe.ReadUInt16() -ne 0x8664) { throw 'Packaged executable is not x64' }
} finally { $pe.Dispose() }
$nsis = Join-Path $release 'nsis/x64'
$script = Get-Content -Raw -LiteralPath (Join-Path $nsis 'installer.nsi')
if ($script -notmatch '(?m)^!define BUNDLEID "app\.kairos\.desktop"\s*$' -or
    $script -notmatch '(?m)^!define LICENSE "[^"\r\n]+license_file"\s*$' -or
    $script -notmatch 'MUI_PAGE_LICENSE') { throw 'Expected application identifier and NSIS license page' }
if ((Get-Content -Raw -LiteralPath (Join-Path $nsis 'license_file')) -cne
    (Get-Content -Raw -LiteralPath 'LICENSE')) { throw 'NSIS license page text does not match the project license' }
$expected = @(Get-Item -LiteralPath 'LICENSE') + @(Get-ChildItem -LiteralPath 'src-tauri/release-notices' -File)
$expected | ForEach-Object {
  $resource = Join-Path (Join-Path $payload 'licenses') $_.Name
  if (-not (Test-Path -LiteralPath $resource -PathType Leaf)) { throw "Missing NSIS license resource: $resource" }
  if ((Get-FileHash -LiteralPath $resource).Hash -ne (Get-FileHash -LiteralPath $_.FullName).Hash) {
    throw "Unexpected NSIS license resource: $resource"
  }
  Write-Output "Verified NSIS license resource: $($_.Name)"
}
Write-Output "Verified NSIS MIT license page, app.kairos.desktop, x64 and SQLite $packagedSqlite"
$prepared = 'src-tauri/target/kairos-nsis'
$plugin = Join-Path $extract '$PLUGINSDIR/nsis_tauri_utils.dll'
$pluginHash = (Get-FileHash -LiteralPath $plugin).Hash.ToLowerInvariant()
$build = Get-Content -Raw -LiteralPath (Join-Path $prepared 'notices/build.json') | ConvertFrom-Json
$sbom = Get-Content -Raw -LiteralPath (Join-Path $prepared 'notices/sbom.cdx.json') | ConvertFrom-Json
if ($pluginHash -ne $build.dllSha256 -or $pluginHash -ne $sbom.metadata.component.hashes[0].content -or
    $pluginHash -ne (Get-FileHash -LiteralPath (Join-Path $prepared 'plugins/nsis_tauri_utils.dll')).Hash) {
  throw 'Packaged NSIS DLL does not match the audited local build and SBOM'
}
$dllHeader = [IO.BinaryReader]::new([IO.File]::OpenRead($plugin))
try {
  $dllHeader.BaseStream.Position = 0x3c
  $dllHeader.BaseStream.Position = $dllHeader.ReadUInt32()
  if ($dllHeader.ReadUInt32() -ne 0x4550 -or $dllHeader.ReadUInt16() -ne 0x14c) { throw 'NSIS plugin is not x86' }
} finally { $dllHeader.Dispose() }
Get-ChildItem -LiteralPath (Join-Path $prepared 'notices') -File | ForEach-Object {
  $asset = Join-Path (Join-Path $payload 'licenses/nsis-plugin') $_.Name
  if ((Get-FileHash -LiteralPath $asset).Hash -ne (Get-FileHash -LiteralPath $_.FullName).Hash) {
    throw "Unexpected packaged NSIS plugin notice: $($_.Name)"
  }
  Write-Output "Verified packaged NSIS plugin evidence: $($_.Name)"
}
Write-Output "Verified rebuilt NSIS DLL SHA-256: $pluginHash"
& src-tauri/windows/nsis-plugin/test-installer.ps1 -InstallerPath $installers[0].FullName -ReferenceExe $installedExe -UpdaterPublicKey $UpdaterPublicKey
