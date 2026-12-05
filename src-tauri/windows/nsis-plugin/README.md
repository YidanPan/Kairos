# Audited NSIS plugin build

The Windows installer uses the `nsis_tauri_utils` 0.5.3 source at commit `13d9edd27b69310e108d6fbd49f90992f8a05390`. `upstream-13d9edd.tar.gz` is the unmodified upstream archive and contains the upstream MIT and Apache-2.0 licenses. `Cargo.lock` is Kairos's lock for this rebuild. It records no information about the historical upstream binary.

`tauri-2.12.6-installer.nsi` is the unmodified Tauri CLI 2.12.6 template under the Tauri MIT or Apache-2.0 license. `prepare.mjs` verifies the template and source hashes, compiles the plugin, and renders a copy of the template. The changes select the rebuilt plugin and install or remove its generated evidence files. Tauri still prepares its normal NSIS tools and validates its cached official DLL. Bare Cargo builds and tests do not need generated installer assets.

```powershell
rustup toolchain install 1.100.0 --profile minimal --target x86_64-pc-windows-msvc
rustup target add --toolchain 1.100.0 i686-pc-windows-msvc
rustup component add --toolchain 1.100.0 rust-docs
npm ci
$env:KAIROS_NSIS_VERIFY_REBUILD = '1'
npm run tauri build -- --ci --no-sign --target x86_64-pc-windows-msvc -- --locked
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File src-tauri/windows/nsis-plugin/test-installer.ps1
```

The plugin targets x86 Unicode NSIS. The application remains x64. The build uses the bundled `rust-lld`, `/Brepro`, `/debug:none`, and remapped build paths. The no-std plugin uses Win32 imports and Rust compiler-builtins. The linker excludes the default `msvcrt.lib` so VS installations cannot silently introduce different guard stubs. Changing any input that affects the DLL requires reviewing the new lock, notice texts, and expected DLL hash. The independently built DLL must match that hash. The full installer has a separately recorded SHA-256 for each build.

The packager installs `licenses/nsis-plugin/build.json`, `Cargo.lock`, `sbom.cdx.json`, and `licenses.txt`. The SBOM is derived from Cargo's compiler artifacts and target metadata, plus the three workspace modules directly included by the upstream build script. It records the matching DLL hash, dependency roles, and registry archive checksums. `test-installer.ps1` runs the plugin checks against a uniquely named disposable process. It enables install, upgrade and uninstall only on a clean, GitHub-hosted runner.

[Upstream plugin source](https://github.com/tauri-apps/nsis-tauri-utils/tree/13d9edd27b69310e108d6fbd49f90992f8a05390) · [Upstream Tauri template](https://github.com/tauri-apps/tauri/blob/tauri-cli-v2.12.6/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi) · [Audit](../../../docs/release-acceptance/LICENSE_AUDIT.md)
