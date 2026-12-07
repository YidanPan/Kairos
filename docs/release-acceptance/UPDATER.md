# App updater release acceptance

Use disposable Windows and Apple Silicon profiles. Install an older updater-enabled test build, with a scratch copy of the same identifier's database. For 1.0.1, record the manual update path from the matching 1.0.0 Preview. Keep the official public feed check for after publication.

| Check | Evidence to capture |
| --- | --- |
| Artifacts | Tag and commit, Windows EXE and macOS App archive SHA-256, signature verification and signed versions, DMG hash, both manifest entries and their HTTPS URLs. |
| No update and errors | Same and older versions, no release notes, unavailable feed, malformed JSON, missing artifact and invalid signature. Verify the application stays usable and the existing installation still opens. |
| Consent and progress | An offer displays both versions, **Later** causes no download, and **Download and Install** displays progress with or without a known response size. |
| Windows installation | Confirm Kairos exits when handing off the update to NSIS. If an existing instance remains running or the installation target is locked, verify that setup stops safely. Check the pre-install snapshot, installer result and version after reopening. |
| Apple Silicon installation | A signed update installs the new App bundle. Test both **Restart Now** and reopening after deferring, and confirm the actual new version. |
| Data preservation | Before and after the update, compare a scratch fixture's tasks, subtasks, repeated tasks, completion history, reminder settings and other settings. Reopen schema 8 again and verify persistence. |
| Interrupted update | Interrupt a download and verify the old app and data are intact. Use only the disposable profile when testing an interrupted or failed native install. |

PR CI uses disposable Ed25519 keys to exercise the actual Tauri installer against the Windows runner's isolated historical installation and a temporary macOS App bundle. It checks that valid packages are accepted, a changed package is rejected, and fixture data remains intact. It also checks the macOS Ad-hoc signature, App content in the DMG and updater archive, and rejection of a tampered copy. This evidence covers the native install step independently of GitHub's public feed.

The tagged draft workflow runs those native checks again on the actual production-signed assets using the public key embedded in the source. The Windows run checks a fresh installation, a Preview upgrade and uninstall with isolated fixture data. The macOS run checks signature rejection, replacement of a disposable App bundle, unchanged database bytes and startup. These checks run offline for updater verification. They do not exercise the public feed or desktop shell prompts.

For interactive acceptance, use the [installation guide](../auto-updater/INSTALLATION.md) to check quarantined browser downloads and record SmartScreen or Gatekeeper behavior. Keep this separate from hosted results. After publication, verify the public feed, the latest version's no-update behavior, and the interactive download and restart from an older updater-enabled build.
