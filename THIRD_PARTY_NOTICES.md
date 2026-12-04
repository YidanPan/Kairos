# Third-party notices

Kairos source is available under the [MIT License](LICENSE). Dependencies have their own terms. This inventory covers the default branch's Windows x64 application at version 0.1.0, built with the lockfiles in this checkout. The published Windows and Apple Silicon previews come from separate release tags and need artifact-specific notices.

## Bundled frontend

| Package | Locked version | License terms |
| --- | --- | --- |
| [@tauri-apps/api](https://www.npmjs.com/package/@tauri-apps/api/v/2.12.5) | 2.12.5 | Apache-2.0 OR MIT |
| [react](https://www.npmjs.com/package/react/v/19.3.1) | 19.3.1 | MIT |
| [react-dom](https://www.npmjs.com/package/react-dom/v/19.3.1) | 19.3.1 | MIT |
| [scheduler](https://www.npmjs.com/package/scheduler/v/0.28.0) | 0.28.0 | MIT |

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

## Windows runtime and distribution

The application includes SQLite 3.50.2 through libsqlite3-sys 0.35.0. The SQLite C library is dedicated to the public domain. The Rust bindings carry their own license. [SQLite licensing](https://sqlite.org/copyright.html)

The Windows executable uses the installed Microsoft Edge WebView2 runtime. The current Tauri configuration builds an unbundled executable. Installer stubs, plug-ins, and runtime download or redistribution terms for a tagged preview need a review of that artifact. [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows)

For binary distribution, include Kairos's MIT notice and collect the applicable copyright, license, and upstream NOTICE texts for the exact components shipped. For MPL-2.0 code distributed in executable form, make the corresponding covered source available, including modifications, and tell recipients how to obtain it. Preserve the notices in the covered source. [MPL 2.0 §§3.1–3.4](https://www.mozilla.org/en-US/MPL/2.0/#distribution)

The Windows build graph resolves these MPL-2.0 sources.

- [cssparser 0.37.0 source](https://docs.rs/crate/cssparser/0.37.0/source/)
- [cssparser-macros 0.7.1 source](https://docs.rs/crate/cssparser-macros/0.7.1/source/)
- [dtoa-short 0.3.5 source](https://docs.rs/crate/dtoa-short/0.3.5/source/)
- [option-ext 0.2.0 source](https://docs.rs/crate/option-ext/0.2.0/source/)
- [selectors 0.38.0 source](https://docs.rs/crate/selectors/0.38.0/source/)

## Windows Cargo dependency inventory

The table records the declared license expressions for the locked Windows x64 normal dependency graph with Tauri's custom protocol enabled. It includes procedural macros and their dependencies. Use the linked crate sources to confirm the texts for the components actually shipped. The lockfiles also record build, development, and other-target dependencies.

| Crate source | Version | Declared license terms |
| --- | --- | --- |
| [adler2](https://docs.rs/crate/adler2/2.0.1/source/) | 2.0.1 | 0BSD OR MIT OR Apache-2.0 |
| [aho-corasick](https://docs.rs/crate/aho-corasick/1.1.5/source/) | 1.1.5 | Unlicense OR MIT |
| [alloc-no-stdlib](https://docs.rs/crate/alloc-no-stdlib/3.0.0/source/) | 3.0.0 | BSD-3-Clause |
| [alloc-stdlib](https://docs.rs/crate/alloc-stdlib/0.3.0/source/) | 0.3.0 | BSD-3-Clause |
| [anyhow](https://docs.rs/crate/anyhow/1.0.104/source/) | 1.0.104 | MIT OR Apache-2.0 |
| [base64](https://docs.rs/crate/base64/0.23.1/source/) | 0.23.1 | MIT OR Apache-2.0 |
| [bit-set](https://docs.rs/crate/bit-set/0.8.0/source/) | 0.8.0 | Apache-2.0 OR MIT |
| [bit-vec](https://docs.rs/crate/bit-vec/0.8.0/source/) | 0.8.0 | Apache-2.0 OR MIT |
| [bitflags](https://docs.rs/crate/bitflags/2.13.2/source/) | 2.13.2 | MIT OR Apache-2.0 |
| [block-buffer](https://docs.rs/crate/block-buffer/0.12.1/source/) | 0.12.1 | MIT OR Apache-2.0 |
| [brotli](https://docs.rs/crate/brotli/9.1.3/source/) | 9.1.3 | BSD-3-Clause AND MIT |
| [brotli-decompressor](https://docs.rs/crate/brotli-decompressor/6.3.2/source/) | 6.3.2 | BSD-3-Clause/MIT |
| [byteorder](https://docs.rs/crate/byteorder/1.5.0/source/) | 1.5.0 | Unlicense OR MIT |
| [bytes](https://docs.rs/crate/bytes/1.12.2/source/) | 1.12.2 | MIT |
| [camino](https://docs.rs/crate/camino/1.2.6/source/) | 1.2.6 | MIT OR Apache-2.0 |
| [cargo-platform](https://docs.rs/crate/cargo-platform/0.1.9/source/) | 0.1.9 | MIT OR Apache-2.0 |
| [cargo_metadata](https://docs.rs/crate/cargo_metadata/0.19.2/source/) | 0.19.2 | MIT |
| [cfb](https://docs.rs/crate/cfb/0.14.0/source/) | 0.14.0 | MIT |
| [cfg-if](https://docs.rs/crate/cfg-if/1.0.5/source/) | 1.0.5 | MIT OR Apache-2.0 |
| [chrono](https://docs.rs/crate/chrono/0.4.45/source/) | 0.4.45 | MIT OR Apache-2.0 |
| [const-oid](https://docs.rs/crate/const-oid/0.10.3/source/) | 0.10.3 | Apache-2.0 OR MIT |
| [cookie](https://docs.rs/crate/cookie/0.18.2/source/) | 0.18.2 | MIT OR Apache-2.0 |
| [cpufeatures](https://docs.rs/crate/cpufeatures/0.3.1/source/) | 0.3.1 | MIT OR Apache-2.0 |
| [crc32fast](https://docs.rs/crate/crc32fast/1.5.5/source/) | 1.5.5 | MIT OR Apache-2.0 |
| [crossbeam-channel](https://docs.rs/crate/crossbeam-channel/0.5.17/source/) | 0.5.17 | MIT OR Apache-2.0 |
| [crossbeam-utils](https://docs.rs/crate/crossbeam-utils/0.8.23/source/) | 0.8.23 | MIT OR Apache-2.0 |
| [crypto-common](https://docs.rs/crate/crypto-common/0.2.2/source/) | 0.2.2 | MIT OR Apache-2.0 |
| [cssparser](https://docs.rs/crate/cssparser/0.37.0/source/) | 0.37.0 | MPL-2.0 |
| [cssparser-macros](https://docs.rs/crate/cssparser-macros/0.7.1/source/) | 0.7.1 | MPL-2.0 |
| [ctor](https://docs.rs/crate/ctor/1.0.14/source/) | 1.0.14 | Apache-2.0 OR MIT |
| [darling](https://docs.rs/crate/darling/0.24.1/source/) | 0.24.1 | MIT |
| [darling_core](https://docs.rs/crate/darling_core/0.24.1/source/) | 0.24.1 | MIT |
| [darling_macro](https://docs.rs/crate/darling_macro/0.24.1/source/) | 0.24.1 | MIT |
| [deranged](https://docs.rs/crate/deranged/0.5.9/source/) | 0.5.9 | MIT OR Apache-2.0 |
| [derive_more](https://docs.rs/crate/derive_more/2.1.1/source/) | 2.1.1 | MIT |
| [derive_more-impl](https://docs.rs/crate/derive_more-impl/2.1.1/source/) | 2.1.1 | MIT |
| [digest](https://docs.rs/crate/digest/0.11.3/source/) | 0.11.3 | MIT OR Apache-2.0 |
| [dirs](https://docs.rs/crate/dirs/7.0.0/source/) | 7.0.0 | MIT OR Apache-2.0 |
| [dirs-sys](https://docs.rs/crate/dirs-sys/0.5.0/source/) | 0.5.0 | MIT OR Apache-2.0 |
| [displaydoc](https://docs.rs/crate/displaydoc/0.2.7/source/) | 0.2.7 | MIT OR Apache-2.0 |
| [dom_query](https://docs.rs/crate/dom_query/0.28.0/source/) | 0.28.0 | MIT |
| [dpi](https://docs.rs/crate/dpi/0.1.2/source/) | 0.1.2 | Apache-2.0 AND MIT |
| [dtoa](https://docs.rs/crate/dtoa/1.0.11/source/) | 1.0.11 | MIT OR Apache-2.0 |
| [dtoa-short](https://docs.rs/crate/dtoa-short/0.3.5/source/) | 0.3.5 | MPL-2.0 |
| [dunce](https://docs.rs/crate/dunce/1.0.5/source/) | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 |
| [dyn-clone](https://docs.rs/crate/dyn-clone/1.0.20/source/) | 1.0.20 | MIT OR Apache-2.0 |
| [equivalent](https://docs.rs/crate/equivalent/1.0.3/source/) | 1.0.3 | Apache-2.0 OR MIT |
| [erased-serde](https://docs.rs/crate/erased-serde/0.4.11/source/) | 0.4.11 | MIT OR Apache-2.0 |
| [fallible-iterator](https://docs.rs/crate/fallible-iterator/0.3.0/source/) | 0.3.0 | MIT/Apache-2.0 |
| [fallible-streaming-iterator](https://docs.rs/crate/fallible-streaming-iterator/0.1.9/source/) | 0.1.9 | MIT/Apache-2.0 |
| [fastrand](https://docs.rs/crate/fastrand/2.5.0/source/) | 2.5.0 | Apache-2.0 OR MIT |
| [fdeflate](https://docs.rs/crate/fdeflate/0.3.7/source/) | 0.3.7 | MIT OR Apache-2.0 |
| [flate2](https://docs.rs/crate/flate2/1.1.11/source/) | 1.1.11 | MIT OR Apache-2.0 |
| [fnv](https://docs.rs/crate/fnv/1.0.7/source/) | 1.0.7 | Apache-2.0 / MIT |
| [foldhash](https://docs.rs/crate/foldhash/0.1.5/source/) | 0.1.5 | Zlib |
| [foldhash](https://docs.rs/crate/foldhash/0.2.0/source/) | 0.2.0 | Zlib |
| [form_urlencoded](https://docs.rs/crate/form_urlencoded/1.2.3/source/) | 1.2.3 | MIT OR Apache-2.0 |
| [getrandom](https://docs.rs/crate/getrandom/0.3.4/source/) | 0.3.4 | MIT OR Apache-2.0 |
| [getrandom](https://docs.rs/crate/getrandom/0.4.3/source/) | 0.4.3 | MIT OR Apache-2.0 |
| [glob](https://docs.rs/crate/glob/0.3.4/source/) | 0.3.4 | MIT OR Apache-2.0 |
| [hashbrown](https://docs.rs/crate/hashbrown/0.12.3/source/) | 0.12.3 | MIT OR Apache-2.0 |
| [hashbrown](https://docs.rs/crate/hashbrown/0.15.5/source/) | 0.15.5 | MIT OR Apache-2.0 |
| [hashbrown](https://docs.rs/crate/hashbrown/0.17.1/source/) | 0.17.1 | MIT OR Apache-2.0 |
| [hashlink](https://docs.rs/crate/hashlink/0.10.0/source/) | 0.10.0 | MIT OR Apache-2.0 |
| [heck](https://docs.rs/crate/heck/0.5.0/source/) | 0.5.0 | MIT OR Apache-2.0 |
| [html5ever](https://docs.rs/crate/html5ever/0.39.0/source/) | 0.39.0 | MIT OR Apache-2.0 |
| [http](https://docs.rs/crate/http/1.5.0/source/) | 1.5.0 | MIT OR Apache-2.0 |
| [hybrid-array](https://docs.rs/crate/hybrid-array/0.4.15/source/) | 0.4.15 | MIT OR Apache-2.0 |
| [ico](https://docs.rs/crate/ico/0.6.0/source/) | 0.6.0 | MIT |
| [icu_collections](https://docs.rs/crate/icu_collections/2.4.0/source/) | 2.4.0 | Unicode-3.0 |
| [icu_locale_core](https://docs.rs/crate/icu_locale_core/2.4.0/source/) | 2.4.0 | Unicode-3.0 |
| [icu_normalizer](https://docs.rs/crate/icu_normalizer/2.4.0/source/) | 2.4.0 | Unicode-3.0 |
| [icu_normalizer_data](https://docs.rs/crate/icu_normalizer_data/2.4.0/source/) | 2.4.0 | Unicode-3.0 |
| [icu_properties](https://docs.rs/crate/icu_properties/2.4.0/source/) | 2.4.0 | Unicode-3.0 |
| [icu_properties_data](https://docs.rs/crate/icu_properties_data/2.4.0/source/) | 2.4.0 | Unicode-3.0 |
| [icu_provider](https://docs.rs/crate/icu_provider/2.4.0/source/) | 2.4.0 | Unicode-3.0 |
| [ident_case](https://docs.rs/crate/ident_case/1.0.1/source/) | 1.0.1 | MIT/Apache-2.0 |
| [idna](https://docs.rs/crate/idna/1.1.0/source/) | 1.1.0 | MIT OR Apache-2.0 |
| [idna_adapter](https://docs.rs/crate/idna_adapter/1.2.2/source/) | 1.2.2 | Apache-2.0 OR MIT |
| [indexmap](https://docs.rs/crate/indexmap/1.9.3/source/) | 1.9.3 | Apache-2.0 OR MIT |
| [indexmap](https://docs.rs/crate/indexmap/2.14.2/source/) | 2.14.2 | Apache-2.0 OR MIT |
| [infer](https://docs.rs/crate/infer/0.22.0/source/) | 0.22.0 | MIT |
| [itoa](https://docs.rs/crate/itoa/1.0.19/source/) | 1.0.19 | MIT OR Apache-2.0 |
| [json-patch](https://docs.rs/crate/json-patch/4.2.0/source/) | 4.2.0 | MIT/Apache-2.0 |
| [jsonptr](https://docs.rs/crate/jsonptr/0.7.1/source/) | 0.7.1 | MIT OR Apache-2.0 |
| [keyboard-types](https://docs.rs/crate/keyboard-types/0.8.3/source/) | 0.8.3 | MIT OR Apache-2.0 |
| [libc](https://docs.rs/crate/libc/0.2.191/source/) | 0.2.191 | MIT OR Apache-2.0 |
| [libsqlite3-sys](https://docs.rs/crate/libsqlite3-sys/0.35.0/source/) | 0.35.0 | MIT |
| [litemap](https://docs.rs/crate/litemap/0.8.3/source/) | 0.8.3 | Unicode-3.0 |
| [lock_api](https://docs.rs/crate/lock_api/0.4.14/source/) | 0.4.14 | MIT OR Apache-2.0 |
| [log](https://docs.rs/crate/log/0.4.35/source/) | 0.4.35 | MIT OR Apache-2.0 |
| [markup5ever](https://docs.rs/crate/markup5ever/0.39.0/source/) | 0.39.0 | MIT OR Apache-2.0 |
| [memchr](https://docs.rs/crate/memchr/2.8.3/source/) | 2.8.3 | Unlicense OR MIT |
| [mime](https://docs.rs/crate/mime/0.3.18/source/) | 0.3.18 | MIT OR Apache-2.0 |
| [miniz_oxide](https://docs.rs/crate/miniz_oxide/0.8.9/source/) | 0.8.9 | MIT OR Zlib OR Apache-2.0 |
| [miniz_oxide](https://docs.rs/crate/miniz_oxide/0.9.1/source/) | 0.9.1 | MIT OR Zlib OR Apache-2.0 |
| [muda](https://docs.rs/crate/muda/0.20.0/source/) | 0.20.0 | Apache-2.0 OR MIT |
| [new_debug_unreachable](https://docs.rs/crate/new_debug_unreachable/1.0.6/source/) | 1.0.6 | MIT |
| [num-conv](https://docs.rs/crate/num-conv/0.2.2/source/) | 0.2.2 | MIT OR Apache-2.0 |
| [num-traits](https://docs.rs/crate/num-traits/0.2.19/source/) | 0.2.19 | MIT OR Apache-2.0 |
| [once_cell](https://docs.rs/crate/once_cell/1.21.4/source/) | 1.21.4 | MIT OR Apache-2.0 |
| [option-ext](https://docs.rs/crate/option-ext/0.2.0/source/) | 0.2.0 | MPL-2.0 |
| [parking_lot](https://docs.rs/crate/parking_lot/0.12.5/source/) | 0.12.5 | MIT OR Apache-2.0 |
| [parking_lot_core](https://docs.rs/crate/parking_lot_core/0.9.12/source/) | 0.9.12 | MIT OR Apache-2.0 |
| [percent-encoding](https://docs.rs/crate/percent-encoding/2.3.2/source/) | 2.3.2 | MIT OR Apache-2.0 |
| [phf](https://docs.rs/crate/phf/0.13.1/source/) | 0.13.1 | MIT |
| [phf_generator](https://docs.rs/crate/phf_generator/0.13.1/source/) | 0.13.1 | MIT |
| [phf_macros](https://docs.rs/crate/phf_macros/0.13.1/source/) | 0.13.1 | MIT |
| [phf_shared](https://docs.rs/crate/phf_shared/0.13.1/source/) | 0.13.1 | MIT |
| [pin-project-lite](https://docs.rs/crate/pin-project-lite/0.2.18/source/) | 0.2.18 | Apache-2.0 OR MIT |
| [plist](https://docs.rs/crate/plist/1.10.4/source/) | 1.10.4 | MIT |
| [png](https://docs.rs/crate/png/0.18.1/source/) | 0.18.1 | MIT OR Apache-2.0 |
| [potential_utf](https://docs.rs/crate/potential_utf/0.1.6/source/) | 0.1.6 | Unicode-3.0 |
| [powerfmt](https://docs.rs/crate/powerfmt/0.2.1/source/) | 0.2.1 | MIT OR Apache-2.0 |
| [precomputed-hash](https://docs.rs/crate/precomputed-hash/0.1.1/source/) | 0.1.1 | MIT |
| [proc-macro2](https://docs.rs/crate/proc-macro2/1.0.107/source/) | 1.0.107 | MIT OR Apache-2.0 |
| [quick-xml](https://docs.rs/crate/quick-xml/0.42.0/source/) | 0.42.0 | MIT |
| [quote](https://docs.rs/crate/quote/1.0.47/source/) | 1.0.47 | MIT OR Apache-2.0 |
| [raw-window-handle](https://docs.rs/crate/raw-window-handle/0.6.2/source/) | 0.6.2 | MIT OR Apache-2.0 OR Zlib |
| [regex](https://docs.rs/crate/regex/1.13.2/source/) | 1.13.2 | MIT OR Apache-2.0 |
| [regex-automata](https://docs.rs/crate/regex-automata/0.4.19/source/) | 0.4.19 | MIT OR Apache-2.0 |
| [regex-syntax](https://docs.rs/crate/regex-syntax/0.8.12/source/) | 0.8.12 | MIT OR Apache-2.0 |
| [rusqlite](https://docs.rs/crate/rusqlite/0.37.0/source/) | 0.37.0 | MIT |
| [rustc-hash](https://docs.rs/crate/rustc-hash/2.1.3/source/) | 2.1.3 | Apache-2.0 OR MIT |
| [same-file](https://docs.rs/crate/same-file/1.0.6/source/) | 1.0.6 | Unlicense/MIT |
| [schemars](https://docs.rs/crate/schemars/0.8.22/source/) | 0.8.22 | MIT |
| [schemars_derive](https://docs.rs/crate/schemars_derive/0.8.22/source/) | 0.8.22 | MIT |
| [scopeguard](https://docs.rs/crate/scopeguard/1.2.0/source/) | 1.2.0 | MIT OR Apache-2.0 |
| [selectors](https://docs.rs/crate/selectors/0.38.0/source/) | 0.38.0 | MPL-2.0 |
| [semver](https://docs.rs/crate/semver/1.0.28/source/) | 1.0.28 | MIT OR Apache-2.0 |
| [serde](https://docs.rs/crate/serde/1.0.229/source/) | 1.0.229 | MIT OR Apache-2.0 |
| [serde-untagged](https://docs.rs/crate/serde-untagged/0.1.9/source/) | 0.1.9 | MIT OR Apache-2.0 |
| [serde_core](https://docs.rs/crate/serde_core/1.0.229/source/) | 1.0.229 | MIT OR Apache-2.0 |
| [serde_derive](https://docs.rs/crate/serde_derive/1.0.229/source/) | 1.0.229 | MIT OR Apache-2.0 |
| [serde_derive_internals](https://docs.rs/crate/serde_derive_internals/0.29.1/source/) | 0.29.1 | MIT OR Apache-2.0 |
| [serde_json](https://docs.rs/crate/serde_json/1.0.154/source/) | 1.0.154 | MIT OR Apache-2.0 |
| [serde_repr](https://docs.rs/crate/serde_repr/0.1.21/source/) | 0.1.21 | MIT OR Apache-2.0 |
| [serde_spanned](https://docs.rs/crate/serde_spanned/1.1.3/source/) | 1.1.3 | MIT OR Apache-2.0 |
| [serde_with](https://docs.rs/crate/serde_with/3.25.0/source/) | 3.25.0 | MIT OR Apache-2.0 |
| [serde_with_macros](https://docs.rs/crate/serde_with_macros/3.25.0/source/) | 3.25.0 | MIT OR Apache-2.0 |
| [serialize-to-javascript](https://docs.rs/crate/serialize-to-javascript/0.1.2/source/) | 0.1.2 | MIT OR Apache-2.0 |
| [serialize-to-javascript-impl](https://docs.rs/crate/serialize-to-javascript-impl/0.1.2/source/) | 0.1.2 | MIT OR Apache-2.0 |
| [servo_arc](https://docs.rs/crate/servo_arc/0.4.3/source/) | 0.4.3 | MIT OR Apache-2.0 |
| [sha2](https://docs.rs/crate/sha2/0.11.1/source/) | 0.11.1 | MIT OR Apache-2.0 |
| [simd-adler32](https://docs.rs/crate/simd-adler32/0.3.10/source/) | 0.3.10 | MIT |
| [siphasher](https://docs.rs/crate/siphasher/1.0.4/source/) | 1.0.4 | MIT OR Apache-2.0 |
| [smallvec](https://docs.rs/crate/smallvec/1.16.6/source/) | 1.16.6 | MIT OR Apache-2.0 |
| [softbuffer](https://docs.rs/crate/softbuffer/0.4.8/source/) | 0.4.8 | MIT OR Apache-2.0 |
| [stable_deref_trait](https://docs.rs/crate/stable_deref_trait/1.2.1/source/) | 1.2.1 | MIT OR Apache-2.0 |
| [string_cache](https://docs.rs/crate/string_cache/0.9.0/source/) | 0.9.0 | MIT OR Apache-2.0 |
| [strsim](https://docs.rs/crate/strsim/0.11.1/source/) | 0.11.1 | MIT |
| [syn](https://docs.rs/crate/syn/2.0.119/source/) | 2.0.119 | MIT OR Apache-2.0 |
| [syn](https://docs.rs/crate/syn/3.0.10/source/) | 3.0.10 | MIT OR Apache-2.0 |
| [synstructure](https://docs.rs/crate/synstructure/0.14.0/source/) | 0.14.0 | MIT |
| [tao](https://docs.rs/crate/tao/0.37.3/source/) | 0.37.3 | Apache-2.0 |
| [tauri](https://docs.rs/crate/tauri/2.12.7/source/) | 2.12.7 | Apache-2.0 OR MIT |
| [tauri-codegen](https://docs.rs/crate/tauri-codegen/2.7.6/source/) | 2.7.6 | Apache-2.0 OR MIT |
| [tauri-macros](https://docs.rs/crate/tauri-macros/2.7.6/source/) | 2.7.6 | Apache-2.0 OR MIT |
| [tauri-runtime](https://docs.rs/crate/tauri-runtime/2.12.4/source/) | 2.12.4 | Apache-2.0 OR MIT |
| [tauri-runtime-wry](https://docs.rs/crate/tauri-runtime-wry/2.12.5/source/) | 2.12.5 | Apache-2.0 OR MIT |
| [tauri-utils](https://docs.rs/crate/tauri-utils/2.10.4/source/) | 2.10.4 | Apache-2.0 OR MIT |
| [tendril](https://docs.rs/crate/tendril/0.5.1/source/) | 0.5.1 | MIT OR Apache-2.0 |
| [thiserror](https://docs.rs/crate/thiserror/2.0.21/source/) | 2.0.21 | MIT OR Apache-2.0 |
| [thiserror-impl](https://docs.rs/crate/thiserror-impl/2.0.21/source/) | 2.0.21 | MIT OR Apache-2.0 |
| [time](https://docs.rs/crate/time/0.3.55/source/) | 0.3.55 | MIT OR Apache-2.0 |
| [time-core](https://docs.rs/crate/time-core/0.1.9/source/) | 0.1.9 | MIT OR Apache-2.0 |
| [time-macros](https://docs.rs/crate/time-macros/0.2.32/source/) | 0.2.32 | MIT OR Apache-2.0 |
| [tinystr](https://docs.rs/crate/tinystr/0.8.5/source/) | 0.8.5 | Unicode-3.0 |
| [tokio](https://docs.rs/crate/tokio/1.54.1/source/) | 1.54.1 | MIT |
| [toml](https://docs.rs/crate/toml/1.2.2+spec-1.1.0/source/) | 1.2.2+spec-1.1.0 | MIT OR Apache-2.0 |
| [toml_datetime](https://docs.rs/crate/toml_datetime/1.1.3+spec-1.1.0/source/) | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 |
| [toml_parser](https://docs.rs/crate/toml_parser/1.1.6+spec-1.1.0/source/) | 1.1.6+spec-1.1.0 | MIT OR Apache-2.0 |
| [toml_writer](https://docs.rs/crate/toml_writer/1.2.0+spec-1.1.0/source/) | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 |
| [tracing](https://docs.rs/crate/tracing/0.1.44/source/) | 0.1.44 | MIT |
| [tracing-core](https://docs.rs/crate/tracing-core/0.1.36/source/) | 0.1.36 | MIT |
| [tray-icon](https://docs.rs/crate/tray-icon/0.25.1/source/) | 0.25.1 | MIT OR Apache-2.0 |
| [typeid](https://docs.rs/crate/typeid/1.0.3/source/) | 1.0.3 | MIT OR Apache-2.0 |
| [typenum](https://docs.rs/crate/typenum/1.20.1/source/) | 1.20.1 | MIT OR Apache-2.0 |
| [unicode-ident](https://docs.rs/crate/unicode-ident/1.0.27/source/) | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 |
| [unicode-segmentation](https://docs.rs/crate/unicode-segmentation/1.13.3/source/) | 1.13.3 | MIT OR Apache-2.0 |
| [url](https://docs.rs/crate/url/2.5.9/source/) | 2.5.9 | MIT OR Apache-2.0 |
| [urlpattern](https://docs.rs/crate/urlpattern/0.6.0/source/) | 0.6.0 | MIT |
| [utf8_iter](https://docs.rs/crate/utf8_iter/1.1.0/source/) | 1.1.0 | Apache-2.0 OR MIT |
| [utf_types](https://docs.rs/crate/utf_types/1.0.0/source/) | 1.0.0 | Apache-2.0 OR MIT |
| [uuid](https://docs.rs/crate/uuid/1.29.3/source/) | 1.29.3 | Apache-2.0 OR MIT |
| [walkdir](https://docs.rs/crate/walkdir/2.5.1/source/) | 2.5.1 | Unlicense/MIT |
| [web-time](https://docs.rs/crate/web-time/1.1.0/source/) | 1.1.0 | MIT OR Apache-2.0 |
| [web_atoms](https://docs.rs/crate/web_atoms/0.2.6/source/) | 0.2.6 | MIT OR Apache-2.0 |
| [webview2-com](https://docs.rs/crate/webview2-com/0.39.1/source/) | 0.39.1 | MIT |
| [webview2-com-macros](https://docs.rs/crate/webview2-com-macros/0.8.1/source/) | 0.8.1 | MIT |
| [webview2-com-sys](https://docs.rs/crate/webview2-com-sys/0.39.1/source/) | 0.39.1 | MIT |
| [winapi-util](https://docs.rs/crate/winapi-util/0.1.11/source/) | 0.1.11 | Unlicense OR MIT |
| [window-vibrancy](https://docs.rs/crate/window-vibrancy/0.8.1/source/) | 0.8.1 | Apache-2.0 OR MIT |
| [windows](https://docs.rs/crate/windows/0.62.2/source/) | 0.62.2 | MIT OR Apache-2.0 |
| [windows-collections](https://docs.rs/crate/windows-collections/0.3.2/source/) | 0.3.2 | MIT OR Apache-2.0 |
| [windows-core](https://docs.rs/crate/windows-core/0.62.2/source/) | 0.62.2 | MIT OR Apache-2.0 |
| [windows-future](https://docs.rs/crate/windows-future/0.3.2/source/) | 0.3.2 | MIT OR Apache-2.0 |
| [windows-implement](https://docs.rs/crate/windows-implement/0.60.2/source/) | 0.60.2 | MIT OR Apache-2.0 |
| [windows-interface](https://docs.rs/crate/windows-interface/0.59.3/source/) | 0.59.3 | MIT OR Apache-2.0 |
| [windows-link](https://docs.rs/crate/windows-link/0.2.1/source/) | 0.2.1 | MIT OR Apache-2.0 |
| [windows-numerics](https://docs.rs/crate/windows-numerics/0.3.1/source/) | 0.3.1 | MIT OR Apache-2.0 |
| [windows-result](https://docs.rs/crate/windows-result/0.4.1/source/) | 0.4.1 | MIT OR Apache-2.0 |
| [windows-strings](https://docs.rs/crate/windows-strings/0.5.1/source/) | 0.5.1 | MIT OR Apache-2.0 |
| [windows-sys](https://docs.rs/crate/windows-sys/0.61.2/source/) | 0.61.2 | MIT OR Apache-2.0 |
| [windows-threading](https://docs.rs/crate/windows-threading/0.2.1/source/) | 0.2.1 | MIT OR Apache-2.0 |
| [windows-version](https://docs.rs/crate/windows-version/0.1.7/source/) | 0.1.7 | MIT OR Apache-2.0 |
| [winnow](https://docs.rs/crate/winnow/1.0.5/source/) | 1.0.5 | MIT |
| [writeable](https://docs.rs/crate/writeable/0.6.4/source/) | 0.6.4 | Unicode-3.0 |
| [wry](https://docs.rs/crate/wry/0.57.3/source/) | 0.57.3 | Apache-2.0 OR MIT |
| [yoke](https://docs.rs/crate/yoke/0.8.4/source/) | 0.8.4 | Unicode-3.0 |
| [yoke-derive](https://docs.rs/crate/yoke-derive/0.8.4/source/) | 0.8.4 | Unicode-3.0 |
| [zerofrom](https://docs.rs/crate/zerofrom/0.1.8/source/) | 0.1.8 | Unicode-3.0 |
| [zerofrom-derive](https://docs.rs/crate/zerofrom-derive/0.1.8/source/) | 0.1.8 | Unicode-3.0 |
| [zerotrie](https://docs.rs/crate/zerotrie/0.2.5/source/) | 0.2.5 | Unicode-3.0 |
| [zerovec](https://docs.rs/crate/zerovec/0.11.9/source/) | 0.11.9 | Unicode-3.0 |
| [zerovec-derive](https://docs.rs/crate/zerovec-derive/0.11.7/source/) | 0.11.7 | Unicode-3.0 |
| [zmij](https://docs.rs/crate/zmij/1.0.23/source/) | 1.0.23 | MIT |

## Repository content

The [Code of Conduct](CODE_OF_CONDUCT.md) adapts Contributor Covenant 2.1 under CC BY 4.0. The repository screenshots show the Windows preview with sample tasks. The icon and screenshots are present in project history. Confirm their ownership and redistribution rights when preparing a release.
