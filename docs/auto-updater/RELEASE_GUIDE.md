# Release a Kairos desktop version

1. Complete [key provisioning](KEY_MANAGEMENT.md).
2. Choose an unused, increasing `MAJOR.MINOR.PATCH`. Update `package.json`, both root version fields in `package-lock.json`, the Kairos package version in `src-tauri/Cargo.toml` and `src-tauri/Cargo.lock`, and `src-tauri/tauri.conf.json`. For 1.0.1, preserve the existing 1.0.0 tag and separate draft. Put user-facing notes under `## [MAJOR.MINOR.PATCH]` in the changelog. Include the one-time manual upgrade note for Preview users.
3. Merge the reviewed release changes and confirm the target commit on `main` passes CI. Push an annotated `vMAJOR.MINOR.PATCH` tag for that commit when you are ready to create its draft.
4. The `updater-release` environment allows only tags matching `v*`. If GitHub requests approval because required reviewers are configured, have a release maintainer approve the deployment. Before the signing jobs receive their credentials, preflight checks that the stable tag points to a commit in the history of `main` and that the version fields match the tag. Native Windows x64 and Apple Silicon jobs build and sign their artifacts and hand them to one aggregation job. It verifies each updater signature and signed version, produces a two-platform `latest.json` and `SHA256SUMS.txt`, then creates a draft release and verifies the uploaded asset metadata and digests. The checksum file covers the five native artifacts and the feed. The workflow also compares the uploaded checksum file digest with the local hash.
5. Confirm the production updater packages passed the native installation or replacement tests with isolated data. Review the [desktop checks that use the draft assets](../release-acceptance/UPDATER.md) and record any remaining interactive checks separately. Re-download the Windows setup EXE and its `.sig`, the macOS App archive and its `.sig`, the DMG, `latest.json` and `SHA256SUMS.txt`. GitHub's public updater URL becomes usable when the stable release is published and marked Latest. Publish only after maintainer approval.
6. Check the [public feed](https://github.com/YidanPan/Kairos/releases/latest/download/latest.json) after publication. Confirm the version, dates, actual inline signatures, and both HTTPS download URLs. Download the uploaded files and use `sha256sum -c SHA256SUMS.txt` from their directory. Check that the current release reports no newer version. Use an older updater-enabled build in an isolated profile to test an update to 1.0.1.

From the tagged checkout with Minisign installed, run `node scripts/release.mjs assemble vX.Y.Z native-artifacts release-verification 2026-01-01T00:00:00Z` with exactly the five native files in `native-artifacts` and the date of the tagged commit. This verifies the signatures and regenerates the feed and checksums. Running it in a new output directory with the same input files and date produces the same manifest and checksums.

If the workflow leaves an incomplete draft, keep it private. Inspect the logs, fix the cause and remove the incomplete draft before rerunning that tag's workflow. Keep its tag and any public release intact. Versioned GitHub URLs stay tied to their exact assets after publication.

The workflow verifies the production signatures, rejects tampered bytes and wrong signed versions, and exercises the same hosted native acceptance scripts as PR CI. The macOS job verifies the ad-hoc arm64 App and its icon in the DMG and update archive. The draft includes a bilingual distribution notice. Windows NSIS has no Authenticode publisher signature. macOS uses ad-hoc signing and has no Developer ID signature or Apple notarization. SmartScreen and Gatekeeper can still affect browser-downloaded installations. [Installation guide](INSTALLATION.md)

## Windows upgrade backups

The Windows installer first tries the configured backup directory. If no directory was configured, it tries `%APPDATA%\app.kairos.desktop\backups`. When this location is unusable, it tries `Kairos Upgrade Backups` under the current user's LocalAppData and then LocalAppDataLow. In the default Windows profile these paths are:

- `%LOCALAPPDATA%\Kairos Upgrade Backups`
- `%USERPROFILE%\AppData\LocalLow\Kairos Upgrade Backups`

Each candidate must pass a write, flush, reopen, read, and delete probe. The selected directory holds a complete SQLite snapshot that remains on disk across app and Windows restarts. The installer leaves the original backup preference unchanged. The installer details and log show the **Final snapshot path**. The log itself can be in the Windows temporary directory. If the installer cannot create and verify a persistent snapshot, it stops before replacing the application.

To recover the snapshot, find the reported `Kairos-*.sqlite3` file, open **Settings → Data and backups → Restore** in Kairos, and select the file. Review the preview before choosing **Merge** or **Replace**.

## Windows installer follow-up

The file replacement helper can roll back ordinary I/O errors while it is still running. A forced termination or power loss can leave a partially replaced installation. Keep interrupted-install recovery as a separate reliability task, starting with detection of leftover files and a verified reinstall path.

NSIS registers the application and writes shortcuts after replacing the payload. Track the consistency of those operations and their error reporting separately, including cases where the installation files are already in place. [Installer changes and review context](https://github.com/YidanPan/Kairos/pull/14)
