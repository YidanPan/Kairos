# Install Kairos / 安装 Kairos

## Verify the download / 校验下载

Download the installer and `SHA256SUMS.txt` from the same [official GitHub Release](https://github.com/YidanPan/Kairos/releases). Compare the hash for your particular file before opening it. If the release has no checksum file, the steps below cannot establish an artifact match. Request a verified build if you are unsure.

请从同一个[官方 GitHub Release](https://github.com/YidanPan/Kairos/releases) 下载安装包和 `SHA256SUMS.txt`。打开安装包前，请比对对应文件的哈希。若该版本未提供校验文件，这一步无法确认下载文件是否匹配。来源不明时，请先向维护者索取可校验的构建。

**Windows x64 (PowerShell)**

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\Kairos_X.Y.Z_x64-setup.exe
```

**Apple Silicon (Terminal)**

```sh
shasum -a 256 Kairos_X.Y.Z_aarch64.dmg
```

Replace `X.Y.Z` with the release version. Stop if the hash differs. The SHA-256 list checks download integrity against the tagged release. It does not establish platform publisher identity.

将 `X.Y.Z` 改为发布版本。哈希不一致时请停止安装。SHA-256 清单用于比对官方发布的文件，无法证明平台认证的发布者身份。

## Windows x64

The NSIS installer has no Authenticode publisher signature. If Windows shows the expected SmartScreen reputation warning, cancel first and verify the source and hash above. If you decide to proceed and Windows offers it, choose **More info → Run anyway** for this installer. Smart App Control or an organization policy can block the file and omit that option. Keep system-wide protections enabled and contact your administrator if the setting is managed. Stop on a Defender malware detection or a hash mismatch. [Microsoft app and browser protection](https://support.microsoft.com/en-us/windows/security/windows-security/app-browser-control-in-the-windows-security-app) · [Smart App Control](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions)

NSIS 安装包没有 Authenticode 发布者签名。遇到 SmartScreen 信誉提示时，请先取消，按上文核对来源和哈希。确认继续且系统提供该选项时，可对本次安装选择「更多信息 → 仍要运行」。智能应用控制或组织策略可能直接阻止安装。请保持系统防护开启，受管设备请联系管理员。若 Defender 报告恶意软件或哈希不匹配，请停止安装。

## Apple Silicon macOS

The App uses an ad-hoc signature. It has neither a Developer ID signature nor Apple notarization. Open the DMG, drag Kairos to Applications and try opening it there. If you verified the download, trust its source and choose to proceed after the expected unidentified-developer warning, use **System Settings → Privacy & Security → Open Anyway**, when offered. Stop if macOS reports damage, malware or a modified app. A managed policy may prevent opening; keep Gatekeeper enabled. [Apple guide to safely opening apps](https://support.apple.com/en-us/102445)

App 采用 Ad-hoc 签名，没有 Developer ID 签名，也未经 Apple 公证。打开 DMG，将 Kairos 拖入「应用程序」并尝试启动。若已校验下载、确认来源可信，且系统仅提示无法验证开发者，可自行决定是否在「系统设置 → 隐私与安全性 → 仍要打开」允许本次运行。系统报告应用损坏、恶意软件或遭到修改时，请停止。设备管理策略可能禁止打开，请保持 Gatekeeper 开启。

## Upgrade / 升级

Users of a 1.0.0 preview or another build without App Updates need to install the first updater-enabled stable version manually. Keep the existing data, and export a backup from Settings before upgrading if needed. After that, **Settings → App Updates → Check for Updates** verifies the package and version using the app’s embedded Tauri Ed25519 public key. Platform policies can still affect installation or launch.

使用 1.0.0 预览版或其他不带应用内更新功能的版本，须手动覆盖安装首个支持更新的稳定版。请保留现有数据，如需备份可先在设置中导出。之后通过 **Settings → App Updates → Check for Updates** 检查更新。应用会使用内置的 Tauri Ed25519 公钥校验更新包及其版本，系统策略仍可能影响安装或启动。

### Windows upgrade backup / Windows 升级备份

Windows checks the existing database and verifies a backup before replacing the app. If the backup fails, the installer stops and shows the diagnostic file under `%LOCALAPPDATA%\app.kairos.desktop\installer-logs`. Open the file to see the failed stage and error. A destination error can be resolved from **Settings → Data and backups** by selecting a writable local folder and trying **Back up now** before restarting the installer. Keep the existing database and backups.

Windows 安装器会先检查现有数据库并验证备份，再替换应用。备份失败时，安装器会停止，并显示位于 `%LOCALAPPDATA%\app.kairos.desktop\installer-logs` 的日志文件。日志记录失败步骤和具体错误。如果是目标目录不可写，请在旧版 Kairos 的「设置 → 数据与备份」选择可写的本地文件夹，点击「立即备份」确认成功后再重试。请保留现有数据库和备份。
