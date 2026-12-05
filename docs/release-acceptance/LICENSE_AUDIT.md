# 分发许可核对

本次检查覆盖 PR #7 的 Windows x64 NSIS 与 Apple Silicon App/DMG。此处的包核验与[维护者桌面验收](CHECKLIST.md#实机验收证据汇总)分别记录。 [PR #7](https://github.com/YidanPan/Kairos/pull/7)

| 核验对象 | 状态 | 证据 |
| --- | --- | --- |
| 旧 NSIS 样本 | FAIL | 基线 `3c99433b` 的本地 `Kairos_1.0.0_x64-setup.exe`，SHA-256 `0232086a65866fb68dd02e3f834228b7d07c116458137ab0ad430c9b4048d313`，解包缺少许可和源码说明。 |
| 上轮随包许可核验 | PASS | `ebedbd0` 的本地 NSIS 候选 SHA-256 `d417a447e8d64620d0855957532f137dc61027a926d4c034749e772deea120f1`。该包的基础许可资源通过核对，插件仍为历史官方 DLL。 |
| 本轮重建的 NSIS 实包 | PASS | 本地 `Kairos_1.0.0_x64-setup.exe` SHA-256 `695daf868869b7f79e43b5a50dff0088777175295ea7da6f118292bc7ad21d00`。解包比对五份基础许可资源、四份插件证据、新 x86 DLL 及包内应用的 SQLite 3.54.1。 |
| 重建的 arm64 App/DMG | PASS | Apple Silicon CI 实际构建 App 和 DMG，验证 arm64、`app.kairos.desktop`、SQLite 3.54.1 和启动建库。只读挂载 DMG 后，逐字节比对两份 App 的五份许可资源。DMG SHA-256 `2028c7b0b24dfe31af4c3d0ddbed80634078628361f679c847ed68c407aaa919`。 [Apple Silicon CI](https://github.com/YidanPan/Kairos/actions/runs/47462892605/job/145492481783) |
| MPL 源码随包可用 | PASS | `option-ext 0.2.0` 在两端发布依赖图中。实际未修改源码归档与 `Cargo.lock` 哈希一致，保留 MPL 2.0 文本和下载方式。Windows 随包交付已解包验证，macOS 随包核验见 CI。 [对应源码说明](../../src-tauri/release-notices/SOURCES.md) |
| 历史官方 Tauri NSIS 插件 | 历史证据缺口 | 官方 DLL 的原始锁文件或 SBOM 未公开。当前候选改用锁定重建的插件。 |
| 当前 NSIS 插件及许可材料 | PASS | 本地与 Windows runner 各两次干净重建，所得 DLL 哈希一致。CI 解包比对五份基础许可与四份插件证据，并通过全新安装、运行中旧版的覆盖升级、关闭旧进程、安全快照、数据保留和卸载。CI 的 NSIS SHA-256 `ec33be6555a194f55fbd753e779f0054b86d7afaf505fb28d1ed510fdc4f84b8`。 [Windows CI](https://github.com/YidanPan/Kairos/actions/runs/47462892605/job/145492481366) |
| 当前展示及打包素材 | PASS | 原创矢量图标和隔离环境实拍截图已替换旧素材。[素材溯源报告](VISUAL_ASSET_PROVENANCE.md) |

上述托管构建及回归对应产品提交 `2988499fa58442e3845f6f9b99c10a710725d37f`，Ubuntu、Windows 和 macOS 三项均通过。后续提交的状态以 PR Checks 为准。 [三平台 CI](https://github.com/YidanPan/Kairos/actions/runs/47462892605)

## 实际分发内容及证据边界

| 类别 | 结果 |
| --- | --- |
| 两端前端运行组件 | 生产锁文件包含 `@tauri-apps/api 2.12.5`、`react 19.3.1`、`react-dom 19.3.1` 和 `scheduler 0.28.0`。四项的上游许可随应用交付。 |
| 两端 Rust 运行组件 | 按正常依赖边排除过程宏，Windows 155 项、macOS 172 项，合计去重 195 项，随包附其原始许可或通知，包含单独标明的 SQLite 3.54.1 公有领域声明。此口径可能多于链接成品中的实际组件。代码生成器输出及预编译插件须单独判断。完整解析图仍保留在[仓库依赖清单](../../THIRD_PARTY_NOTICES.md)。 |
| Windows 安装器内容 | 7-Zip 可见 `kairos.exe`、`kairos-backup.exe`、`uninstall.exe`、`System.dll`、`nsDialogs.dll`、`StartMenu.dll`、`NSISdl.dll`、`nsis_tauri_utils.dll` 和 `modern-wizard.bmp`。构建使用 NSIS 3.13。分发的 stub、通用插件和向导图受 NSIS 上游条款约束，LZMA 模块遵循 CPL 1.0。随包附 NSIS 原始 `COPYING`，源码说明指向官方版本归档。 [NSIS 3.13 源码](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/) · [NSIS 许可证](https://nsis.sourceforge.io/License) · [Tauri 使用的 NSIS 工具链](https://github.com/tauri-apps/binary-releases/releases/tag/nsis-3.13) |
| Tauri NSIS 插件 | Tauri CLI 2.12.6 仍按内置哈希准备官方工具缓存。实际安装器使用经校验的自定义模板，从工作区加载锁定重建的 DLL。随包附精确锁文件、SBOM、构建记录及许可正文。 [Tauri 打包源码](https://github.com/tauri-apps/tauri/blob/tauri-cli-v2.12.6/crates/tauri-bundler/src/bundle/windows/nsis/mod.rs) · [插件源码](https://github.com/tauri-apps/nsis-tauri-utils/tree/13d9edd27b69310e108d6fbd49f90992f8a05390) |
| 外部运行时 | 生成的 NSIS 脚本设置 `downloadBootstrapper`，缺少 WebView2 Evergreen Runtime 时从 Microsoft 下载引导程序；实际安装包未内嵌该引导程序或完整运行时。macOS 使用系统 WebKit。 [Microsoft 部署文档](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#the-evergreen-runtime-distribution-mode) |
| 开发和构建工具 | ESLint 及其 `cross-spawn 7.1.2`、TypeScript、Vite、NSIS 编译器、DMG 打包工具、Rust 过程宏和测试依赖单独记录。安装器 stub 和插件属于分发物。 |

打包资源由 [`tauri.conf.json`](../../src-tauri/tauri.conf.json) 配置。Windows 安装目录为 `licenses`，macOS 为 `Kairos.app/Contents/Resources/licenses`。下载渠道应保留与具体二进制匹配的通知与源码说明。发现工具链或依赖版本变动时，还应重新比对对应上游文本。[发布许可文本](../../src-tauri/release-notices/THIRD_PARTY_LICENSES.txt) · [源码获取说明](../../src-tauri/release-notices/SOURCES.md)

## NSIS 3.13 组件与预编译插件

Tauri CLI 2.12.6 固定下载的 [NSIS 工具包](https://github.com/tauri-apps/binary-releases/releases/tag/nsis-3.13) 的 SHA-256 是 `ba63dffc4410ee89193e1cb5a41989991bd77c61068da17e3156d136b7b0b3d8`。已读取[官方版本源码包](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/nsis-3.13-src.tar.bz2/download)，SHA-256 为 `a8ffe024602d46b6d766f9e1ce30c324ad2a24daeacd3efc2642d436a0c157ac`。

| 安装包组件 | 核验及适用材料 |
| --- | --- |
| NSIS stub、`StartMenu.dll`、`System.dll`、`nsDialogs.dll` | 三个解包 DLL 与该 NSIS 工具包逐字节一致。来源分别见源码的 `Contrib/StartMenu`、`Contrib/System` 和 `Contrib/nsDialogs`。沿用 NSIS `COPYING` 所列的 zlib/libpng 条款。`makensis.exe` 是构建工具。 |
| `NSISdl.dll` | 解包 DLL 与工具包一致。源码有独立的 `Contrib/NSISdl/License.txt`，版权所有者为 Yaroslav Faybishenko 和 Justin Frankel。其 zlib 风格许可及版权声明作为 [NSISdl-LICENSE.txt](../../src-tauri/release-notices/NSISdl-LICENSE.txt) 随包提供。 |
| Solid LZMA、`modern-wizard.bmp` | 解包报告 Solid LZMA。工具包提供 `lzma_solid-x86-unicode` stub，LZMA 模块采用 CPL-1.0。安装向导图与工具包 `Contrib/Graphics/Wizard/win.bmp` 字节一致。NSIS `COPYING` 及对应源码获取说明随包提供。 |
| `nsis_tauri_utils.dll` 0.5.3 | 解包 DLL SHA-256 `5ba143b5db4a87d32d6e7802e033330aae56cbceabe0d1e3ba41948385ad4709` 与[上游发布资产](https://github.com/tauri-apps/nsis-tauri-utils/releases/tag/nsis_tauri_utils-v0.5.3)一致。发布 SHA-1 也与 Tauri 固定值一致。源码及直接许可见[上游提交](https://github.com/tauri-apps/nsis-tauri-utils/tree/13d9edd27b69310e108d6fbd49f90992f8a05390)，随包提供 MIT 和 Apache-2.0。 |
| `nsis-process`、`nsis-semvercompare`、`nsis-string` | 在同一源码提交中的组件版本分别为 `0.4.4`、`0.3.0`、`0.1.0`。`build.rs` 把三个组件的源代码合入 `nsis_tauri_utils.dll`，实包中无这三个独立 DLL。它们采用工作区 MIT 或 Apache-2.0。 |
| Rust 插件依赖 | 源码记录 `nsis-plugin-api` 为本地依赖，可见运行角色的外部依赖约束为 `semver = "1.0"` 和 `windows-sys = "0.61.2"`。`nsis-fn`、`syn`、`quote` 和 `proc-macro2` 属于过程宏构建链。该源码归档未包含 `Cargo.lock`，发布构建调用 `cargo build --release`，发行资产只有 DLL，本次也未能取得其制品证明或精确依赖清单。约束值并非历史解析结果。 |

### 历史证据与锁定重建

上游 Release 仅提供 DLL。检查了源码标签、同一提交和发行日期的 Actions 记录、制品列表、构建工作流及对应发行哈希的证明入口。没有找到可公开读取的构建日志、制品、SBOM 或证明。源代码忽略 `Cargo.lock`，发布命令也未使用 `--locked`。下列版本仅对应 Kairos 重建的 DLL，不用于推定官方 DLL 的历史依赖。

| 类别 | Kairos 重建输入 |
| --- | --- |
| 安装器加载的 DLL | `nsis-tauri-utils 0.5.3`，上游提交 `13d9edd27b69310e108d6fbd49f90992f8a05390`。新 DLL SHA-256 `7ecaa3c5164ab555b996884f9f67c55d9d7db51ea4315fc0f0ae84efe28e3f9f`。 |
| 静态合入 | `nsis-process 0.4.4`、`nsis-semvercompare 0.3.0`、`nsis-string 0.1.0` 源码由 `build.rs` 合入。`nsis-plugin-api 0.0.0`、`semver 1.0.28`、`windows-sys 0.61.2`、`windows-link 0.2.1` 属于目标依赖。Windows API 由系统提供。 |
| 宿主构建阶段 | `nsis-fn 0.0.0`、`syn 2.0.119`、`quote 1.0.47`、`proc-macro2 1.0.107`、`unicode-ident 1.0.27`。这些过程宏依赖不作为独立运行文件交付。 |
| 工具链 | Rust `1.100.0`、`i686-pc-windows-msvc`、Release、`--locked`。`rust-lld` 使用 `/Brepro`、`/debug:none`、`/nodefaultlib:msvcrt` 和路径重映射。插件使用 Win32 导入及 Rust compiler-builtins。已确认不同 MSVC 版本的默认 CRT guard stub 字节不一致，重建显式排除此默认链接输入。插件是 x86，应用程序仍为 x64。 |
| 分发证据 | Windows 包安装 `licenses/nsis-plugin/` 下的 `Cargo.lock`、`build.json`、`sbom.cdx.json`、`licenses.txt`。SBOM 根据实际 Cargo 构建记录及目标解析图生成，带有注册表源码归档哈希和实际 DLL 哈希。许可正文包含源码版权、依赖许可及 Rust 工具链通知。 |

在 [构建目录](../../src-tauri/windows/nsis-plugin/README.md) 保留了锁文件、校验过的原始源码和 Tauri 模板。生成的模板替换一条 `!addplugindir` 指令，并管理四份随包证据的安装和卸载。Tauri 原有下载与缓存校验仍然生效。独立重建的 DLL 必须与审核哈希相同，最终安装器另记产物哈希。Windows CI 解包比对 DLL、锁、许可和 SBOM，并将安装、覆盖升级、退出、快照和卸载测试限定在干净的 GitHub 托管账户中。

## 素材版权审计清单

图标和三张截图已替换为此次 PR 的项目资产。原始历史版本仍标记为 `source-unverified`；[素材溯源报告](VISUAL_ASSET_PROVENANCE.md)记录可编辑源文件、实际截图方式、授权依据及文件哈希。
