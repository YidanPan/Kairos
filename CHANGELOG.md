# Changelog

This file records notable changes to Kairos. It follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/). Preview tags identify the application version, platform where applicable, and preview number.

## Unreleased

## [1.0.1]

This stable candidate brings the existing dual-platform desktop features to the public release track. The earlier 1.0.0 draft is retained as a separate baseline.

### Fixed

- Windows Setup now reports restricted Low-integrity launches in English and Simplified Chinese, records the launch context, and stops before updating installed files. Ordinary Downloads launches keep the existing per-user installation flow without an elevation requirement.
- Covered fresh Windows installation directly from Downloads and in-place upgrades from the Preview. Setup verifies a persistent database backup before replacement and stops safely if the app, database, or installation files are in use or the backup cannot be verified.

### Included

- Windows 11 x64 and Apple Silicon macOS share the same local tasks, categories, subtasks, reminders, completion history, preferences, and backup and restore format.
- The official Kairos icon, Simplified Chinese and English, and Tauri Ed25519 update verification carry forward from the 1.0.0 baseline. Both production updater packages are verified against the embedded public key and their signed release version.

### Upgrade from a 1.0.0 preview

Download and install the stable version manually once to enable in-app updates. Keep your existing data. After installation, use **Settings → App Updates → Check for Updates** for newer stable versions.

从 1.0.0 预览版升级时，请手动下载安装稳定版一次，并保留原有数据。之后可通过「设置 → 应用更新 → 检查更新」获取新版。

## [1.0.0]

Kairos 1.0.0 is the retained stable-version draft baseline for Windows 11 x64 and Apple Silicon Macs.

### Upgrade from a 1.0.0 preview

Download and install the stable version manually once to enable in-app updates. Keep your existing app data and export a backup before upgrading if needed. After this upgrade, use **Settings → App Updates → Check for Updates** for newer stable versions.

从 1.0.0 预览版升级时，请手动下载安装稳定版一次，并保留原有数据。如需备份，可先在设置中导出。升级后，可以在「设置 → 应用更新 → 检查更新」获取后续稳定版本。

The Windows installer has no Authenticode publisher signature. The Apple Silicon App uses ad-hoc signing, with no Developer ID signature or Apple notarization. Verify downloads and follow the installation guide linked in the release.

### Added

- One application for Windows 11 x64 and Apple Silicon Macs, with a shared local database format.
- The official Kairos icon across the Windows application and NSIS installer and the macOS App and disk image.
- Simplified Chinese and English, with a system default and a saved language preference. Native menus and reminder text follow the selected language.
- Local task planning with categories, priorities, subtasks, scheduled dates, deadlines, recurring tasks, reminders, search and completion statistics.
- Export and restore local backups. Restore supports Merge and Replace with a safety snapshot.
- On-demand in-app update checks for Windows x64 and Apple Silicon. Downloaded update packages must pass Tauri Ed25519 signature and signed-version checks before installation.
- macOS application and menu-bar controls, native reminders, global shortcuts and window modes. Windows includes system-tray controls, native reminders and global shortcuts.
- A tag-triggered workflow for Windows and macOS draft releases, with signature verification, a shared updater feed and SHA-256 checksums.

### Fixed

- Windows upgrades verify a persistent database snapshot before replacing application files. The installer can use a fallback backup directory when the preferred location is unavailable.
- Windows setup checks the launch context and target permissions before file replacement and stops safely if the app is still running or a destination is locked or unwritable.

### Security

- Updated bundled SQLite to 3.54.1 and `cookie` to 0.18.3.
- Isolated external SQLite backups before preview. Restore uses the verified copy and rejects files that depend on WAL or journal sidecars.
- Updated the ESLint transitive dependency `cross-spawn` for [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) and [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh).

### Project infrastructure

- Added contributor documentation, the security policy, and GitHub issue and pull request templates.
- Added Ubuntu frontend CI and Windows x64 and Apple Silicon native CI, with weekly Dependabot updates for npm and Cargo.

## [1.0.0-macos-preview.1] - 2026-11-26

### Added

- Apple Silicon preview for macOS 12 and later, distributed as an ad hoc-signed disk image.
- macOS menu-bar controls, global shortcuts, four transparency presets, and Smart window mode with an app allowlist and fullscreen handling.

### Fixed

- Show empty deadline dates and times as unset when editing tasks.

## [1.0.0-preview.1] - 2026-11-22

### Added

- Unsigned Windows 11 x64 preview installer.
- Task planning with categories, priorities, separate scheduled dates and deadlines, subtasks, recurrence, and local history.
- Search and filters, reminders, completion statistics, and local backup and restore.
- Tray controls and global shortcuts. New tasks default to Today, and detail edits save together when confirmed.

[1.0.0-macos-preview.1]: https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-macos-preview.1
[1.0.0-preview.1]: https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-preview.1
