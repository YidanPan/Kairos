<p align="center">
  <img src="https://raw.githubusercontent.com/YidanPan/Kairos/b5e7a24d96b9327a399bd26ed33f923d690cf97e/src-tauri/icons/icon.png" width="88" height="88" alt="Kairos">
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

<p align="center"><sub>The Today panel in the Windows preview, shown with sample tasks.</sub></p>

<p align="center">
  <a href="docs/screenshots/task-details.png"><img src="docs/screenshots/task-details.png" width="198" height="280" alt="Task details with priority, category, dates, notes, subtasks, and a Confirm button"></a>
  <a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="281" height="280" alt="Dark-mode settings for appearance, today's greeting, and window behavior"></a>
</p>

<p align="center"><sub>Task details and dark-mode settings from the same preview.</sub></p>

## Features

### Windows source on `main`

| Feature | What you can do |
| --- | --- |
| **Task management** | Add tasks and subtasks, organize them by category and priority, and revisit completed or trashed tasks. |
| **Scheduling** | Set a day to work on a task and a separate deadline, or repeat it daily, weekly, or monthly. |
| **Desktop panel** | Move or resize the frameless panel and adjust its theme and transparency. |

### Also in the tagged Windows preview

| Feature | What you can do |
| --- | --- |
| **Reminders & notifications** | Set task reminders, review them in the inbox, and snooze them when you need more time. |
| **Search & statistics** | Find tasks by title or notes, narrow the board with filters, and review completion activity. |
| **Desktop integration** | Reopen the panel from the system tray, use global shortcuts, and set Kairos to open at sign-in. |
| **Backup & restore** | Create or export local snapshots and restore data with Merge or Replace. |

## Download

Both downloads are prereleases. The Apple Silicon desktop implementation is in its release tag. The default branch is the Windows source described above.

**Windows 11 x64.** Download `Kairos_1.0.0_x64-setup.exe`, run it, then open Kairos from the Start menu. The unsigned installer may trigger SmartScreen. It downloads WebView2 if needed. Windows ARM64 remains unverified. [Windows preview release](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-preview.1)

**Apple Silicon · macOS 12 or later.** Download `Kairos_1.0.0_aarch64.dmg`, open it, and drag Kairos into Applications. The preview uses an ad hoc signature and is awaiting Apple notarization. macOS may show a security notice on first launch. [macOS preview release](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-macos-preview.1) · [macOS preview guide](https://github.com/YidanPan/Kairos/blob/v1.0.0-macos-preview.1/docs/macos-preview.md)

## Getting started

**From `main`.** Click **+** or press **Ctrl+N** to add a task. It starts in **No Date**. Open a task to change its title, dates, notes, category, or repeat rule. Edits save as you go. Use **Categories** on the toolbar to manage categories.

**In the Windows preview.** New tasks start in **Today**. Select **Confirm** to save task edits together. **Cancel**, Esc, or closing the dialog discards the draft. Use **More → Categories** to manage categories, **More → Statistics** to review activity, and **Reminders** to review or snooze alerts. Set a greeting until local midnight in **Settings → Appearance**. Use **Settings → Data and backups** to export or restore a snapshot. **Merge** preserves local edits and adds missing tasks. **Replace** saves a copy of current data before restoring the selected snapshot. Kairos keeps up to 30 daily automatic backups.

<details>
<summary>Windows preview controls</summary>

Closing the panel hides it in the tray so reminders keep running. Use the tray to reopen the panel, restore mouse interaction, or quit. **Settings → Behavior** controls launch at sign-in, the startup page, and window mode.

| Shortcut | Action |
| --- | --- |
| Ctrl+Alt+Shift+T | Show or hide Kairos |
| Ctrl+Alt+Shift+N | Quick Add |
| Ctrl+Alt+Shift+F | Search |
| Ctrl+Alt+Shift+S | Open Settings |
| Ctrl+Alt+Shift+R | Restore mouse interaction |

</details>

## Architecture

| Layer | Role |
| --- | --- |
| **Frontend** | React and TypeScript render the panel and task views. Vite handles development and builds. |
| **Backend** | Rust implements Tauri commands, task operations, and database migrations. |
| **Local database** | SQLite stores tasks, schedule history, and preferences on the device. |
| **Desktop runtime** | Tauri 2 connects the WebView to the native window, system tray, and Rust backend. |

[Architecture and local data](docs/architecture.md)

## Development

The default branch targets Windows 11 x64. Install Git, Node.js (`^20.19.0 || ^22.13.0 || >=24`), the Rust MSVC toolchain with `rustfmt`, Microsoft C++ Build Tools with the **Desktop development with C++** workload and Windows SDK, and Microsoft Edge WebView2. The CI configuration uses Node.js 24.15.0 and Rust 1.100.0. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/#windows)

Run from the repository root.

~~~powershell
npm ci
npm run tauri dev
~~~

Run the checks and build the optimized, unbundled Windows executable.

~~~powershell
npm run lint
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml --locked
npm run tauri build -- --no-bundle
~~~

Run `cargo fmt --all -- --check` from `src-tauri/`. The workflow configuration for `main` covers frontend checks on Ubuntu and Rust checks on Windows x64. The badges above track the published repository’s separate preview workflows.

## Project links

- [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security policy](SECURITY.md)
- [Product requirements](PRD.md) · [Development workflow](DEVELOPMENT_RULES.md) · [Development and verification progress](docs/progress.md)
- [Changelog](CHANGELOG.md) · [Releases](https://github.com/YidanPan/Kairos/releases) · [Issues](https://github.com/YidanPan/Kairos/issues)

## License

Kairos is available under the [MIT License](LICENSE). See the [third-party notices](THIRD_PARTY_NOTICES.md) for dependency terms.
