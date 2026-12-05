# Kairos distribution notices and corresponding source

`LICENSE` contains the Kairos project license. `THIRD_PARTY_LICENSES.txt`
identifies third-party components and reproduces their upstream license and
notice texts. Keep this directory with the application when redistributing it.

## option-ext 0.2.0 (Windows and macOS)

The Mozilla Public License 2.0 applies to the covered source files. The exact
unmodified Source Code Form is provided alongside this file in
`option-ext-0.2.0.crate`, a gzip-compressed tar archive that includes the
license. It is also available from the
[crates.io source archive](https://static.crates.io/crates/option-ext/option-ext-0.2.0.crate).
Its SHA-256 is `04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d`.

## Windows installer

- **NSIS 3.13** supplies the installer/uninstaller stub, stock plugins and
  wizard graphics. The NSIS notice includes the zlib/libpng terms and the CPL
  1.0 terms for its LZMA module. The corresponding unmodified NSIS source,
  including LZMA and the stock components, is available at no charge from
  [the NSIS 3.13 release archive](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/nsis-3.13-src.tar.bz2/download)
  (SHA-256 `a8ffe024602d46b6d766f9e1ce30c324ad2a24daeacd3efc2642d436a0c157ac`).
  `NSISdl-LICENSE.txt` reproduces the separate copyright notice and license from
  `Contrib/NSISdl/License.txt` in that archive.
  The copy of the NSIS LZMA module in the installer is distributed under CPL
  1.0. See the [Tauri binary toolchain record](https://github.com/tauri-apps/binary-releases/releases/tag/nsis-3.13)
  and the [Kairos installer hooks](https://github.com/YidanPan/Kairos/blob/3c99433b08a46ff96bb30ce3034a3a82443754d6/src-tauri/windows/setup.nsh).
- **Tauri NSIS utilities 0.5.3** provide `nsis_tauri_utils.dll` rebuilt by Kairos. Its upstream
  [source revision](https://github.com/tauri-apps/nsis-tauri-utils/tree/13d9edd27b69310e108d6fbd49f90992f8a05390)
  provides MIT and Apache-2.0 license texts. See the versioned
  [Kairos build recipe](https://github.com/YidanPan/Kairos/tree/integration/dual-platform-mainline/src-tauri/windows/nsis-plugin)
  for the original source archive, the locked dependency graph, and the patch
  applied to the Tauri CLI 2.12.6 installer template. `nsis-plugin/build.json`
  and `nsis-plugin/sbom.cdx.json` identify the packaged DLL by SHA-256.
  `nsis-plugin/licenses.txt` contains the applicable upstream notices, and the
  adjacent `Cargo.lock` records the registry versions and archive checksums.
  The historical official DLL has SHA-256 `5ba143b5db4a87d32d6e7802e033330aae56cbceabe0d1e3ba41948385ad4709`.
  Its historical dependency resolution remains unverified.
- **Microsoft Edge WebView2** uses the Evergreen runtime. On systems that lack
  it, the installer downloads the bootstrapper from Microsoft. The installer
  contains neither the Microsoft bootstrapper nor the full runtime. See
  [Microsoft's WebView2 distribution guide](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#the-evergreen-runtime-distribution-mode).

## macOS

The application uses the system WebKit framework. Windows installer components
listed above apply only to the Windows package.
