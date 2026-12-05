# PR #7 最终验收清单

实机验收基线 `3c99433b08a46ff96bb30ce3034a3a82443754d6`。Windows 和 macOS 的当前打包检查以最终 PR 提交的 [CI](https://github.com/YidanPan/Kairos/pull/7/checks) 为准。更换提交或重建安装包后，保留原有证据的提交与产物标识。

## 实机验收证据汇总

| 平台 | 维护者结论 | 实测环境与日期 | 实测产物 | 可复用证据 |
| --- | --- | --- | --- | --- |
| Windows 11 x64 | PASS | 自动化复验用 Windows 11 家庭版 26H2、Build `26300.9711`、Intel Core Ultra 9 275HX、独立 `KairosQA` 账户，于 2026-12-04 22:27–22:28（UTC+08）完成。 | 自动化复验使用 `Kairos_1.0.0_x64-setup.exe`，SHA-256 `BA8AD6AE…DDB0`。 | 13 条自动化 PASS，加 3 项维护者人工 PASS。详见 [Windows 实机记录](WINDOWS.md#最终实机验收记录)。 |
| macOS Apple Silicon（arm64） | PASS | 实测 macOS 版本、芯片型号、隔离方式与验收日期待补充。 | 版本、文件名及 SHA-256 待补充。历史预览 DMG 与 PR 构建有独立记录。 | [旧预览实机记录](../progress.md#macos-preview-verification)为 macOS 15.6、M4，覆盖任务编辑与持久化、菜单栏、窗口调整和通知送达。 |

macOS 的逐项结果和对应日志或截图位置待补充。Windows 的三项人工确认未提供单独的执行时间、设备与安装包哈希。

## 已有证据

| 验收项 | 状态 | 证据 |
| --- | --- | --- |
| PR 基线与状态 | PASS | [PR #7](https://github.com/YidanPan/Kairos/pull/7) 目标为 `main`。完整许可放行前保持 Draft。 |
| Ubuntu 前端 | PASS | [同一提交的 CI](https://github.com/YidanPan/Kairos/actions/runs/47287986229/job/144889215707) 通过。 |
| Windows x64 Rust 与 NSIS | PASS | [Windows CI](https://github.com/YidanPan/Kairos/actions/runs/47287986229/job/144889216107) 通过。本地安装包已核对哈希，包内 x64 程序实测 SQLite 3.54.1。 |
| Apple Silicon App/DMG 与启动冒烟 | PASS | [Apple Silicon CI](https://github.com/YidanPan/Kairos/actions/runs/47287986229/job/144889216252) 核对 arm64、DMG 校验和、SQLite 和启动建库。 |
| 历史安装包身份 | PASS | [Windows](WINDOWS.md#准备安装包)和 [macOS](MACOS.md#覆盖升级及卸载) 旧预览资产已核对 SHA-256。历史数据库需要另行生成。 |
| 迁移与备份的自动化回归 | PASS | 同一提交的隔离测试覆盖 schema 1–4 → 8、8 → 8、只读预览、Merge、Replace、WAL/SHM 策略及事务回滚。 |
| 本地前端、Rust 和安全扫描 | PASS | `npm ci`、lint、12 项前端测试、构建、Rust 格式检查及 39 项 Rust 测试通过。npm 和 RustSec 审计为 0 项漏洞命中。RustSec 数据库提交 `8dd68b7c` 仍报告维护、健全性和撤回警告。 |

## Windows 桌面逐项验收

Windows 实机验收汇总为 **PASS**。`KairosQA` 第三轮 `results-20261204-222757-206-resume` 的 13 条 PASS 与下列 3 项人工 PASS，共有 16 条通过证据。原始自动化结果保留该三项的合并 BLOCKED 记录。其余独立的操作或历史样本证据按下表保留。 [Windows 自动验收](WINDOWS.md#本轮-windows-自动验收)

| 验收项 | 状态 | 证据或待提供材料 |
| --- | --- | --- |
| 隔离 Windows 11 x64 环境 | PASS | `KairosQA` 本地账户实际运行，Windows 11 家庭版 26H2、Build 26300.9711。 |
| 全新安装与建库 | PASS | 首轮记录安装和建库，第三轮有主窗口截图并验证 schema 8 和完整性。 |
| 创建、编辑、完成、移入回收站及持久化 | PASS | UI 与 SQLite 均验证了合成任务。重启后的任务见 `persisted.png`。 |
| 回收站恢复 | BLOCKED | 当前续测范围为移入回收站。恢复操作仍需证据。 |
| 关闭到托盘、全局快捷键、窗口扩展与恢复 | PASS | 记录同一个窗口隐藏、由 `Ctrl+Alt+Shift+T` 恢复，以及窗口尺寸变化。 |
| Explorer 系统托盘菜单 | PASS | Maintainer-confirmed manual verification。 |
| Windows 原生通知 | PASS | Maintainer-confirmed manual verification。 |
| 系统睡眠与唤醒 | PASS | Maintainer-confirmed manual verification。 |
| 从旧 Windows 预览覆盖升级 | PASS | 升级基于旧预览生成的隔离副本，安全快照和升级后数据均已核对。证据见 `upgraded.png`。 |
| 旧源码 schema 4 数据升级 | BLOCKED | 旧源码构建或可核实的测试库副本、schema 与升级前后结果。 |
| Merge、Replace、不可信备份拒绝 | BLOCKED | 实机 UI 操作及独立副本的前后结果，可用合成任务。 |
| 卸载与数据保留 | PASS | 静默卸载后数据库 SHA-256 不变，重装后仍能读取合成任务。证据见 `reinstalled.png`。 |

## macOS 桌面逐项证据待补充

| 验收项 | 状态 | 待提供证据 |
| --- | --- | --- |
| 实机、隔离账户与候选取得 | BLOCKED | Apple Silicon 硬件、macOS 版本、隔离账户和本次构建出处。PR 运行没有可下载产物。 |
| 实机 DMG、arm64、Bundle ID 和 SQLite | BLOCKED | 候选 SHA-256、`hdiutil verify`、`lipo`、`CFBundleIdentifier` 和 SQLite 版本输出。 |
| 安装、首次启动、建库与持久化 | BLOCKED | 专用账户的安装路径、测试库、任务编辑和重启记录。 |
| 原生通知、菜单栏、全局快捷键 | BLOCKED | 系统通知和操作、菜单栏及前后台快捷键测试。 |
| 窗口、全屏、睡眠唤醒 | BLOCKED | 窗口模式、全屏、唤醒恢复及设备覆盖率。 |
| 从旧 macOS 预览覆盖升级 | BLOCKED | 旧 DMG 哈希、旧版生成的数据副本、候选哈希、升级后核对。 |
| Merge、Replace、卸载与数据保留 | BLOCKED | 两种恢复模式、卸载前后测试库哈希和重装读取结果。 |

## 分发许可与 PR 放行

| 验收项 | 状态 | 证据或待提供材料 |
| --- | --- | --- |
| 第三方清单和运行依赖核对 | PASS | npm 和 Cargo 锁文件、依赖图与[许可报告](LICENSE_AUDIT.md)的核对记录。 |
| Windows 实包许可文件 | PASS | 本地候选已解包比对五份许可资源，并核实生成的 NSIS 脚本启用了 MIT 许可页。 [许可报告](LICENSE_AUDIT.md) |
| macOS 实包许可文件 | PASS | Apple Silicon CI 逐字节比对独立 App 和 DMG 内的五份许可资源。 [Apple Silicon CI](https://github.com/YidanPan/Kairos/actions/runs/47462892605/job/145492481783) |
| MPL 与 NSIS LZMA 文本和源码位置 | PASS | 核对 [随包源码说明](../../src-tauri/release-notices/SOURCES.md)。MPL 源码归档与锁文件哈希一致。CPL 文本及对应源码位置来自 NSIS 3.13。 |
| 当前 NSIS 插件的完整通知与回归 | PASS | 本地与 Windows CI 重建 DLL 字节一致。NSIS 实包内的许可、锁文件、构建记录和 SBOM 均通过核对，安装、运行中升级、关闭和卸载回归通过。 [Windows CI](https://github.com/YidanPan/Kairos/actions/runs/47462892605/job/145492481366) |
| 当前分发素材 | PASS | 本分支使用已记录来源的项目图标和实际应用截图。旧版来源信息保留在[素材溯源报告](VISUAL_ASSET_PROVENANCE.md)。 |
| Review 状态 | Draft | 按维护者指示保持 Draft。插件审计放行要求锁定重建、实包校验、安装回归及最终提交的 [三平台 CI](https://github.com/YidanPan/Kairos/pull/7/checks) 全部通过。 |

每次实机测试记录 OS 版本与架构、环境类型、PR HEAD、安装包 SHA-256、样本来源或 schema、实际结果和证据位置。缺少输入时保留 BLOCKED。执行后未达到预期时记录 FAIL、可复现步骤和脱敏证据。
