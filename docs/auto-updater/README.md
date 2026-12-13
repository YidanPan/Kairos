# Kairos app updates

Windows x64 and Apple Silicon users can use **Settings → App Updates → Check for Updates** after installing the first stable version with this feature. Follow the current release's installation instructions if you have a 1.0.0 preview or a build without **App Updates**. Those installations need one manual upgrade.

Kairos checks the public [GitHub Releases update feed](https://github.com/YidanPan/Kairos/releases/latest/download/latest.json) on demand. Version 1.1.0 also lets users enable a check at startup and every 24 hours in App Updates. This preference is off by default. Enabling it checks immediately. Disabling it cancels future scheduled checks. The task panel displays an offer without starting a download. It offers newer stable versions and presents their release notes. **Download and Install** starts the download. **Later** discards the offer, and the next check can fetch it again. If the feed has no notes, the panel says so. A feed that has yet to be published appears as a check error.

| Platform | Updates | After download |
| --- | --- | --- |
| Windows x64 | The signed NSIS setup EXE | Kairos hands off to the visible NSIS installer and closes. NSIS keeps the existing pre-install SQLite safety snapshot. Follow the installer if it reports a failure. |
| Apple Silicon | The signed `Kairos.app.tar.gz` | Kairos saves a backup and Tauri installs the replacement app bundle. Choose **Restart Now** or return to your work and reopen Kairos when ready. Use the DMG for manual installation. |

See the [installation guide](INSTALLATION.md) for checksum verification, SmartScreen and Gatekeeper. Windows NSIS has no Authenticode publisher signature. The Apple Silicon App uses ad-hoc signing and has no Apple notarization.

The HTTPS client is configured in Rust for both requests and redirects. Tauri verifies the signed package and its version before installation. The update keeps the identifier `app.kairos.desktop`. The existing data path, backup code and database migrations remain in use. Before a manual upgrade, you can use **Settings → Data → Export Backup**.

If a check or download fails, verify connectivity and try again. If the signature check fails, the update is rejected. Use the official [GitHub Releases page](https://github.com/YidanPan/Kairos/releases) for a manual upgrade and report persistent errors without attaching your database. A Windows installer failure is reported by NSIS after handoff. A macOS restart failure can be resolved by quitting and reopening the installed app.

[Release procedure](RELEASE_GUIDE.md) · [Signing keys](KEY_MANAGEMENT.md) · [Desktop acceptance](../release-acceptance/UPDATER.md)
