<p align="center">
  <img src="src-tauri/icons/icon.png" width="88" height="88" alt="Kairos">
</p>

<h1 align="center">Kairos</h1>

<p align="center"><strong>At your own pace.</strong></p>

<p align="center">Kairos is a personal desktop companion for organizing tasks and everyday life.<br>Plan your days from a compact panel and keep your task data on your device.</p>

<p align="center">
  <a href="https://github.com/YidanPan/Kairos"><img src="https://img.shields.io/github/stars/YidanPan/Kairos?style=flat&amp;label=Stars&amp;color=53606b" alt="GitHub stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/YidanPan/Kairos?style=flat&amp;label=License&amp;color=53606b" alt="MIT license"></a>
  <a href="https://github.com/YidanPan/Kairos/actions/workflows/windows-build.yml?query=branch%3Acodex%2Fmacos-preview"><img src="https://img.shields.io/github/actions/workflow/status/YidanPan/Kairos/windows-build.yml?branch=codex%2Fmacos-preview&amp;event=push&amp;style=flat&amp;label=Windows%20preview%20build" alt="Windows preview build status"></a>
  <a href="https://github.com/YidanPan/Kairos/actions/workflows/macos-build.yml?query=branch%3Acodex%2Fmacos-preview"><img src="https://img.shields.io/github/actions/workflow/status/YidanPan/Kairos/macos-build.yml?branch=codex%2Fmacos-preview&amp;event=push&amp;style=flat&amp;label=macOS%20preview%20build" alt="macOS preview build status"></a>
</p>

<p align="center">
  <a href="#download"><img src="https://img.shields.io/badge/Preview%20platforms-Windows%20x64%20%2F%20Apple%20Silicon-53606b?style=flat" alt="Windows x64 and Apple Silicon preview platforms"></a>
  <a href="#architecture"><img src="https://img.shields.io/badge/Tauri-2-53606b?style=flat" alt="Tauri 2"></a>
  <a href="#architecture"><img src="https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript-53606b?style=flat" alt="React and TypeScript frontend"></a>
</p>

<p align="center">
  <a href="#preview">Preview</a> ·
  <a href="#download">Download</a> ·
  <a href="#development">Development</a> ·
  <a href="README.zh-CN.md">简体中文</a>
</p>

## Preview

<p align="center">
  <a href="docs/screenshots/today.png"><img src="docs/screenshots/today.png" width="500" alt="Kairos in light mode with a greeting, daily progress, and tasks grouped into Today, Upcoming, and No Date"></a>
</p>

<p align="center"><sub>The Windows desktop app, shown with sample tasks.</sub></p>

<p align="center">
  <a href="docs/screenshots/task-details.png"><img src="docs/screenshots/task-details.png" width="250" alt="Kairos task details showing priority, category, schedule, and due date"></a>
  <a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="250" alt="Kairos settings for appearance, the daily greeting, and startup behavior"></a>
</p>

<p align="center"><sub>Task details and settings from the same desktop build.</sub></p>

## Features

### Shared features

| Feature | What you can do |
| --- | --- |
| **Task management** | Add tasks and subtasks, organize them by category and priority, and revisit completed or trashed tasks. |
| **Scheduling** | Set a day to work on a task and a separate deadline, or repeat it daily, weekly, or monthly. |
| **Reminders & notifications** | Set task reminders, review them in the inbox, and snooze them when you need more time. |
| **Search & statistics** | Find tasks by title or notes, filter the board, and review completion activity. |
| **Backup & restore** | Export local snapshots and restore data with Merge or Replace. |

### Desktop integration

The frameless panel supports themes, transparency, global shortcuts, and launch at sign-in. Windows provides system-tray controls, native reminders, and Desktop, Smart, and Always on Top window modes. Apple Silicon Macs provide menu-bar controls, native reminders, four transparency presets, and Normal, Smart, and Always on Top modes.

## Download

