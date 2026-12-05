# Third-party notices

Kairos source is available under the [MIT License](LICENSE). Dependencies have their own terms. This inventory covers the Windows x64 and Apple Silicon applications resolved by the lockfiles in this checkout. The published Windows and Apple Silicon previews come from separate release tags and need artifact-specific notices.

Current mainline packages are configured to include the [third-party license texts](src-tauri/release-notices/THIRD_PARTY_LICENSES.txt), [corresponding source and platform runtime notes](src-tauri/release-notices/SOURCES.md), project license and exact MPL-covered `option-ext` archive in the installed `licenses` directory. On macOS the directory is inside `Kairos.app/Contents/Resources`. Check the [artifact and asset audit](docs/release-acceptance/LICENSE_AUDIT.md) for verified package contents and remaining distribution questions.

The Windows NSIS wizard displays the project's MIT license. Its installer components are documented in the [NSIS distribution audit](docs/release-acceptance/LICENSE_AUDIT.md#nsis-313-组件与预编译插件), including the separate [NSISdl copyright notice](src-tauri/release-notices/NSISdl-LICENSE.txt) and the exact upstream download for the CPL-1.0 LZMA source.

The Windows build compiles `nsis_tauri_utils` 0.5.3 from a pinned upstream source archive and [Kairos's plugin lockfile](src-tauri/windows/nsis-plugin/Cargo.lock). The installer ships a CycloneDX SBOM, build record, lockfile and full component notices in `licenses/nsis-plugin/`. These records cover the rebuilt DLL. The historical upstream binary has a separate entry in the audit.

Current zero-cost candidates use unsigned Windows NSIS and an ad-hoc Apple Silicon App without Apple notarization. These platform statuses are independent of the updater's Ed25519 package verification. See the [installation guide](docs/auto-updater/INSTALLATION.md).

## Bundled frontend

| Package | Locked version | License terms |
| --- | --- | --- |
| [@tauri-apps/api](https://www.npmjs.com/package/@tauri-apps/api/v/2.12.5) | 2.12.5 | Apache-2.0 OR MIT |
| [react](https://www.npmjs.com/package/react/v/19.3.1) | 19.3.1 | MIT |
| [react-dom](https://www.npmjs.com/package/react-dom/v/19.3.1) | 19.3.1 | MIT |
| [scheduler](https://www.npmjs.com/package/scheduler/v/0.28.0) | 0.28.0 | MIT |
| [@tauri-apps/plugin-process](https://www.npmjs.com/package/@tauri-apps/plugin-process/v/2.4.0) | 2.4.0 | Apache-2.0 OR MIT |

Kairos Greeting SC is a seven-glyph WOFF2 subset of Noto Serif SC 2.003-H1, instantiated at weight 450 and renamed for the built-in Simplified Chinese greetings. Noto Serif SC identifies Adobe (2017–2024) in the font copyright metadata. The subset retains the SIL Open Font License 1.1 and its upstream notice, packaged as `licenses/Kairos-Greeting-SC-OFL.txt`. [Pinned Google Fonts source](https://github.com/google/fonts/tree/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/notoserifsc) · [Packaged license](src-tauri/release-notices/Kairos-Greeting-SC-OFL.txt)

### React, React DOM, and Scheduler

The three packages include the same MIT notice.

```text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Tauri JavaScript API

The package is offered under Apache-2.0 or MIT. Its MIT notice follows.

```text
MIT License

Copyright (c) 2017 - Present Tauri Apps Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Desktop runtime and distribution

Kairos bundles SQLite 3.54.1 through libsqlite3-sys 0.40.0. The SQLite C library is dedicated to the public domain. The Rust bindings carry their own license. [SQLite licensing](https://sqlite.org/copyright.html)

The Windows app uses Microsoft Edge WebView2 and the macOS app uses system WebKit. Verify the redistribution terms for the WebView2 installer or download mode, NSIS, any compression components such as LZMA, and bundled installer plug-ins against the actual Windows distribution. Review the macOS app and DMG contents separately. [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows) · [NSIS licensing](https://nsis.sourceforge.io/License)

Include Kairos's MIT notice and collect the applicable copyright, license, and upstream NOTICE texts for the exact components shipped. For MPL-2.0 code distributed in executable form, make the corresponding covered source available, including modifications, and tell recipients how to obtain it. Preserve the notices in the covered source. This inventory helps identify the applicable packages. Prepare a separate notice package for each distribution. [MPL 2.0 §§3.1–3.4](https://www.mozilla.org/en-US/MPL/2.0/#distribution)

The dependency graphs resolve the following crates whose declared licenses include MPL-2.0.

- [cssparser 0.37.0 source](https://docs.rs/crate/cssparser/0.37.0/source/) (Windows and macOS)
- [cssparser-macros 0.7.1 source](https://docs.rs/crate/cssparser-macros/0.7.1/source/) (Windows and macOS)
- [dtoa-short 0.3.5 source](https://docs.rs/crate/dtoa-short/0.3.5/source/) (Windows and macOS)
- [option-ext 0.2.0 source](https://docs.rs/crate/option-ext/0.2.0/source/) (Windows and macOS)
- [selectors 0.38.0 source](https://docs.rs/crate/selectors/0.38.0/source/) (Windows and macOS)


## Cargo dependency inventory

This table records declared license terms for the locked normal dependency graphs with Tauri's custom protocol enabled. It includes procedural macros and their target-resolved dependencies. Use the linked crate sources to confirm obligations for the components actually shipped. The lockfiles cover other target, build, and development dependencies.

| Crate source | Version | Declared license terms | Target |
| --- | --- | --- | --- |
| [adler2](https://docs.rs/crate/adler2/2.0.1/source/) | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | Windows and macOS |
| [aho-corasick](https://docs.rs/crate/aho-corasick/1.1.5/source/) | 1.1.5 | Unlicense OR MIT | Windows and macOS |
| [alloc-no-stdlib](https://docs.rs/crate/alloc-no-stdlib/3.0.0/source/) | 3.0.0 | BSD-3-Clause | Windows and macOS |
| [alloc-stdlib](https://docs.rs/crate/alloc-stdlib/0.3.0/source/) | 0.3.0 | BSD-3-Clause | Windows and macOS |
| [anyhow](https://docs.rs/crate/anyhow/1.0.104/source/) | 1.0.104 | MIT OR Apache-2.0 | Windows and macOS |
| [auto-launch](https://docs.rs/crate/auto-launch/0.6.0/source/) | 0.6.0 | MIT | Windows and macOS |
| [base64](https://docs.rs/crate/base64/0.23.1/source/) | 0.23.1 | MIT OR Apache-2.0 | Windows and macOS |
| [bit-set](https://docs.rs/crate/bit-set/0.8.0/source/) | 0.8.0 | Apache-2.0 OR MIT | Windows and macOS |
| [bit-vec](https://docs.rs/crate/bit-vec/0.8.0/source/) | 0.8.0 | Apache-2.0 OR MIT | Windows and macOS |
| [bitflags](https://docs.rs/crate/bitflags/2.13.2/source/) | 2.13.2 | MIT OR Apache-2.0 | Windows and macOS |
| [block-buffer](https://docs.rs/crate/block-buffer/0.12.1/source/) | 0.12.1 | MIT OR Apache-2.0 | Windows and macOS |
| [block2](https://docs.rs/crate/block2/0.6.2/source/) | 0.6.2 | MIT | macOS |
| [brotli](https://docs.rs/crate/brotli/9.1.3/source/) | 9.1.3 | BSD-3-Clause AND MIT | Windows and macOS |
| [brotli-decompressor](https://docs.rs/crate/brotli-decompressor/6.3.2/source/) | 6.3.2 | BSD-3-Clause/MIT | Windows and macOS |
| [byteorder](https://docs.rs/crate/byteorder/1.5.0/source/) | 1.5.0 | Unlicense OR MIT | Windows and macOS |
| [bytes](https://docs.rs/crate/bytes/1.12.2/source/) | 1.12.2 | MIT | Windows and macOS |
| [camino](https://docs.rs/crate/camino/1.2.6/source/) | 1.2.6 | MIT OR Apache-2.0 | Windows and macOS |
| [cargo-platform](https://docs.rs/crate/cargo-platform/0.1.9/source/) | 0.1.9 | MIT OR Apache-2.0 | Windows and macOS |
| [cargo_metadata](https://docs.rs/crate/cargo_metadata/0.19.2/source/) | 0.19.2 | MIT | Windows and macOS |
| [cfb](https://docs.rs/crate/cfb/0.14.0/source/) | 0.14.0 | MIT | Windows and macOS |
| [cfg-if](https://docs.rs/crate/cfg-if/1.0.5/source/) | 1.0.5 | MIT OR Apache-2.0 | Windows and macOS |
| [chacha20](https://docs.rs/crate/chacha20/0.10.2/source/) | 0.10.2 | MIT OR Apache-2.0 | macOS |
| [chrono](https://docs.rs/crate/chrono/0.4.45/source/) | 0.4.45 | MIT OR Apache-2.0 | Windows and macOS |
| [const-oid](https://docs.rs/crate/const-oid/0.10.3/source/) | 0.10.3 | Apache-2.0 OR MIT | Windows and macOS |
| [cookie](https://docs.rs/crate/cookie/0.18.3/source/) | 0.18.3 | MIT OR Apache-2.0 | Windows and macOS |
| [core-foundation](https://docs.rs/crate/core-foundation/0.10.1/source/) | 0.10.1 | MIT OR Apache-2.0 | macOS |
| [core-foundation-sys](https://docs.rs/crate/core-foundation-sys/0.8.7/source/) | 0.8.7 | MIT OR Apache-2.0 | macOS |
| [core-graphics](https://docs.rs/crate/core-graphics/0.25.0/source/) | 0.25.0 | MIT OR Apache-2.0 | macOS |
| [core-graphics-types](https://docs.rs/crate/core-graphics-types/0.2.0/source/) | 0.2.0 | MIT OR Apache-2.0 | macOS |
| [cpufeatures](https://docs.rs/crate/cpufeatures/0.3.1/source/) | 0.3.1 | MIT OR Apache-2.0 | Windows and macOS |
| [crc32fast](https://docs.rs/crate/crc32fast/1.5.5/source/) | 1.5.5 | MIT OR Apache-2.0 | Windows and macOS |
| [crossbeam-channel](https://docs.rs/crate/crossbeam-channel/0.5.17/source/) | 0.5.17 | MIT OR Apache-2.0 | Windows and macOS |
| [crossbeam-utils](https://docs.rs/crate/crossbeam-utils/0.8.23/source/) | 0.8.23 | MIT OR Apache-2.0 | Windows and macOS |
| [crypto-common](https://docs.rs/crate/crypto-common/0.2.2/source/) | 0.2.2 | MIT OR Apache-2.0 | Windows and macOS |
| [cssparser](https://docs.rs/crate/cssparser/0.37.0/source/) | 0.37.0 | MPL-2.0 | Windows and macOS |
| [cssparser-macros](https://docs.rs/crate/cssparser-macros/0.7.1/source/) | 0.7.1 | MPL-2.0 | Windows and macOS |
| [ctor](https://docs.rs/crate/ctor/1.0.14/source/) | 1.0.14 | Apache-2.0 OR MIT | Windows and macOS |
| [darling](https://docs.rs/crate/darling/0.24.1/source/) | 0.24.1 | MIT | Windows and macOS |
| [darling_core](https://docs.rs/crate/darling_core/0.24.1/source/) | 0.24.1 | MIT | Windows and macOS |
| [darling_macro](https://docs.rs/crate/darling_macro/0.24.1/source/) | 0.24.1 | MIT | Windows and macOS |
| [deranged](https://docs.rs/crate/deranged/0.5.9/source/) | 0.5.9 | MIT OR Apache-2.0 | Windows and macOS |
| [derive_more](https://docs.rs/crate/derive_more/2.1.1/source/) | 2.1.1 | MIT | Windows and macOS |
| [derive_more-impl](https://docs.rs/crate/derive_more-impl/2.1.1/source/) | 2.1.1 | MIT | Windows and macOS |
| [digest](https://docs.rs/crate/digest/0.11.3/source/) | 0.11.3 | MIT OR Apache-2.0 | Windows and macOS |
| [dirs](https://docs.rs/crate/dirs/6.0.0/source/) | 6.0.0 | MIT OR Apache-2.0 | macOS |
| [dirs](https://docs.rs/crate/dirs/7.0.0/source/) | 7.0.0 | MIT OR Apache-2.0 | Windows and macOS |
| [dirs-sys](https://docs.rs/crate/dirs-sys/0.5.0/source/) | 0.5.0 | MIT OR Apache-2.0 | Windows and macOS |
| [dispatch2](https://docs.rs/crate/dispatch2/0.3.1/source/) | 0.3.1 | Zlib OR Apache-2.0 OR MIT | macOS |
| [displaydoc](https://docs.rs/crate/displaydoc/0.2.7/source/) | 0.2.7 | MIT OR Apache-2.0 | Windows and macOS |
| [dom_query](https://docs.rs/crate/dom_query/0.28.0/source/) | 0.28.0 | MIT | Windows and macOS |
| [dpi](https://docs.rs/crate/dpi/0.1.2/source/) | 0.1.2 | Apache-2.0 AND MIT | Windows and macOS |
| [dtoa](https://docs.rs/crate/dtoa/1.0.11/source/) | 1.0.11 | MIT OR Apache-2.0 | Windows and macOS |
| [dtoa-short](https://docs.rs/crate/dtoa-short/0.3.5/source/) | 0.3.5 | MPL-2.0 | Windows and macOS |
| [dunce](https://docs.rs/crate/dunce/1.0.5/source/) | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | Windows and macOS |
| [dyn-clone](https://docs.rs/crate/dyn-clone/1.0.20/source/) | 1.0.20 | MIT OR Apache-2.0 | Windows and macOS |
| [embed_plist](https://docs.rs/crate/embed_plist/1.2.2/source/) | 1.2.2 | MIT OR Apache-2.0 | macOS |
| [equivalent](https://docs.rs/crate/equivalent/1.0.3/source/) | 1.0.3 | Apache-2.0 OR MIT | Windows and macOS |
| [erased-serde](https://docs.rs/crate/erased-serde/0.4.11/source/) | 0.4.11 | MIT OR Apache-2.0 | Windows and macOS |
| [errno](https://docs.rs/crate/errno/0.3.15/source/) | 0.3.15 | MIT OR Apache-2.0 | macOS |
| [fallible-iterator](https://docs.rs/crate/fallible-iterator/0.3.0/source/) | 0.3.0 | MIT/Apache-2.0 | Windows and macOS |
| [fallible-streaming-iterator](https://docs.rs/crate/fallible-streaming-iterator/0.1.9/source/) | 0.1.9 | MIT/Apache-2.0 | Windows and macOS |
| [fastrand](https://docs.rs/crate/fastrand/2.5.0/source/) | 2.5.0 | Apache-2.0 OR MIT | Windows and macOS |
| [fdeflate](https://docs.rs/crate/fdeflate/0.3.7/source/) | 0.3.7 | MIT OR Apache-2.0 | Windows and macOS |
| [flate2](https://docs.rs/crate/flate2/1.1.11/source/) | 1.1.11 | MIT OR Apache-2.0 | Windows and macOS |
| [fnv](https://docs.rs/crate/fnv/1.0.7/source/) | 1.0.7 | Apache-2.0 / MIT | Windows and macOS |
| [foldhash](https://docs.rs/crate/foldhash/0.2.0/source/) | 0.2.0 | Zlib | Windows and macOS |
| [foreign-types](https://docs.rs/crate/foreign-types/0.5.0/source/) | 0.5.0 | MIT/Apache-2.0 | macOS |
| [foreign-types-macros](https://docs.rs/crate/foreign-types-macros/0.2.4/source/) | 0.2.4 | MIT/Apache-2.0 | macOS |
| [foreign-types-shared](https://docs.rs/crate/foreign-types-shared/0.3.1/source/) | 0.3.1 | MIT/Apache-2.0 | macOS |
| [form_urlencoded](https://docs.rs/crate/form_urlencoded/1.2.3/source/) | 1.2.3 | MIT OR Apache-2.0 | Windows and macOS |
| [getrandom](https://docs.rs/crate/getrandom/0.3.4/source/) | 0.3.4 | MIT OR Apache-2.0 | Windows and macOS |
| [getrandom](https://docs.rs/crate/getrandom/0.4.3/source/) | 0.4.3 | MIT OR Apache-2.0 | Windows and macOS |
| [glob](https://docs.rs/crate/glob/0.3.4/source/) | 0.3.4 | MIT OR Apache-2.0 | Windows and macOS |
| [global-hotkey](https://docs.rs/crate/global-hotkey/0.8.0/source/) | 0.8.0 | Apache-2.0 OR MIT | Windows and macOS |
| [hashbrown](https://docs.rs/crate/hashbrown/0.12.3/source/) | 0.12.3 | MIT OR Apache-2.0 | Windows and macOS |
| [hashbrown](https://docs.rs/crate/hashbrown/0.17.1/source/) | 0.17.1 | MIT OR Apache-2.0 | Windows and macOS |
| [heck](https://docs.rs/crate/heck/0.5.0/source/) | 0.5.0 | MIT OR Apache-2.0 | Windows and macOS |
| [html5ever](https://docs.rs/crate/html5ever/0.39.0/source/) | 0.39.0 | MIT OR Apache-2.0 | Windows and macOS |
| [http](https://docs.rs/crate/http/1.5.0/source/) | 1.5.0 | MIT OR Apache-2.0 | Windows and macOS |
| [hybrid-array](https://docs.rs/crate/hybrid-array/0.4.15/source/) | 0.4.15 | MIT OR Apache-2.0 | Windows and macOS |
| [iana-time-zone](https://docs.rs/crate/iana-time-zone/0.1.65/source/) | 0.1.65 | MIT OR Apache-2.0 | macOS |
| [ico](https://docs.rs/crate/ico/0.6.0/source/) | 0.6.0 | MIT | Windows and macOS |
| [icu_collections](https://docs.rs/crate/icu_collections/2.4.0/source/) | 2.4.0 | Unicode-3.0 | Windows and macOS |
| [icu_locale_core](https://docs.rs/crate/icu_locale_core/2.4.0/source/) | 2.4.0 | Unicode-3.0 | Windows and macOS |
| [icu_normalizer](https://docs.rs/crate/icu_normalizer/2.4.0/source/) | 2.4.0 | Unicode-3.0 | Windows and macOS |
| [icu_normalizer_data](https://docs.rs/crate/icu_normalizer_data/2.4.0/source/) | 2.4.0 | Unicode-3.0 | Windows and macOS |
| [icu_properties](https://docs.rs/crate/icu_properties/2.4.0/source/) | 2.4.0 | Unicode-3.0 | Windows and macOS |
| [icu_properties_data](https://docs.rs/crate/icu_properties_data/2.4.0/source/) | 2.4.0 | Unicode-3.0 | Windows and macOS |
| [icu_provider](https://docs.rs/crate/icu_provider/2.4.0/source/) | 2.4.0 | Unicode-3.0 | Windows and macOS |
| [ident_case](https://docs.rs/crate/ident_case/1.0.1/source/) | 1.0.1 | MIT/Apache-2.0 | Windows and macOS |
| [idna](https://docs.rs/crate/idna/1.1.0/source/) | 1.1.0 | MIT OR Apache-2.0 | Windows and macOS |
| [idna_adapter](https://docs.rs/crate/idna_adapter/1.2.2/source/) | 1.2.2 | Apache-2.0 OR MIT | Windows and macOS |
| [indexmap](https://docs.rs/crate/indexmap/1.9.3/source/) | 1.9.3 | Apache-2.0 OR MIT | Windows and macOS |
| [indexmap](https://docs.rs/crate/indexmap/2.14.2/source/) | 2.14.2 | Apache-2.0 OR MIT | Windows and macOS |
| [infer](https://docs.rs/crate/infer/0.22.0/source/) | 0.22.0 | MIT | Windows and macOS |
| [itoa](https://docs.rs/crate/itoa/1.0.19/source/) | 1.0.19 | MIT OR Apache-2.0 | Windows and macOS |
| [json-patch](https://docs.rs/crate/json-patch/4.2.0/source/) | 4.2.0 | MIT/Apache-2.0 | Windows and macOS |
| [jsonptr](https://docs.rs/crate/jsonptr/0.7.1/source/) | 0.7.1 | MIT OR Apache-2.0 | Windows and macOS |
| [keyboard-types](https://docs.rs/crate/keyboard-types/0.7.0/source/) | 0.7.0 | MIT OR Apache-2.0 | Windows and macOS |
| [keyboard-types](https://docs.rs/crate/keyboard-types/0.8.3/source/) | 0.8.3 | MIT OR Apache-2.0 | Windows and macOS |
| [libc](https://docs.rs/crate/libc/0.2.191/source/) | 0.2.191 | MIT OR Apache-2.0 | Windows and macOS |
| [libsqlite3-sys](https://docs.rs/crate/libsqlite3-sys/0.40.0/source/) | 0.40.0 | MIT | Windows and macOS |
| [litemap](https://docs.rs/crate/litemap/0.8.3/source/) | 0.8.3 | Unicode-3.0 | Windows and macOS |
| [lock_api](https://docs.rs/crate/lock_api/0.4.14/source/) | 0.4.14 | MIT OR Apache-2.0 | Windows and macOS |
| [log](https://docs.rs/crate/log/0.4.35/source/) | 0.4.35 | MIT OR Apache-2.0 | Windows and macOS |
| [mac-notification-sys](https://docs.rs/crate/mac-notification-sys/0.6.15/source/) | 0.6.15 | MIT/Apache-2.0 | macOS |
| [markup5ever](https://docs.rs/crate/markup5ever/0.39.0/source/) | 0.39.0 | MIT OR Apache-2.0 | Windows and macOS |
| [memchr](https://docs.rs/crate/memchr/2.8.3/source/) | 2.8.3 | Unlicense OR MIT | Windows and macOS |
| [mime](https://docs.rs/crate/mime/0.3.18/source/) | 0.3.18 | MIT OR Apache-2.0 | Windows and macOS |
| [miniz_oxide](https://docs.rs/crate/miniz_oxide/0.8.9/source/) | 0.8.9 | MIT OR Zlib OR Apache-2.0 | Windows and macOS |
| [miniz_oxide](https://docs.rs/crate/miniz_oxide/0.9.1/source/) | 0.9.1 | MIT OR Zlib OR Apache-2.0 | Windows and macOS |
| [mio](https://docs.rs/crate/mio/1.2.5/source/) | 1.2.5 | MIT | Windows and macOS |
| [muda](https://docs.rs/crate/muda/0.20.0/source/) | 0.20.0 | Apache-2.0 OR MIT | Windows and macOS |
| [new_debug_unreachable](https://docs.rs/crate/new_debug_unreachable/1.0.6/source/) | 1.0.6 | MIT | Windows and macOS |
| [nix](https://docs.rs/crate/nix/0.31.4/source/) | 0.31.4 | MIT | macOS |
| [notify-rust](https://docs.rs/crate/notify-rust/4.19.0/source/) | 4.19.0 | MIT OR Apache-2.0 | macOS |
| [num-conv](https://docs.rs/crate/num-conv/0.2.2/source/) | 0.2.2 | MIT OR Apache-2.0 | Windows and macOS |
| [num-traits](https://docs.rs/crate/num-traits/0.2.19/source/) | 0.2.19 | MIT OR Apache-2.0 | Windows and macOS |
| [objc2](https://docs.rs/crate/objc2/0.6.5/source/) | 0.6.5 | MIT | macOS |
| [objc2-app-kit](https://docs.rs/crate/objc2-app-kit/0.3.2/source/) | 0.3.2 | Zlib OR Apache-2.0 OR MIT | macOS |
| [objc2-core-foundation](https://docs.rs/crate/objc2-core-foundation/0.3.2/source/) | 0.3.2 | Zlib OR Apache-2.0 OR MIT | macOS |
| [objc2-core-graphics](https://docs.rs/crate/objc2-core-graphics/0.3.2/source/) | 0.3.2 | Zlib OR Apache-2.0 OR MIT | macOS |
| [objc2-encode](https://docs.rs/crate/objc2-encode/4.1.0/source/) | 4.1.0 | MIT | macOS |
| [objc2-exception-helper](https://docs.rs/crate/objc2-exception-helper/0.1.1/source/) | 0.1.1 | Zlib OR Apache-2.0 OR MIT | macOS |
| [objc2-foundation](https://docs.rs/crate/objc2-foundation/0.3.2/source/) | 0.3.2 | MIT | macOS |
| [objc2-quartz-core](https://docs.rs/crate/objc2-quartz-core/0.3.2/source/) | 0.3.2 | Zlib OR Apache-2.0 OR MIT | macOS |
| [objc2-security](https://docs.rs/crate/objc2-security/0.3.2/source/) | 0.3.2 | Zlib OR Apache-2.0 OR MIT | macOS |
| [objc2-service-management](https://docs.rs/crate/objc2-service-management/0.3.2/source/) | 0.3.2 | Zlib OR Apache-2.0 OR MIT | macOS |
| [objc2-web-kit](https://docs.rs/crate/objc2-web-kit/0.3.2/source/) | 0.3.2 | Zlib OR Apache-2.0 OR MIT | macOS |
| [once_cell](https://docs.rs/crate/once_cell/1.21.4/source/) | 1.21.4 | MIT OR Apache-2.0 | Windows and macOS |
| [option-ext](https://docs.rs/crate/option-ext/0.2.0/source/) | 0.2.0 | MPL-2.0 | Windows and macOS |
| [os_info](https://docs.rs/crate/os_info/3.15.0/source/) | 3.15.0 | MIT | Windows and macOS |
| [parking_lot](https://docs.rs/crate/parking_lot/0.12.5/source/) | 0.12.5 | MIT OR Apache-2.0 | Windows and macOS |
| [parking_lot_core](https://docs.rs/crate/parking_lot_core/0.9.12/source/) | 0.9.12 | MIT OR Apache-2.0 | Windows and macOS |
| [percent-encoding](https://docs.rs/crate/percent-encoding/2.3.2/source/) | 2.3.2 | MIT OR Apache-2.0 | Windows and macOS |
| [phf](https://docs.rs/crate/phf/0.13.1/source/) | 0.13.1 | MIT | Windows and macOS |
| [phf_generator](https://docs.rs/crate/phf_generator/0.13.1/source/) | 0.13.1 | MIT | Windows and macOS |
| [phf_macros](https://docs.rs/crate/phf_macros/0.13.1/source/) | 0.13.1 | MIT | Windows and macOS |
| [phf_shared](https://docs.rs/crate/phf_shared/0.13.1/source/) | 0.13.1 | MIT | Windows and macOS |
| [pin-project-lite](https://docs.rs/crate/pin-project-lite/0.2.18/source/) | 0.2.18 | Apache-2.0 OR MIT | Windows and macOS |
| [plist](https://docs.rs/crate/plist/1.10.4/source/) | 1.10.4 | MIT | Windows and macOS |
| [png](https://docs.rs/crate/png/0.18.1/source/) | 0.18.1 | MIT OR Apache-2.0 | Windows and macOS |
| [potential_utf](https://docs.rs/crate/potential_utf/0.1.6/source/) | 0.1.6 | Unicode-3.0 | Windows and macOS |
| [powerfmt](https://docs.rs/crate/powerfmt/0.2.1/source/) | 0.2.1 | MIT OR Apache-2.0 | Windows and macOS |
| [precomputed-hash](https://docs.rs/crate/precomputed-hash/0.1.1/source/) | 0.1.1 | MIT | Windows and macOS |
| [proc-macro2](https://docs.rs/crate/proc-macro2/1.0.107/source/) | 1.0.107 | MIT OR Apache-2.0 | Windows and macOS |
| [quick-xml](https://docs.rs/crate/quick-xml/0.42.0/source/) | 0.42.0 | MIT | Windows and macOS |
| [quote](https://docs.rs/crate/quote/1.0.47/source/) | 1.0.47 | MIT OR Apache-2.0 | Windows and macOS |
| [rand](https://docs.rs/crate/rand/0.10.4/source/) | 0.10.4 | MIT OR Apache-2.0 | macOS |
| [rand_core](https://docs.rs/crate/rand_core/0.10.1/source/) | 0.10.1 | MIT OR Apache-2.0 | macOS |
| [raw-window-handle](https://docs.rs/crate/raw-window-handle/0.6.2/source/) | 0.6.2 | MIT OR Apache-2.0 OR Zlib | Windows and macOS |
| [regex](https://docs.rs/crate/regex/1.13.2/source/) | 1.13.2 | MIT OR Apache-2.0 | Windows and macOS |
| [regex-automata](https://docs.rs/crate/regex-automata/0.4.19/source/) | 0.4.19 | MIT OR Apache-2.0 | Windows and macOS |
| [regex-syntax](https://docs.rs/crate/regex-syntax/0.8.12/source/) | 0.8.12 | MIT OR Apache-2.0 | Windows and macOS |
| [rfd](https://docs.rs/crate/rfd/0.17.2/source/) | 0.17.2 | MIT | Windows and macOS |
| [rusqlite](https://docs.rs/crate/rusqlite/0.43.0/source/) | 0.43.0 | MIT | Windows and macOS |
| [rustc-hash](https://docs.rs/crate/rustc-hash/2.1.3/source/) | 2.1.3 | Apache-2.0 OR MIT | Windows and macOS |
| [rustix](https://docs.rs/crate/rustix/1.1.6/source/) | 1.1.6 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | macOS |
| [same-file](https://docs.rs/crate/same-file/1.0.6/source/) | 1.0.6 | Unlicense/MIT | Windows and macOS |
| [schemars](https://docs.rs/crate/schemars/0.8.22/source/) | 0.8.22 | MIT | Windows and macOS |
| [schemars_derive](https://docs.rs/crate/schemars_derive/0.8.22/source/) | 0.8.22 | MIT | Windows and macOS |
| [scopeguard](https://docs.rs/crate/scopeguard/1.2.0/source/) | 1.2.0 | MIT OR Apache-2.0 | Windows and macOS |
| [selectors](https://docs.rs/crate/selectors/0.38.0/source/) | 0.38.0 | MPL-2.0 | Windows and macOS |
| [semver](https://docs.rs/crate/semver/1.0.28/source/) | 1.0.28 | MIT OR Apache-2.0 | Windows and macOS |
| [serde](https://docs.rs/crate/serde/1.0.229/source/) | 1.0.229 | MIT OR Apache-2.0 | Windows and macOS |
| [serde-untagged](https://docs.rs/crate/serde-untagged/0.1.9/source/) | 0.1.9 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_core](https://docs.rs/crate/serde_core/1.0.229/source/) | 1.0.229 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_derive](https://docs.rs/crate/serde_derive/1.0.229/source/) | 1.0.229 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_derive_internals](https://docs.rs/crate/serde_derive_internals/0.29.1/source/) | 0.29.1 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_json](https://docs.rs/crate/serde_json/1.0.154/source/) | 1.0.154 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_repr](https://docs.rs/crate/serde_repr/0.1.21/source/) | 0.1.21 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_spanned](https://docs.rs/crate/serde_spanned/1.1.3/source/) | 1.1.3 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_with](https://docs.rs/crate/serde_with/3.25.0/source/) | 3.25.0 | MIT OR Apache-2.0 | Windows and macOS |
| [serde_with_macros](https://docs.rs/crate/serde_with_macros/3.25.0/source/) | 3.25.0 | MIT OR Apache-2.0 | Windows and macOS |
| [serialize-to-javascript](https://docs.rs/crate/serialize-to-javascript/0.1.2/source/) | 0.1.2 | MIT OR Apache-2.0 | Windows and macOS |
| [serialize-to-javascript-impl](https://docs.rs/crate/serialize-to-javascript-impl/0.1.2/source/) | 0.1.2 | MIT OR Apache-2.0 | Windows and macOS |
| [servo_arc](https://docs.rs/crate/servo_arc/0.4.3/source/) | 0.4.3 | MIT OR Apache-2.0 | Windows and macOS |
| [sha2](https://docs.rs/crate/sha2/0.11.1/source/) | 0.11.1 | MIT OR Apache-2.0 | Windows and macOS |
| [simd-adler32](https://docs.rs/crate/simd-adler32/0.3.10/source/) | 0.3.10 | MIT | Windows and macOS |
| [siphasher](https://docs.rs/crate/siphasher/1.0.4/source/) | 1.0.4 | MIT OR Apache-2.0 | Windows and macOS |
| [smallvec](https://docs.rs/crate/smallvec/1.16.6/source/) | 1.16.6 | MIT OR Apache-2.0 | Windows and macOS |
| [smappservice-rs](https://docs.rs/crate/smappservice-rs/0.1.3/source/) | 0.1.3 | MIT | macOS |
| [socket2](https://docs.rs/crate/socket2/0.6.5/source/) | 0.6.5 | MIT OR Apache-2.0 | Windows and macOS |
| [softbuffer](https://docs.rs/crate/softbuffer/0.4.8/source/) | 0.4.8 | MIT OR Apache-2.0 | Windows |
| [stable_deref_trait](https://docs.rs/crate/stable_deref_trait/1.2.1/source/) | 1.2.1 | MIT OR Apache-2.0 | Windows and macOS |
| [string_cache](https://docs.rs/crate/string_cache/0.9.0/source/) | 0.9.0 | MIT OR Apache-2.0 | Windows and macOS |
| [strsim](https://docs.rs/crate/strsim/0.11.1/source/) | 0.11.1 | MIT | Windows and macOS |
| [syn](https://docs.rs/crate/syn/2.0.119/source/) | 2.0.119 | MIT OR Apache-2.0 | Windows and macOS |
| [syn](https://docs.rs/crate/syn/3.0.10/source/) | 3.0.10 | MIT OR Apache-2.0 | Windows and macOS |
| [synstructure](https://docs.rs/crate/synstructure/0.14.0/source/) | 0.14.0 | MIT | Windows and macOS |
| [sys-locale](https://docs.rs/crate/sys-locale/0.3.2/source/) | 0.3.2 | MIT OR Apache-2.0 | Windows and macOS |
| [tao](https://docs.rs/crate/tao/0.37.3/source/) | 0.37.3 | Apache-2.0 | Windows and macOS |
| [tauri](https://docs.rs/crate/tauri/2.12.7/source/) | 2.12.7 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-codegen](https://docs.rs/crate/tauri-codegen/2.7.6/source/) | 2.7.6 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-macros](https://docs.rs/crate/tauri-macros/2.7.6/source/) | 2.7.6 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-plugin-autostart](https://docs.rs/crate/tauri-plugin-autostart/2.7.0/source/) | 2.7.0 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-plugin-dialog](https://docs.rs/crate/tauri-plugin-dialog/2.8.4/source/) | 2.8.4 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-plugin-fs](https://docs.rs/crate/tauri-plugin-fs/2.7.1/source/) | 2.7.1 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-plugin-global-shortcut](https://docs.rs/crate/tauri-plugin-global-shortcut/2.4.1/source/) | 2.4.1 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-plugin-notification](https://docs.rs/crate/tauri-plugin-notification/2.8.1/source/) | 2.8.1 | Apache-2.0 OR MIT | macOS |
| [tauri-plugin-single-instance](https://docs.rs/crate/tauri-plugin-single-instance/2.5.5/source/) | 2.5.5 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-runtime](https://docs.rs/crate/tauri-runtime/2.12.4/source/) | 2.12.4 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-runtime-wry](https://docs.rs/crate/tauri-runtime-wry/2.12.5/source/) | 2.12.5 | Apache-2.0 OR MIT | Windows and macOS |
| [tauri-utils](https://docs.rs/crate/tauri-utils/2.10.4/source/) | 2.10.4 | Apache-2.0 OR MIT | Windows and macOS |
| [tempfile](https://docs.rs/crate/tempfile/3.27.0/source/) | 3.27.0 | MIT OR Apache-2.0 | Windows and macOS |
| [tendril](https://docs.rs/crate/tendril/0.5.1/source/) | 0.5.1 | MIT OR Apache-2.0 | Windows and macOS |
| [thiserror](https://docs.rs/crate/thiserror/2.0.21/source/) | 2.0.21 | MIT OR Apache-2.0 | Windows and macOS |
| [thiserror-impl](https://docs.rs/crate/thiserror-impl/2.0.21/source/) | 2.0.21 | MIT OR Apache-2.0 | Windows and macOS |
| [time](https://docs.rs/crate/time/0.3.55/source/) | 0.3.55 | MIT OR Apache-2.0 | Windows and macOS |
| [time-core](https://docs.rs/crate/time-core/0.1.9/source/) | 0.1.9 | MIT OR Apache-2.0 | Windows and macOS |
| [time-macros](https://docs.rs/crate/time-macros/0.2.32/source/) | 0.2.32 | MIT OR Apache-2.0 | Windows and macOS |
| [tinystr](https://docs.rs/crate/tinystr/0.8.5/source/) | 0.8.5 | Unicode-3.0 | Windows and macOS |
| [tokio](https://docs.rs/crate/tokio/1.54.1/source/) | 1.54.1 | MIT | Windows and macOS |
| [toml](https://docs.rs/crate/toml/1.2.2+spec-1.1.0/source/) | 1.2.2+spec-1.1.0 | MIT OR Apache-2.0 | Windows and macOS |
| [toml_datetime](https://docs.rs/crate/toml_datetime/1.1.3+spec-1.1.0/source/) | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | Windows and macOS |
| [toml_parser](https://docs.rs/crate/toml_parser/1.1.6+spec-1.1.0/source/) | 1.1.6+spec-1.1.0 | MIT OR Apache-2.0 | Windows and macOS |
| [toml_writer](https://docs.rs/crate/toml_writer/1.2.0+spec-1.1.0/source/) | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | Windows and macOS |
| [tracing](https://docs.rs/crate/tracing/0.1.44/source/) | 0.1.44 | MIT | Windows and macOS |
| [tracing-attributes](https://docs.rs/crate/tracing-attributes/0.1.31/source/) | 0.1.31 | MIT | Windows and macOS |
| [tracing-core](https://docs.rs/crate/tracing-core/0.1.36/source/) | 0.1.36 | MIT | Windows and macOS |
| [tray-icon](https://docs.rs/crate/tray-icon/0.25.1/source/) | 0.25.1 | MIT OR Apache-2.0 | Windows and macOS |
| [typeid](https://docs.rs/crate/typeid/1.0.3/source/) | 1.0.3 | MIT OR Apache-2.0 | Windows and macOS |
| [typenum](https://docs.rs/crate/typenum/1.20.1/source/) | 1.20.1 | MIT OR Apache-2.0 | Windows and macOS |
| [unicode-ident](https://docs.rs/crate/unicode-ident/1.0.27/source/) | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | Windows and macOS |
| [unicode-segmentation](https://docs.rs/crate/unicode-segmentation/1.13.3/source/) | 1.13.3 | MIT OR Apache-2.0 | Windows and macOS |
| [url](https://docs.rs/crate/url/2.5.9/source/) | 2.5.9 | MIT OR Apache-2.0 | Windows and macOS |
| [urlpattern](https://docs.rs/crate/urlpattern/0.6.0/source/) | 0.6.0 | MIT | Windows and macOS |
| [utf8_iter](https://docs.rs/crate/utf8_iter/1.1.0/source/) | 1.1.0 | Apache-2.0 OR MIT | Windows and macOS |
| [utf_types](https://docs.rs/crate/utf_types/1.0.0/source/) | 1.0.0 | Apache-2.0 OR MIT | Windows and macOS |
| [uuid](https://docs.rs/crate/uuid/1.29.3/source/) | 1.29.3 | Apache-2.0 OR MIT | Windows and macOS |
| [walkdir](https://docs.rs/crate/walkdir/2.5.1/source/) | 2.5.1 | Unlicense/MIT | Windows and macOS |
| [web-time](https://docs.rs/crate/web-time/1.1.0/source/) | 1.1.0 | MIT OR Apache-2.0 | Windows and macOS |
| [web_atoms](https://docs.rs/crate/web_atoms/0.2.6/source/) | 0.2.6 | MIT OR Apache-2.0 | Windows and macOS |
| [webview2-com](https://docs.rs/crate/webview2-com/0.39.1/source/) | 0.39.1 | MIT | Windows |
| [webview2-com-macros](https://docs.rs/crate/webview2-com-macros/0.8.1/source/) | 0.8.1 | MIT | Windows |
| [webview2-com-sys](https://docs.rs/crate/webview2-com-sys/0.39.1/source/) | 0.39.1 | MIT | Windows |
| [winapi-util](https://docs.rs/crate/winapi-util/0.1.11/source/) | 0.1.11 | Unlicense OR MIT | Windows |
| [window-vibrancy](https://docs.rs/crate/window-vibrancy/0.8.1/source/) | 0.8.1 | Apache-2.0 OR MIT | Windows and macOS |
| [windows](https://docs.rs/crate/windows/0.62.2/source/) | 0.62.2 | MIT OR Apache-2.0 | Windows |
| [windows-collections](https://docs.rs/crate/windows-collections/0.3.2/source/) | 0.3.2 | MIT OR Apache-2.0 | Windows |
| [windows-core](https://docs.rs/crate/windows-core/0.62.2/source/) | 0.62.2 | MIT OR Apache-2.0 | Windows |
| [windows-future](https://docs.rs/crate/windows-future/0.3.2/source/) | 0.3.2 | MIT OR Apache-2.0 | Windows |
| [windows-implement](https://docs.rs/crate/windows-implement/0.60.2/source/) | 0.60.2 | MIT OR Apache-2.0 | Windows |
| [windows-interface](https://docs.rs/crate/windows-interface/0.59.3/source/) | 0.59.3 | MIT OR Apache-2.0 | Windows |
| [windows-link](https://docs.rs/crate/windows-link/0.2.1/source/) | 0.2.1 | MIT OR Apache-2.0 | Windows |
| [windows-numerics](https://docs.rs/crate/windows-numerics/0.3.1/source/) | 0.3.1 | MIT OR Apache-2.0 | Windows |
| [windows-registry](https://docs.rs/crate/windows-registry/0.6.1/source/) | 0.6.1 | MIT OR Apache-2.0 | Windows |
| [windows-result](https://docs.rs/crate/windows-result/0.4.1/source/) | 0.4.1 | MIT OR Apache-2.0 | Windows |
| [windows-strings](https://docs.rs/crate/windows-strings/0.5.1/source/) | 0.5.1 | MIT OR Apache-2.0 | Windows |
| [windows-sys](https://docs.rs/crate/windows-sys/0.59.0/source/) | 0.59.0 | MIT OR Apache-2.0 | Windows |
| [windows-sys](https://docs.rs/crate/windows-sys/0.61.2/source/) | 0.61.2 | MIT OR Apache-2.0 | Windows |
| [windows-targets](https://docs.rs/crate/windows-targets/0.52.6/source/) | 0.52.6 | MIT OR Apache-2.0 | Windows |
| [windows-threading](https://docs.rs/crate/windows-threading/0.2.1/source/) | 0.2.1 | MIT OR Apache-2.0 | Windows |
| [windows-version](https://docs.rs/crate/windows-version/0.1.7/source/) | 0.1.7 | MIT OR Apache-2.0 | Windows |
| [windows_x86_64_msvc](https://docs.rs/crate/windows_x86_64_msvc/0.52.6/source/) | 0.52.6 | MIT OR Apache-2.0 | Windows |
| [winnow](https://docs.rs/crate/winnow/1.0.5/source/) | 1.0.5 | MIT | Windows and macOS |
| [writeable](https://docs.rs/crate/writeable/0.6.4/source/) | 0.6.4 | Unicode-3.0 | Windows and macOS |
| [wry](https://docs.rs/crate/wry/0.57.3/source/) | 0.57.3 | Apache-2.0 OR MIT | Windows and macOS |
| [yoke](https://docs.rs/crate/yoke/0.8.4/source/) | 0.8.4 | Unicode-3.0 | Windows and macOS |
| [yoke-derive](https://docs.rs/crate/yoke-derive/0.8.4/source/) | 0.8.4 | Unicode-3.0 | Windows and macOS |
| [zerofrom](https://docs.rs/crate/zerofrom/0.1.8/source/) | 0.1.8 | Unicode-3.0 | Windows and macOS |
| [zerofrom-derive](https://docs.rs/crate/zerofrom-derive/0.1.8/source/) | 0.1.8 | Unicode-3.0 | Windows and macOS |
| [zerotrie](https://docs.rs/crate/zerotrie/0.2.5/source/) | 0.2.5 | Unicode-3.0 | Windows and macOS |
| [zerovec](https://docs.rs/crate/zerovec/0.11.9/source/) | 0.11.9 | Unicode-3.0 | Windows and macOS |
| [zerovec-derive](https://docs.rs/crate/zerovec-derive/0.11.7/source/) | 0.11.7 | Unicode-3.0 | Windows and macOS |
| [zmij](https://docs.rs/crate/zmij/1.0.23/source/) | 1.0.23 | MIT | Windows and macOS |

## Updater runtime additions

The updater uses the official Tauri Rust updater, Minisign verification and Rustls. The table adds
the production Rust packages newly reached from the native runtime graphs. The [bundled texts](src-tauri/release-notices/THIRD_PARTY_LICENSES.txt)
include their license notices. The Tauri process JavaScript package shares the source revision and licenses
of the matching Rust crate.

| Package | Locked version | Targets | License terms |
| --- | --- | --- | --- |
| [atomic-waker](https://crates.io/crates/atomic-waker/1.1.2) | 1.1.2 | Windows, macOS | Apache-2.0 OR MIT |
| [core-foundation](https://crates.io/crates/core-foundation/0.9.4) | 0.9.4 | macOS | MIT OR Apache-2.0 |
| [filetime](https://crates.io/crates/filetime/0.2.30) | 0.2.30 | macOS | MIT/Apache-2.0 |
| [futures-channel](https://crates.io/crates/futures-channel/0.3.34) | 0.3.34 | Windows, macOS | MIT OR Apache-2.0 |
| [futures-core](https://crates.io/crates/futures-core/0.3.34) | 0.3.34 | Windows, macOS | MIT OR Apache-2.0 |
| [futures-sink](https://crates.io/crates/futures-sink/0.3.34) | 0.3.34 | Windows, macOS | MIT OR Apache-2.0 |
| [futures-task](https://crates.io/crates/futures-task/0.3.34) | 0.3.34 | Windows, macOS | MIT OR Apache-2.0 |
| [futures-util](https://crates.io/crates/futures-util/0.3.34) | 0.3.34 | Windows, macOS | MIT OR Apache-2.0 |
| [getrandom](https://crates.io/crates/getrandom/0.2.17) | 0.2.17 | Windows, macOS | MIT OR Apache-2.0 |
| [http-body](https://crates.io/crates/http-body/1.1.0) | 1.1.0 | Windows, macOS | MIT |
| [http-body-util](https://crates.io/crates/http-body-util/0.1.5) | 0.1.5 | Windows, macOS | MIT |
| [httparse](https://crates.io/crates/httparse/1.10.1) | 1.10.1 | Windows, macOS | MIT OR Apache-2.0 |
| [hyper](https://crates.io/crates/hyper/1.12.0) | 1.12.0 | Windows, macOS | MIT |
| [hyper-rustls](https://crates.io/crates/hyper-rustls/0.27.10) | 0.27.10 | Windows, macOS | Apache-2.0 OR ISC OR MIT |
| [hyper-util](https://crates.io/crates/hyper-util/0.1.21) | 0.1.21 | Windows, macOS | MIT |
| [ipnet](https://crates.io/crates/ipnet/2.12.2) | 2.12.2 | Windows, macOS | MIT OR Apache-2.0 |
| [minisign-verify](https://crates.io/crates/minisign-verify/0.3.0) | 0.3.0 | Windows, macOS | MIT |
| [objc2-osa-kit](https://crates.io/crates/objc2-osa-kit/0.3.2) | 0.3.2 | macOS | Zlib OR Apache-2.0 OR MIT |
| [osakit](https://crates.io/crates/osakit/0.3.1) | 0.3.1 | macOS | MIT OR Apache-2.0 |
| [reqwest](https://crates.io/crates/reqwest/0.13.5) | 0.13.5 | Windows, macOS | MIT OR Apache-2.0 |
| [ring](https://crates.io/crates/ring/0.17.14) | 0.17.14 | Windows, macOS | Apache-2.0 AND ISC |
| [rustls](https://crates.io/crates/rustls/0.23.48) | 0.23.48 | Windows, macOS | Apache-2.0 OR ISC OR MIT |
| [rustls-pki-types](https://crates.io/crates/rustls-pki-types/1.16.0) | 1.16.0 | Windows, macOS | MIT OR Apache-2.0 |
| [rustls-platform-verifier](https://crates.io/crates/rustls-platform-verifier/0.7.1) | 0.7.1 | Windows, macOS | MIT OR Apache-2.0 |
| [rustls-webpki](https://crates.io/crates/rustls-webpki/0.103.17) | 0.103.17 | Windows, macOS | ISC |
| [security-framework](https://crates.io/crates/security-framework/3.7.0) | 3.7.0 | macOS | MIT OR Apache-2.0 |
| [security-framework-sys](https://crates.io/crates/security-framework-sys/2.17.0) | 2.17.0 | macOS | MIT OR Apache-2.0 |
| [slab](https://crates.io/crates/slab/0.4.12) | 0.4.12 | Windows, macOS | MIT |
| [subtle](https://crates.io/crates/subtle/2.6.1) | 2.6.1 | Windows, macOS | BSD-3-Clause |
| [sync_wrapper](https://crates.io/crates/sync_wrapper/1.0.2) | 1.0.2 | Windows, macOS | Apache-2.0 |
| [system-configuration](https://crates.io/crates/system-configuration/0.7.0) | 0.7.0 | macOS | MIT OR Apache-2.0 |
| [system-configuration-sys](https://crates.io/crates/system-configuration-sys/0.6.0) | 0.6.0 | macOS | MIT OR Apache-2.0 |
| [tar](https://crates.io/crates/tar/0.4.46) | 0.4.46 | macOS | MIT OR Apache-2.0 |
| [tauri-plugin-process](https://crates.io/crates/tauri-plugin-process/2.4.0) | 2.4.0 | Windows, macOS | Apache-2.0 OR MIT |
| [tauri-plugin-updater](https://crates.io/crates/tauri-plugin-updater/2.14.1) | 2.14.1 | Windows, macOS | Apache-2.0 OR MIT |
| [tokio-rustls](https://crates.io/crates/tokio-rustls/0.26.6) | 0.26.6 | Windows, macOS | MIT OR Apache-2.0 |
| [tokio-util](https://crates.io/crates/tokio-util/0.7.20) | 0.7.20 | Windows, macOS | MIT |
| [tower](https://crates.io/crates/tower/0.5.3) | 0.5.3 | Windows, macOS | MIT |
| [tower-http](https://crates.io/crates/tower-http/0.6.11) | 0.6.11 | Windows, macOS | MIT |
| [tower-layer](https://crates.io/crates/tower-layer/0.3.3) | 0.3.3 | Windows, macOS | MIT |
| [tower-service](https://crates.io/crates/tower-service/0.3.3) | 0.3.3 | Windows, macOS | MIT |
| [try-lock](https://crates.io/crates/try-lock/0.2.5) | 0.2.5 | Windows, macOS | MIT |
| [untrusted](https://crates.io/crates/untrusted/0.9.0) | 0.9.0 | Windows, macOS | ISC |
| [want](https://crates.io/crates/want/0.3.2) | 0.3.2 | Windows, macOS | MIT |
| [xattr](https://crates.io/crates/xattr/1.7.0) | 1.7.0 | macOS | MIT OR Apache-2.0 |
| [zeroize](https://crates.io/crates/zeroize/1.9.2) | 1.9.2 | Windows, macOS | Apache-2.0 OR MIT |

## Repository content

The repository screenshots show the Windows preview with sample tasks. The icon and screenshots are present in project history. Confirm their ownership and redistribution rights when preparing a release.
