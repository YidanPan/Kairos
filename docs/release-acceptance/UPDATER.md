# App updater release acceptance

Use disposable Windows and Apple Silicon profiles. Install an older updater-enabled test build, with a scratch copy of the same identifier's database. The 1.0.0 previews can be used for the first manual upgrade check.

| Check | Evidence to capture |
| --- | --- |
| Artifacts | Tag and commit, Windows EXE and macOS App archive SHA-256, signature verification and signed versions, DMG hash, both manifest entries and their HTTPS URLs. |
| No update and errors | Same and older versions, no release notes, unavailable feed, malformed JSON, missing artifact and invalid signature. Verify the application stays usable and the existing installation still opens. |
| Consent and progress | An offer displays both versions, **Later** causes no download, and **Download and Install** displays progress with or without a known response size. |
| Windows installation | A signed update launches NSIS and closes the running app. Verify the configured pre-install snapshot, installer result, reopening and the actual new version. |
| Apple Silicon installation | A signed update installs the new App bundle. Test both **Restart Now** and reopening after deferring, and confirm the actual new version. |
| Data preservation | Before and after the update, compare a scratch fixture's tasks, subtasks, repeated tasks, completion history, reminder settings and other settings. Reopen schema 8 again and verify persistence. |
| Interrupted update | Interrupt a download and verify the old app and data are intact. Use only the disposable profile when testing an interrupted or failed native install. |

PR CI exercises signature verification and tamper rejection with disposable keys and builds both artifact types. Its native smoke checks use isolated data. The production tag, production signing secrets, public feed and complete interactive update from an older signed build require release acceptance.