Both desktop platforms share this source tree. Stable downloads are listed on GitHub Releases after publication. The original preview builds remain available at the links below. [GitHub Releases](https://github.com/YidanPan/Kairos/releases)

**Windows 11 x64.** Download `Kairos_1.0.0_x64-setup.exe`, run it, then open Kairos from the Start menu. The NSIS installer has no Authenticode publisher signature and may trigger SmartScreen. It downloads WebView2 if needed. Windows ARM64 remains unverified. [Windows preview release](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-preview.1)

**Apple Silicon · macOS 12 or later.** Download `Kairos_1.0.0_aarch64.dmg`, open it, and drag Kairos into Applications. The App uses ad-hoc signing, with no Developer ID signature or Apple notarization. Gatekeeper may prompt on first launch. [macOS preview release](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-macos-preview.1) · [macOS preview guide](https://github.com/YidanPan/Kairos/blob/v1.0.0-macos-preview.1/docs/macos-preview.md)

Verify release checksums before opening the installer. If you are upgrading from a 1.0.0 preview, install the first updater-enabled stable version manually once. [Installation and security prompts](docs/auto-updater/INSTALLATION.md)

## Getting started

1. Select **+** to add a task to **Today**. Open the task to edit its details and select **Confirm** to save the changes together. **Cancel**, Esc, or closing the dialog discards the draft.
2. Use **More → Categories** to manage categories, **More → Statistics** to review activity, and **Reminders** to review or snooze alerts. Set a greeting that lasts until local midnight in **Settings → Appearance**.
3. Use **Settings → Data and backups** to export or restore a snapshot. **Merge** preserves local edits and adds missing tasks. **Replace** creates a safety backup before restoring the selected snapshot. Kairos keeps up to 30 daily automatic backups. Import a standalone SQLite backup exported by Kairos. Databases with WAL, SHM, or journal sidecars must be exported as a standalone backup first.

On Windows, if the installer cannot write to the configured backup folder, it can save a verified upgrade snapshot in a persistent folder under your Windows profile. Open the path reported by the installer or its log, then select the `Kairos-*.sqlite3` file in **Settings → Data and backups → Restore**. The temporary installer log and the snapshot are separate files. [Windows upgrade backup locations](docs/auto-updater/RELEASE_GUIDE.md#windows-upgrade-backups)

<details>
<summary>Desktop controls and shortcuts</summary>

Closing the panel hides it in the Windows tray or macOS menu bar so reminders keep running. Use that menu to reopen the panel, restore mouse interaction, or quit. **Settings → Behavior** controls launch at sign-in, the startup page, and window mode.

| Windows | macOS | Action |
| --- | --- | --- |
| Ctrl+Alt+Shift+T | Command+Option+Shift+T | Show or hide Kairos |
| Ctrl+Alt+Shift+N | Command+Option+Shift+N | Quick Add |
| Ctrl+Alt+Shift+F | Command+Option+Shift+F | Search |
| Ctrl+Alt+Shift+S | Command+Option+Shift+S | Open Settings |
| Ctrl+Alt+Shift+R | Command+Option+Shift+R | Restore mouse interaction |

</details>

## Architecture

| Layer | Role |
| --- | --- |
| **Frontend** | React and TypeScript render the panel and task views. Vite handles development and builds. |
| **Backend** | Rust implements Tauri commands, task operations, and database migrations. |
| **Local database** | SQLite stores tasks, schedule history, and preferences on the device. |
| **Desktop runtime** | Tauri 2 connects the WebView to native windows, the Windows tray, the macOS menu bar, and the Rust backend. |

[Architecture and local data](docs/architecture.md)

Kairos uses zero-cost distribution. Windows releases can show a SmartScreen warning for the unsigned NSIS installer. Apple Silicon releases use ad-hoc signing and can show a Gatekeeper warning because they have no Developer ID signing or Apple notarization. Verify the installer and use the per-app approval only if appropriate. [Installation and security prompts](docs/auto-updater/INSTALLATION.md)

## App updates

Users of the 1.0.0 previews need to install the first updater-enabled stable release manually. After that, use **Settings → App Updates → Check for Updates**. Kairos shows the release notes and waits for your confirmation before downloading. Updates preserve the application identifier and its local data directory. [Update guide](docs/auto-updater/README.md)

## Interface language

Choose **System Default**, **简体中文**, or **English** under **Settings → Language**. The choice is saved and takes effect immediately. System Default follows the operating system and uses English for unsupported languages. [Internationalization guide](docs/internationalization.md)

## Development

Install Git, Node.js (`^20.19.0 || ^22.13.0 || >=24`), and Rust with `rustfmt`. CI uses Node.js 24.15.0 and Rust 1.100.0.

- **Windows 11 x64** uses the Rust MSVC toolchain, Microsoft C++ Build Tools with **Desktop development with C++** and the Windows SDK, and Microsoft Edge WebView2. For packaging, install the [pinned NSIS plugin build prerequisites](src-tauri/windows/nsis-plugin/README.md).
- **Apple Silicon macOS** uses the arm64 Rust toolchain and Xcode command-line tools. See the [macOS build and desktop checklist](docs/macos-preview.md).
- See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for platform setup.

Run from the repository root.

~~~sh
npm ci
npm run tauri dev
npm run lint
npm test
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo test --manifest-path src-tauri/Cargo.toml --locked
~~~

To build the native package, run the matching command on the target platform.

~~~powershell
npm run tauri build -- --ci --no-sign --target x86_64-pc-windows-msvc -- --locked
~~~

~~~sh
npm run tauri build -- --ci --no-sign --target aarch64-apple-darwin -- --locked
~~~

The Windows installer is under `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/`. The macOS app and disk image are under `src-tauri/target/aarch64-apple-darwin/release/bundle/`. CI checks the frontend on Ubuntu and tests and builds on both native platforms. The badges above track the earlier preview build workflows.

## Project links

- [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md)
- [Product requirements](PRD.md) · [Development workflow](DEVELOPMENT_RULES.md) · [Development and verification progress](docs/progress.md)
- [Changelog](CHANGELOG.md) · [Releases](https://github.com/YidanPan/Kairos/releases) · [Issues](https://github.com/YidanPan/Kairos/issues)

## License

Kairos is available under the [MIT License](LICENSE). See the [third-party notices](THIRD_PARTY_NOTICES.md) for dependency terms.
