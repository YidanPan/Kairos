# Contributing to Kairos

Kairos is a local-first desktop task manager built with React, TypeScript, Vite, Tauri 2, Rust, and SQLite. The [architecture notes](docs/architecture.md) describe how the frontend, desktop runtime, and database fit together. Check the [code of conduct](CODE_OF_CONDUCT.md) before participating.

## Report a bug or propose a feature

- Search [open and closed issues](https://github.com/YidanPan/Kairos/issues?q=is%3Aissue) for an existing report. For a bug, include the release tag or commit, operating system and architecture, reproducible steps, and what you expected and observed. Use the [bug report form](https://github.com/YidanPan/Kairos/issues/new?template=bug_report.yml).
- For a feature, describe the problem, your proposal, alternatives you considered, and how it would help. Discuss larger UI, schema, or platform changes in an issue before implementing them. Use the [feature request form](https://github.com/YidanPan/Kairos/issues/new?template=feature_request.yml).
- Use sample task data. Remove task titles and notes, database contents, credentials, and other sensitive information from logs, screenshots, and files. Keep database and backup files off GitHub. Follow the [security policy](SECURITY.md) for vulnerabilities.

## Set up a local checkout

1. Fork [YidanPan/Kairos](https://github.com/YidanPan/Kairos) on GitHub, then replace `YOUR-USERNAME` below with your GitHub username.

   ```sh
   git clone https://github.com/YOUR-USERNAME/Kairos.git
   cd Kairos
   git remote add upstream https://github.com/YidanPan/Kairos.git
   git fetch upstream
   git switch -c fix/short-description upstream/main
   ```

   The default branch contains the Windows desktop source through Phase 4. For a preview-only bug, reproduce it from the [matching release tag](https://github.com/YidanPan/Kairos/releases) and agree on the PR base with the maintainer.

2. Install Git, Node.js, and Rust using the [platform requirements in the README](README.md#development). CI uses Node.js 24.15.0 and Rust 1.100.0. Install the Rust formatter with `rustup component add rustfmt`.
3. Run the following from the repository root.

   ```sh
   npm ci
   npm run tauri dev
   ```

   `npm run dev` starts the Vite frontend alone. Use `npm run tauri dev` for desktop commands, database behavior, and operating-system integration. Development builds use the same app identifier as the preview. Use a disposable Windows account or profile when testing data changes or switching between source and the previews. Current source uses schema 4 and refuses to open a newer preview database.

## Run the checks

Run these commands from the repository root.

```sh
npm run lint
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml --locked
```

Run formatting from the Rust crate directory, which contains `Cargo.toml`.

```sh
cd src-tauri
cargo fmt --all -- --check
cd ..
```

`npm test` covers task and window logic. The Rust suite covers persistence, migrations, task changes, subtasks, recurrence, and history. For changes involving a native interaction, test that interaction with sample data on the affected OS. Record the OS and architecture and which checks you ran. The [Windows verification log](docs/progress.md) gives examples. An Apple Silicon build and desktop checks belong to the preview source.

## Prepare a pull request

- Follow the existing TypeScript, ESLint, and Rust formatting conventions. Keep React and Tauri command changes consistent across their shared types and keep SQLite access in Rust. Add new migrations after the existing ones and test upgrades from prior schemas when changing storage.
- Use a short descriptive branch name such as `fix/reminder-snooze` or `docs/windows-setup`. Write specific commit subjects such as `fix: preserve reminder state after snooze`. Keep each PR focused on a single change.
- Add or update tests when behavior changes. Update both READMEs when shared user or setup instructions change. Describe user-visible changes under **Unreleased** in the changelog.
- Push the branch to your fork and open a PR against `main`, or the preview branch agreed in the issue. Use the PR template and link the issue, describe the change and test results, and include screenshots for visible changes where useful. Mark checks you did not run.
- Maintainers review scope, correctness, data compatibility, and the verification evidence. Resolve review feedback and rerun affected checks after updates. A maintainer merges after review and passing required CI checks. Native desktop testing is also expected for changes that depend on the OS.

## Prepare a preview or stable release

1. Pick the commit and verify the intended version in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, and the Tauri configuration. Move the relevant Unreleased entries into a dated changelog section and record the release tag.
2. Work from the release commit. Use the platform build and packaging instructions at that revision. The current default branch builds an unbundled Windows executable. For a tagged preview or future release, verify each intended installer and the affected desktop flows, including upgrade and data retention. Record actual results and open checks.
3. Review [third-party notices](THIRD_PARTY_NOTICES.md) against the shipped builds. Distribute the relevant license texts, copyright notices, and any required source location or installer notices with each binary distribution.
4. Publish the tag and GitHub Release after maintainer review. Name the supported architecture and minimum OS, list verification limits, document signing and notarization status, and include SHA-256 hashes for downloads. Mark preview builds as prereleases. For a signed macOS distribution outside the App Store, follow the [Tauri signing and notarization guide](https://v2.tauri.app/distribute/sign/macos/).
