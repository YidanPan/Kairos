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

On a standard Windows desktop, double-click the verified EXE in Downloads and follow the per-user Setup wizard. The 1.0.1 filename is `Kairos_1.0.1_x64-setup.exe`.

在普通 Windows 桌面中，从「下载」文件夹双击已校验的 EXE，按当前用户安装向导操作。1.0.1 文件名为 `Kairos_1.0.1_x64-setup.exe`。

The NSIS installer has no Authenticode publisher signature. If Windows shows the expected SmartScreen reputation warning, cancel first and verify the source and hash above. If you decide to proceed and Windows offers it, choose **More info → Run anyway** for this installer. Smart App Control or an organization policy can block the file and omit that option. Keep system-wide protections enabled and contact your administrator if the setting is managed. Stop on a Defender malware detection or a hash mismatch. [Microsoft app and browser protection](https://support.microsoft.com/en-us/windows/security/windows-security/app-browser-control-in-the-windows-security-app) · [Smart App Control](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions)

NSIS 安装包没有 Authenticode 发布者签名。遇到 SmartScreen 信誉提示时，请先取消，按上文核对来源和哈希。确认继续且系统提供该选项时，可对本次安装选择「更多信息 → 仍要运行」。智能应用控制或组织策略可能直接阻止安装。请保持系统防护开启，受管设备请联系管理员。若 Defender 报告恶意软件或哈希不匹配，请停止安装。

## Apple Silicon macOS

The 1.0.1 disk image is `Kairos_1.0.1_aarch64.dmg` for Apple Silicon. 1.0.1 的安装文件为 `Kairos_1.0.1_aarch64.dmg`，适用于 Apple Silicon。

The App uses an ad-hoc signature. It has neither a Developer ID signature nor Apple notarization. Open the DMG, drag Kairos to Applications and try opening it there. If you verified the download, trust its source and choose to proceed after the expected unidentified-developer warning, use **System Settings → Privacy & Security → Open Anyway**, when offered. Stop if macOS reports damage, malware or a modified app. A managed policy may prevent opening; keep Gatekeeper enabled. [Apple guide to safely opening apps](https://support.apple.com/en-us/102445)

App 采用 Ad-hoc 签名，没有 Developer ID 签名，也未经 Apple 公证。打开 DMG，将 Kairos 拖入「应用程序」并尝试启动。若已校验下载、确认来源可信，且系统仅提示无法验证开发者，可自行决定是否在「系统设置 → 隐私与安全性 → 仍要打开」允许本次运行。系统报告应用损坏、恶意软件或遭到修改时，请停止。设备管理策略可能禁止打开，请保持 Gatekeeper 开启。

## Upgrade / 升级

Users of a 1.0.0 preview or another build without App Updates need to install the first updater-enabled stable version manually. Keep the existing data, and export a backup from Settings before upgrading if needed. After that, **Settings → App Updates → Check for Updates** verifies the package and version using the app’s embedded Tauri Ed25519 public key. Platform policies can still affect installation or launch.

使用 1.0.0 预览版或其他不带应用内更新功能的版本，须手动覆盖安装首个支持更新的稳定版。请保留现有数据，如需备份可先在设置中导出。之后通过「设置 → 应用更新 → 检查更新」检查更新。应用会使用内置的 Tauri Ed25519 公钥校验更新包及其版本，系统策略仍可能影响安装或启动。

### Windows Low integrity / Windows 低完整性

If Setup reports Low integrity, your data and installed files are unchanged. If Downloads is restricted and your device permits installation, use your browser to download a fresh copy from the official release and choose a location approved for installers in **Save As**. Verify the download and open it in File Explorer. Keep Windows protections enabled. If device policy blocks the installation, contact your administrator. [Windows launch checks](../release-acceptance/WINDOWS_INSTALLER_INTEGRITY.md)

如果安装程序提示低完整性，原有数据和已安装文件保持原样。如果「下载」文件夹受限、但设备允许安装，请用浏览器从官方发布页重新下载，在「另存为」中选择设备允许存放安装包的位置。校验文件后用文件资源管理器打开。请保持 Windows 安全防护开启。如果设备策略禁止安装，请联系管理员。[Windows 安装验收](../release-acceptance/WINDOWS_INSTALLER_INTEGRITY.md)

### Windows upgrade backup / Windows 升级备份

Exit Kairos from its notification-area menu before running Setup from File Explorer in the account you normally use. Setup verifies a persistent database snapshot before replacing application files and checks that the installation target is writable. If Setup stops, open the diagnostic log at the path shown by the installer. Backup logs can be under `%LOCALAPPDATA%\app.kairos.desktop\installer-logs` or in the Windows temporary directory. Installation-target diagnostics have a separate `install-target-logs` directory. Keep the existing database and backups. [Backup locations and recovery](RELEASE_GUIDE.md#windows-upgrade-backups)

请从通知区域的 Kairos 菜单退出应用，再用平时使用 Kairos 的账户从文件资源管理器打开安装程序。安装器会在替换程序前验证持久化数据库快照，并检查目标位置是否可写。如果安装中止，请按安装器显示的路径打开诊断日志。备份日志可能位于 `%LOCALAPPDATA%\app.kairos.desktop\installer-logs` 或 Windows 临时目录，目标写入检查另有 `install-target-logs` 目录。请保留现有数据库和备份。[备份位置与恢复方法](RELEASE_GUIDE.md#windows-upgrade-backups)
