# Visual Asset Provenance Audit

**Current assets: PASS. Historical assets: `source-unverified`.**

## Current application icons

The editable [Kairos vector source](../../src-tauri/icons/kairos-icon.svg) was drawn for this PR with geometric paths and a dot. It uses no imported images, fonts, or third-party design assets. The vector source and rendered project assets are included under [the project's MIT license](../../LICENSE).

Run `npm run tauri icon -- src-tauri/icons/kairos-icon.svg --output src-tauri/target/final-release-icons` with the locked Tauri CLI 2.12.6. The release uses the generated [Windows ICO](../../src-tauri/icons/icon.ico), [PNG](../../src-tauri/icons/icon.png), and [macOS ICNS](../../src-tauri/icons/icon.icns). Their maximum sizes are 256 × 256, 512 × 512, and 1024 × 1024 respectively. Both READMEs reference the current PNG.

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
