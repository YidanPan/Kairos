# Changelog

This file records notable changes to Kairos. It follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/). Preview tags identify the application version, platform where applicable, and preview number.

## Unreleased

## [1.1.5] - 2026-12-28

- Fixed the white Windows frame and square backdrop at the corners. On Windows 11, Liquid Glass softens the desktop behind the panel while keeping its colors visible.
- Refined the light and dark glass controls, switches and scrollbar. Existing appearance choices are preserved.
- On 1.0.1 through 1.1.4, use Settings → App Updates → Check for Updates. Users of 1.0.0 previews need to install a stable version manually once.

### 中文说明

- 修复 Windows 面板白边和圆角外的方块。Windows 11 上的液态玻璃会柔化背后的文字和图案，保留背景色彩。
- 调整浅色和深色玻璃的高光、开关和滚动条。更新保留原有外观选择。
- 1.0.1、1.1.0、1.1.1、1.1.2、1.1.3 和 1.1.4 用户可在「设置 → 应用更新 → 检查更新」中升级。1.0.0 预览版用户需手动安装一次正式版。

## [1.1.4] - 2026-12-27

- Choose Settings → Appearance → Transparency → Liquid Glass for a frosted surface in light or dark mode. Your existing selection stays in place after updating.
- All five appearances share the same rounded corners. Drag any corner to resize the panel as before.
- On 1.0.1 through 1.1.3, use Settings → App Updates → Check for Updates. Users of 1.0.0 previews need to install a stable version manually once.

### 中文说明

- 在「设置 → 外观 → 透明度」新增「液态玻璃」，可选浅色或深色主题。升级后保留原有选择。
- 五种外观统一使用更柔和的圆角，四个角都可以拖动调整大小。
- 1.0.1、1.1.0、1.1.1、1.1.2 和 1.1.3 用户可在「设置 → 应用更新 → 检查更新」中升级。1.0.0 预览版用户需手动安装一次正式版。

## [1.1.3] - 2026-12-26

- Compact keeps your daily greeting and shows today's progress once. A small arrow marks rescheduled tasks.
- Drag a border or corner to resize the panel. Each layout remembers your chosen height per display. Scroll longer lists or double-click a border to restore automatic height.
- On 1.0.1 through 1.1.2, use Settings → App Updates → Check for Updates. Users of 1.0.0 previews need to install a stable version manually once.

### 中文说明

- 紧凑模式保留默认问候语和自定义问候语，精简今日进度，顺延任务用小箭头标记。
- 修复拖动边框时高度跳变的问题。各模式按显示器分别记住手动高度，任务多时可滚动查看。双击窗口边缘可恢复自动调整高度。
- 1.0.1、1.1.0、1.1.1 和 1.1.2 用户可在「设置 → 应用更新 → 检查更新」中升级。1.0.0 预览版用户需手动安装一次正式版。

## [1.1.2] - 2026-12-26

- Quick Add better understands Chinese dates, times, reminders and recurring weekdays. Check the preview before saving.
- Press Shift+Enter to add another task. Double-click a title or press F2 to rename it. Enter saves and Esc cancels.
- Undo the last completion within eight seconds with Ctrl+Z or Command+Z. Text fields keep their own undo.
- Visible additions no longer push the list down. Hover details stay within their row and small windows have more room for tasks.
- On 1.0.1, 1.1.0 or 1.1.1, use Settings → App Updates → Check for Updates. Users of 1.0.0 previews need to install a stable version manually once.

### 中文说明

- 快速添加能更准确地区分「今晚八点半」「下周五」「每周一、三、五」和「整理三点建议」。输入「十五分钟后提醒我喝水」可直接设置提醒。
- 按 Shift+Enter 保存并继续录入。双击标题或选中标题后按 F2 可原地改名，回车保存，Esc 取消。
- 勾错任务后，8 秒内可按 Ctrl+Z 撤销，Mac 使用 Command+Z。输入框内仍然撤销文字编辑。
- 刚添加的任务在列表中可见时不再显示提示条。悬停信息留在当前行，小窗口可显示更多任务。
- 1.0.1、1.1.0 和 1.1.1 用户可在「设置 → 应用更新 → 检查更新」中升级。1.0.0 预览版用户需手动安装一次正式版。

## [1.1.1] - 2026-12-13

- Check off a task to strike through its title and slide the row left. The next task moves up. With reduced motion enabled, completed rows disappear immediately.
- The add button, progress bar and completion checkmark share an indigo accent in light and dark modes.
- Undo is now beside the add button. The completion banner no longer pushes the list down. Completed tasks remain in your history.
- On 1.0.1 or 1.1.0, use Settings → App Updates → Check for Updates. Users of 1.0.0 previews need to install a stable version manually once.

### 中文说明

- 勾选任务后，标题划线，整行向左滑出，下方任务自动补位。开启系统的减弱动态效果后，任务直接收起。
- 新增按钮、进度条和完成勾选统一使用靛紫色，深色模式下使用更明亮的浅紫色。
- 移除占用整行的完成提示。「撤销」移到顶部加号旁，完成记录仍保存在「已完成」中。
- 1.0.1 和 1.1.0 用户可在「设置 → 应用更新 → 检查更新」中升级。1.0.0 预览版用户需手动安装一次正式版。

## [1.1.0] - 2026-12-12

### In-app updates and planning

- In Kairos 1.0.1, open Settings → App Updates → Check for Updates and choose Download and Install. In 1.1.0 you can enable automatic checks at startup and every 24 hours. The panel shows a new release when available. Downloads and installation still require confirmation.
- Try quick entry, a 24-hour deadline preview, compact and focus layouts, batch rescheduling and undo for recent completions.
- See 28 days of activity and plan completion. Archived lists now load one page at a time. Merging a backup after permanently deleting a task preserves completion counts.
- Exchange active tasks as JSON, CSV, Markdown or iCalendar. Password-protected exports and manual shared-folder merges are available in Data and backups. Merges add missing tasks only. Local databases and automatic backups remain unencrypted.

### Upgrade notes

Back up before upgrading. The app saves a local pre-upgrade snapshot before migrating to schema 9. Older builds cannot open the upgraded file. Users of the 1.0.0 previews need to install the stable version manually once.

### 中文说明

1.0.1 用户可在「设置 → 应用更新 → 检查更新」中选择下载并安装。升级至 1.1.0 后，可开启启动时和每 24 小时自动检查，发现新版时主面板会提示。下载和安装仍需确认。

- 支持快速录入、临近截止提醒、紧凑和专注模式、批量改期及完成撤销。
- 增加近 28 天统计和历史分页，修复从备份合并已永久删除的任务后完成次数异常的问题。
- 支持任务文件、日历、手动加密导出及共享文件夹合并。共享合并只补入缺失任务，不传播修改和删除。本机数据库和自动备份仍为明文。

升级前请备份。数据库迁移至版本 9 前会另存本地快照，旧版无法直接打开升级后的数据库。1.0.0 预览版用户需手动安装一次稳定版。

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
