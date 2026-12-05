# Kairos PR #7 人工验收

应用内更新的发布验收见 [App updater release acceptance](UPDATER.md)。

这份指南用于核对 Windows 11 x64 和 Apple Silicon macOS 的实际安装、桌面交互、历史数据升级和分发许可。验收基线为 `3c99433b08a46ff96bb30ce3034a3a82443754d6`。记录核对日期为 2026-12-04（北京时间）。 [PR #7](https://github.com/YidanPan/Kairos/pull/7) · [该提交的 CI](https://github.com/YidanPan/Kairos/actions/runs/47287986229)

| 项目 | 状态 | 入口 |
| --- | --- | --- |
| CI 和原生构建 | CI | 基线已验证三平台构建与 macOS 启动冒烟。最终提交的实包许可检查见 [PR Checks](https://github.com/YidanPan/Kairos/pull/7/checks)。 |
| Windows 11 x64 桌面验收 | PASS | 隔离账户的 13 条自动化 PASS 与维护者确认的 3 项人工 PASS 均有记录。 [Windows 记录](WINDOWS.md#最终实机验收记录) |
| macOS Apple Silicon 桌面验收 | PASS | 维护者确认整体通过。实际测试包、日期、系统版本、芯片型号及逐项记录待补充。 [macOS 记录](MACOS.md#最终实机验收记录) |
| 当前分发素材 | PASS | 同一矢量源生成双平台图标，三张 README 截图来自隔离的实际 Windows 应用。 [素材溯源报告](VISUAL_ASSET_PROVENANCE.md) |
| 发布许可 | PASS | Windows 实包包含锁定重建的 NSIS 插件、许可与 SBOM。Apple Silicon CI 已核对实际 App 和 DMG 中的许可文件。 [证据和产物哈希](LICENSE_AUDIT.md) |

1. 在 [验收清单](CHECKLIST.md) 补录本次实机验收已有的证据。历史预览、本地构建和 CI 结果单独标记来源。
2. 核对重打包产物实际包含的许可文件及重建插件的回归记录。当前 [PR](https://github.com/YidanPan/Kairos/pull/7) 按维护者指示保留 Draft。最终使用 GitHub 的 **Create a merge commit**，保留预览分支的祖先关系。

### 结果怎么记录

| 标记 | 含义 |
| --- | --- |
| PASS | 有维护者明确确认或对应层级的验证结果。整体通过与逐项证据分别记录。 |
| FAIL | 已执行，证据显示与验收项预期不符。 |
| BLOCKED | 缺少测试环境、产物、历史样本或权属证据，当前无法完成。 |

提交证据时只用合成任务、截图和脱敏日志。记录 PR SHA、操作系统及架构、安装包 SHA-256、旧版来源、测试库版本、预期结果和实际结果。把有用户内容的数据库和原始日志留在隔离环境。

### 测试输入

- **已核实的 Windows 基线候选**来自整合 worktree 的本地 NSIS 构建。复制和校验步骤在 [Windows 指南](WINDOWS.md#准备安装包)。
- **macOS 基线构建**有 App、DMG 和启动冒烟记录。该 CI 未留存可下载产物。 [CI 运行记录](https://github.com/YidanPan/Kairos/actions/runs/47287986229)
- **旧预览包**有 Windows 和 macOS 两个已发布的预览标签，下载和 SHA-256 见两端指南。两套安装包显示的版本都是 `1.0.0`，必须用标签或提交与哈希判断来源。两个历史预览均包含 schema 8。
- **历史测试库**未找到已提供的可分发 fixture。用旧预览在隔离环境生成、关闭后复制 schema 8 测试库。旧 Windows schema 4 来自 `b469cb8` 的 `0.1.0` 源码，需要单独构建旧应用或由维护者提供有来源的隔离副本。现有测试套件生成的 fixture 可用于自动化证据，实际覆盖升级要保留旧安装和新安装的执行记录。
