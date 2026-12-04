# 分发许可核对

本次检查覆盖 PR #7 的 Windows x64 NSIS 与 Apple Silicon App/DMG。此处的包核验与[维护者桌面验收](CHECKLIST.md#实机验收证据汇总)分别记录。 [PR #7](https://github.com/YidanPan/Kairos/pull/7)

| 核验对象 | 状态 | 证据 |
| --- | --- | --- |
| 旧 NSIS 样本 | FAIL | 基线 `3c99433b` 的本地 `Kairos_1.0.0_x64-setup.exe`，SHA-256 `0232086a65866fb68dd02e3f834228b7d07c116458137ab0ad430c9b4048d313`，解包缺少许可和源码说明。 |
| 本轮重建的 NSIS 实包 | PASS | `Kairos_1.0.0_x64-setup.exe`，SHA-256 `d417a447e8d64620d0855957532f137dc61027a926d4c034749e772deea120f1`。7-Zip 26.06 解包逐字节比对五份 `licenses/` 资源。生成的 NSIS 脚本和编译输入确认启用了与项目 `LICENSE` 文本一致的 MIT 许可页。包内程序经 PE 头核实为 x64，SQLite 3.54.1，包标识 `app.kairos.desktop`。 |
| 重建的 arm64 App/DMG | CI | Apple Silicon CI 构建、校验并只读挂载 DMG，逐字节比对独立 App 和 DMG 内置 App 的全部五份许可资源。产物 SHA-256、标识符、架构、SQLite 和启动冒烟结果关联到同一提交。 [PR Checks](https://github.com/YidanPan/Kairos/pull/7/checks) |
| MPL 源码随包可用 | PASS | `option-ext 0.2.0` 在两端发布依赖图中。实际未修改源码归档与 `Cargo.lock` 哈希一致，保留 MPL 2.0 文本和下载方式。Windows 随包交付已解包验证，macOS 随包核验见 CI。 [对应源码说明](../../src-tauri/release-notices/SOURCES.md) |
| 预编译 Tauri NSIS 插件的完整通知 | BLOCKED | 已随包收录插件直接许可。上游固定提交未提供 `Cargo.lock`。需要该 DLL 的精确构建清单或 SBOM，逐一核对实用的传递组件及通知。 |
| 当前展示及打包素材 | PASS | 原创矢量图标和隔离环境实拍截图已替换旧素材。[素材溯源报告](VISUAL_ASSET_PROVENANCE.md) |

## 实际分发内容及证据边界

| 类别 | 结果 |
| --- | --- |
| 两端前端运行组件 | 生产锁文件包含 `@tauri-apps/api 2.12.5`、`react 19.3.1`、`react-dom 19.3.1` 和 `scheduler 0.28.0`。四项的上游许可随应用交付。 |
| 两端 Rust 运行组件 | 按正常依赖边排除过程宏，Windows 155 项、macOS 172 项，合计去重 195 项，随包附其原始许可或通知，包含单独标明的 SQLite 3.54.1 公有领域声明。此口径可能多于链接成品中的实际组件。代码生成器输出及预编译插件须单独判断。完整解析图仍保留在[仓库依赖清单](../../THIRD_PARTY_NOTICES.md)。 |
| Windows 安装器内容 | 7-Zip 可见 `kairos.exe`、`kairos-backup.exe`、`uninstall.exe`、`System.dll`、`nsDialogs.dll`、`StartMenu.dll`、`NSISdl.dll`、`nsis_tauri_utils.dll` 和 `modern-wizard.bmp`。构建使用 NSIS 3.13。分发的 stub、通用插件和向导图受 NSIS 上游条款约束，LZMA 模块遵循 CPL 1.0。随包附 NSIS 原始 `COPYING`，源码说明指向官方版本归档。 [NSIS 3.13 源码](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/) · [NSIS 许可证](https://nsis.sourceforge.io/License) · [Tauri 使用的 NSIS 工具链](https://github.com/tauri-apps/binary-releases/releases/tag/nsis-3.13) |
| 预编译 Tauri NSIS 插件 | Tauri CLI 2.12.6 固定 `nsis_tauri_utils` 0.5.3，与本地工具链的 DLL 校验值吻合。随包附已固定源码提交中的 MIT 和 Apache-2.0 文本。 [Tauri 打包源码](https://github.com/tauri-apps/tauri/blob/tauri-cli-v2.12.6/crates/tauri-bundler/src/bundle/windows/nsis/mod.rs) · [插件源码](https://github.com/tauri-apps/nsis-tauri-utils/tree/13d9edd27b69310e108d6fbd49f90992f8a05390) |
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

### 预编译插件的放行条件

仍需一份与已核对的 DLL 哈希对应的上游锁文件、SBOM 或等效构建证据，才能核对该实际 DLL 中的精确传递组件和额外通知。若上游记录不可得，重新构建或替换是可行方案，前提是固定 Rust 工具链和 `Cargo.lock`，保留完整通知，并确认最终 NSIS 实包实际嵌入了新 DLL。当前 Tauri 工具链按硬编码 SHA-1 校验官方 DLL，单独替换本地工具缓存无法形成可复现的打包流程。替换需要显式集成并针对安装器的版本比较、进程检测和关闭行为做回归检查。该证据缺口保持 BLOCKED。

## 素材版权审计清单

图标和三张截图已替换为此次 PR 的项目资产。原始历史版本仍标记为 `source-unverified`；[素材溯源报告](VISUAL_ASSET_PROVENANCE.md)记录可编辑源文件、实际截图方式、授权依据及文件哈希。
