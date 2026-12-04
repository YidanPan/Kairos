<p align="center">
  <img src="https://raw.githubusercontent.com/YidanPan/Kairos/b5e7a24d96b9327a399bd26ed33f923d690cf97e/src-tauri/icons/icon.png" width="88" height="88" alt="Kairos">
</p>

<h1 align="center">Kairos</h1>

<p align="center"><strong>At your own pace.</strong> · 按自己的节奏。</p>

<p align="center">Kairos 是一个桌面任务助手，帮你安排待办、计划日程，把日常事务理清楚。任务数据保存在本机。</p>

<p align="center">
  <a href="https://github.com/YidanPan/Kairos"><img src="https://img.shields.io/github/stars/YidanPan/Kairos?style=flat&amp;label=Stars&amp;color=53606b" alt="GitHub Star 数"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/YidanPan/Kairos?style=flat&amp;label=License&amp;color=53606b" alt="MIT 许可证"></a>
  <a href="https://github.com/YidanPan/Kairos/actions/workflows/windows-build.yml?query=branch%3Acodex%2Fmacos-preview"><img src="https://img.shields.io/github/actions/workflow/status/YidanPan/Kairos/windows-build.yml?branch=codex%2Fmacos-preview&amp;event=push&amp;style=flat&amp;label=Windows%20preview%20build" alt="Windows 预览版构建状态"></a>
  <a href="https://github.com/YidanPan/Kairos/actions/workflows/macos-build.yml?query=branch%3Acodex%2Fmacos-preview"><img src="https://img.shields.io/github/actions/workflow/status/YidanPan/Kairos/macos-build.yml?branch=codex%2Fmacos-preview&amp;event=push&amp;style=flat&amp;label=macOS%20preview%20build" alt="macOS 预览版构建状态"></a>
</p>

<p align="center">
  <a href="#下载"><img src="https://img.shields.io/badge/Preview%20platforms-Windows%20x64%20%2F%20Apple%20Silicon-53606b?style=flat" alt="Windows x64 和 Apple Silicon 预览平台"></a>
  <a href="#架构"><img src="https://img.shields.io/badge/Tauri-2-53606b?style=flat" alt="Tauri 2"></a>
  <a href="#架构"><img src="https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript-53606b?style=flat" alt="React 与 TypeScript 前端"></a>
</p>

<p align="center">
  <a href="#产品预览">产品预览</a> ·
  <a href="#下载">下载</a> ·
  <a href="#开发">开发</a> ·
  <a href="README.md">English</a>
</p>

## 产品预览

<p align="center">
  <a href="docs/screenshots/today.png"><img src="docs/screenshots/today.png" width="500" alt="Kairos 浅色任务面板，显示问候语、每日进度和分为今天、即将到来、未安排日期的任务"></a>
</p>

<p align="center"><sub>Windows 预览版的 Today 面板，使用示例任务。</sub></p>

<p align="center">
  <a href="docs/screenshots/task-details.png"><img src="docs/screenshots/task-details.png" width="198" height="280" alt="任务详情，显示优先级、分类、日期、备注、子任务和确认按钮"></a>
  <a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="281" height="280" alt="深色设置页，显示外观、当天问候语和窗口行为"></a>
</p>

<p align="center"><sub>同一预览版的任务详情和深色设置页。</sub></p>

## 功能

### main 上的 Windows 源码

| 功能 | 可以做什么 |
| --- | --- |
| **任务管理** | 添加任务和子任务，按分类与优先级整理，并查看已完成或移入回收站的任务。 |
| **日程安排** | 分别设置计划日期和截止时间，或让任务按天、周、月重复。 |
| **桌面面板** | 拖动无边框面板、调整大小，选择主题和透明度。 |

### Windows 标签预览版新增

| 功能 | 可以做什么 |
| --- | --- |
| **提醒与通知** | 设置任务提醒，在提醒列表中查看通知，或选择稍后提醒。 |
| **搜索与统计** | 按标题或备注查找任务，用筛选条件缩小范围，并回顾完成情况。 |
| **桌面集成** | 通过系统托盘重新打开面板，使用全局快捷键，设置登录时启动。 |
| **备份与恢复** | 创建或导出本地快照，通过合并或替换恢复数据。 |

## 下载

两个下载都是预发布版本。Apple Silicon 桌面实现位于对应的发布标签，默认分支是上文介绍的 Windows 源码。

**Windows 11 x64。** 下载并运行 `Kairos_1.0.0_x64-setup.exe`，安装后从开始菜单打开 Kairos。安装包未签名，可能触发 SmartScreen 提示。缺少 WebView2 时安装程序会联网下载。Windows ARM64 仍待验证。[Windows 预览版发布页](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-preview.1)

