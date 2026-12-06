# Visual Asset Provenance Audit

**Current assets: PASS. Historical assets: `source-unverified`.**

## Current application icons

The maintainer supplied and selected the charcoal, ivory serif K, and champagne-to-copper time marks as the official Kairos icon. The reference attachment has SHA-256 `02c72845b0632cf21abc7553577e6c616b04a50ac4ef3078d36a18a323a86e93`. The editable [SVG master](../../src-tauri/icons/kairos-icon.svg) reconstructs the approved design with drawn paths and strokes. The shipped icons contain no raster from the reference, font outlines, palette swatches, or external resources. The previous geometric K and green dot design remains in Git history at the PR #9 merge commit `a757a8e`.

After `npm ci`, run `python scripts/generate-app-icons.py` with Python 3 and Pillow 11.3.0. The exporter renders the SVG with the locked Tauri CLI 2.12.6 and writes a comparison of both exports at 1024, 256, 128, 64, 32, and 16 px to `src-tauri/target/app-icon-preview.png`. The 16, 24, and 32 px variants use wider letter strokes and fewer, more widely spaced marks. The macOS exports use a transparent inset around the single rounded tile.

| File | Use |
| --- | --- |
| [`icon.png`](../../src-tauri/icons/icon.png) | 1024 px master export used by both READMEs |
| [`icon.ico`](../../src-tauri/icons/icon.ico) | Windows executable, installer, uninstaller, and the app's default window and tray icon |
| [`icon.icns`](../../src-tauri/icons/icon.icns) | macOS App and DMG volume icon, with 1× and Retina representations up to 1024 px |
| [`icon-macos.png`](../../src-tauri/icons/icon-macos.png) | 32 px macOS default window icon, also used by the menu bar |
| [`32x32.png`](../../src-tauri/icons/32x32.png), [`128x128.png`](../../src-tauri/icons/128x128.png), [`128x128@2x.png`](../../src-tauri/icons/128x128@2x.png) | Tauri's standard desktop PNG sizes |

The icon uses drawn paths with no bundled font or raster from the reference. The editable and generated app icon assets are included under [the project license](../../LICENSE).

See the [previous and official app icons](../screenshots/app-icon-comparison.png) on light and dark backgrounds. The Windows window and tray use the default window icon, sourced from the same ICO as the installation assets. The macOS window and menu bar use the dedicated small PNG, while the App and disk image use the ICNS. Both READMEs already reference the refreshed 1024 px PNG.

## Current README screenshots

Captured from the actual Windows x64 Tauri/WebView2 application at the `3c99433b08a46ff96bb30ce3034a3a82443754d6` product-source baseline, with the new icon resources. The capture build changed the application identifier to `app.kairos.docs.capture` and redirected Tauri app directories to a fresh worktree staging folder. The product source and frontend behavior were used directly. Only synthetic tasks were seeded in the staging database. The executable used for capture had SHA-256 `516bbe2e63dde4c8539653dba7a34332a9b21b0fb99019143254ce7e4c5602c9`.

The screenshots contain Kairos project UI and synthetic task data, and are included under [the project's MIT license](../../LICENSE). Settings shows a capture of the upper part of the actual window.

| File | Dimensions | SHA-256 |
| --- | --- | --- |
| [today.png](../screenshots/today.png) | 638 × 747 | `6cefbf7fa0346adaf6450dae91c8bb0868a9007ebf70f26c971d50381e232c55` |
| [task-details.png](../screenshots/task-details.png) | 638 × 686 | `f758c4983f0907264ee6d545095b0232f2f40e89dd892da1873a5d6fa90fa16a` |
| [settings.png](../screenshots/settings.png) | 638 × 640 | `4866a90fed1d263dd6822f34ef9f4f796aefc8a7a2a246ceafa1cc5b3e0b3d09` |

## Historical application icons

| File | First tracked commit | Date | Provenance status |
| --- | --- | --- | --- |
| `icon.ico` | `104f796` | 2026-11-21 | `source-unverified` |
| `icon.png` | `1de9e4d` | 2026-11-24 | `source-unverified` |
| `icon.icns` | `1de9e4d` | 2026-11-24 | `source-unverified` |

The icon depicts a white K on a dark rounded-square background. The tracked repository contained no editable source artwork, and the image metadata reviewed provided no authorship information.

## Historical README screenshots

All three screenshots first appear in the repository history in `9c7f187` on 2026-11-22. They depict the Kairos application. The accessible image metadata provided no author, capture date, or editing software.

| File | Dimensions | Provenance status |
| --- | --- | --- |
| `today.png` | 765 × 818 | `source-unverified` |
| `task-details.png` | 765 × 1080 | `source-unverified` |
| `settings.png` | 765 × 761 | `source-unverified` |

## Findings and release disposition

Git records establish when these files entered the repository and the Git identities associated with the commits. Authorship and permission to redistribute still require independent evidence. The tracked documentation provided no identifiable external asset source or third-party attribution.

The current branch uses the documented replacements. The previous files are retained in Git history, and their `source-unverified` status applies to historical copies and any previews that carried them. The [distribution audit](LICENSE_AUDIT.md) records the remaining release gates.
