# Changelog

This file records notable changes to Kairos. It follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/). Preview tags identify the application version, platform where applicable, and preview number.

## Unreleased

### Added

- Manual in-app update checks for Windows x64 and Apple Silicon, with signed downloads, install confirmation, and macOS restart controls.
- A tag-triggered workflow for Windows and macOS draft releases with Ed25519 updater verification and explicit platform signing notices. Users upgrading from a 1.0.0 preview must manually install the first updater-enabled release.

- Contributor documentation, a security policy, and GitHub issue and pull request templates.
- Pull request and `main` CI for Ubuntu frontend checks and Windows x64 and Apple Silicon native tests and builds, plus weekly Dependabot rules for npm and Cargo.

### Changed

- Integrated Windows and Apple Silicon in one source tree. Updated both READMEs while preserving the separately tagged preview downloads.

### Security

- Updated bundled SQLite to 3.54.1 and cookie to 0.18.3.
- Isolated external SQLite backups before preview. Restore uses the checked snapshot and rejects files that require WAL or journal sidecars.

- Updated `cross-spawn`, a transitive dependency of ESLint, to address [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) and [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh).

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