**Apple Silicon · macOS 12 或更新版本。** 下载并打开 `Kairos_1.0.0_aarch64.dmg`，将 Kairos 拖入「应用程序」。预览包使用临时签名，尚未经过 Apple 公证。首次打开时 macOS 可能显示安全提示。[macOS 预览版发布页](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-macos-preview.1) · [macOS 预览使用指南](https://github.com/YidanPan/Kairos/blob/v1.0.0-macos-preview.1/docs/macos-preview.md)

## 快速上手

**main 源码。** 点击 **+** 或按 **Ctrl+N** 添加任务，新任务会放在 **No Date（未安排日期）**。打开任务可修改标题、日期、备注、分类或重复规则，编辑时会自动保存。通过工具栏的 **Categories（分类）** 管理分类。

**Windows 预览版。** 新任务会放在 **Today（今天）**。点击 **Confirm（确认）** 一并保存编辑。点击 **Cancel（取消）**、按 Esc 或关闭弹窗会放弃草稿。通过 **More → Categories** 管理分类，通过 **More → Statistics** 查看完成情况，或在 **Reminders** 中查看提醒、选择稍后提醒。在 **Settings → Appearance** 中可设置当天问候语，文案会在本地时间午夜恢复默认。在 **Settings → Data and backups** 导出或恢复快照。**Merge（合并）** 保留本机修改，并补回缺少的任务。**Replace（替换）** 会先备份当前数据，再恢复所选快照。Kairos 保留最多 30 份每日自动备份。

<details>
<summary>Windows 预览版窗口操作与快捷键</summary>

关闭面板后，Kairos 会隐藏到系统托盘并继续发送提醒。可通过托盘重新打开面板、恢复鼠标操作或退出。在 **Settings → Behavior** 中可设置登录时启动、启动页面和窗口模式。

| 快捷键 | 功能 |
| --- | --- |
| Ctrl+Alt+Shift+T | 显示或隐藏 Kairos |
| Ctrl+Alt+Shift+N | 快速添加任务 |
| Ctrl+Alt+Shift+F | 搜索 |
| Ctrl+Alt+Shift+S | 打开设置 |
| Ctrl+Alt+Shift+R | 恢复鼠标操作 |

</details>

## 架构

| 层级 | 职责 |
| --- | --- |
| **前端** | React 和 TypeScript 渲染桌面面板与任务视图，Vite 负责开发与构建。 |
| **后端** | Rust 实现 Tauri 命令、任务操作和数据库迁移。 |
| **本地数据库** | SQLite 在设备上保存任务、日程历史和偏好设置。 |
| **桌面运行时** | Tauri 2 连接 WebView、原生窗口、系统托盘和 Rust 后端。 |

[架构与本地数据](docs/architecture.md)

## 开发

默认分支面向 Windows 11 x64。请安装 Git、Node.js（`^20.19.0 || ^22.13.0 || >=24`）、带 `rustfmt` 的 Rust MSVC 工具链、Microsoft C++ Build Tools（含 **使用 C++ 的桌面开发** 工作负载和 Windows SDK），以及 Microsoft Edge WebView2。CI 配置使用 Node.js 24.15.0 和 Rust 1.100.0。[Tauri 前置依赖](https://v2.tauri.app/start/prerequisites/#windows)

在仓库根目录运行。

~~~powershell
npm ci
npm run tauri dev
~~~

运行检查并构建优化后的 Windows 可执行文件。

~~~powershell
npm run lint
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml --locked
npm run tauri build -- --no-bundle
~~~

在 `src-tauri/` 目录运行 `cargo fmt --all -- --check`。面向 `main` 的工作流配置在 Ubuntu 上检查前端，在 Windows x64 上检查 Rust。顶部的构建徽章跟踪 GitHub 上另行运行的预览版工作流。

## 项目资料

- [贡献指南](CONTRIBUTING.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全政策](SECURITY.md)
- [产品需求](PRD.md) · [开发流程](DEVELOPMENT_RULES.md) · [开发和验收进度](docs/progress.md)
- [变更日志](CHANGELOG.md) · [发布记录](https://github.com/YidanPan/Kairos/releases) · [问题反馈](https://github.com/YidanPan/Kairos/issues)

## 开源许可证

Kairos 采用 [MIT 许可证](LICENSE)。依赖项及其条款见[第三方许可声明](THIRD_PARTY_NOTICES.md)。
