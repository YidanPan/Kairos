<p align="center">
  <img src="src-tauri/icons/icon.png" width="88" height="88" alt="Kairos">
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

<p align="center"><sub>Windows 桌面端，使用示例任务。</sub></p>

<p align="center">
  <a href="docs/screenshots/task-details.png"><img src="docs/screenshots/task-details.png" width="250" alt="Kairos 任务详情，显示优先级、分类、计划日期和截止日期"></a>
  <a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="250" alt="Kairos 设置页，显示外观、每日问候语和启动行为"></a>
</p>

<p align="center"><sub>同一次桌面构建中的任务详情与设置页。</sub></p>

## 功能

### 共用功能

| 功能 | 可以做什么 |
| --- | --- |
| **任务管理** | 添加任务和子任务，按分类与优先级整理，并查看已完成或移入回收站的任务。 |
| **日程安排** | 分别设置计划日期和截止时间，或让任务按天、周、月重复。 |
| **提醒与通知** | 设置任务提醒，在提醒列表中查看通知，或选择稍后提醒。 |
| **搜索与统计** | 按标题或备注查找任务，用筛选条件缩小范围，并回顾完成情况。 |
| **备份与恢复** | 导出本地快照，通过合并或替换恢复数据。 |

### 桌面集成

无边框面板支持主题、透明度、全局快捷键和登录时启动。Windows 提供系统托盘、原生提醒，以及桌面、智能和始终置顶模式。Apple Silicon Mac 提供菜单栏控制、原生提醒、四档透明度，以及普通、智能和始终置顶模式。

## 下载

两个桌面平台共用这套源码。稳定版发布后可从 GitHub Releases 下载。以下链接保留了历史预览版。[GitHub Releases](https://github.com/YidanPan/Kairos/releases)

**Windows 11 x64。** 下载并运行 `Kairos_1.0.0_x64-setup.exe`，安装后从开始菜单打开 Kairos。NSIS 安装包没有 Authenticode 发布者签名，可能触发 SmartScreen 提示。缺少 WebView2 时安装程序会联网下载。Windows ARM64 仍待验证。[Windows 预览版发布页](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-preview.1)

**Apple Silicon · macOS 12 或更新版本。** 下载并打开 `Kairos_1.0.0_aarch64.dmg`，将 Kairos 拖入「应用程序」。App 使用 Ad-hoc 签名，没有 Developer ID 签名，也未经 Apple 公证。首次打开时可能出现 Gatekeeper 提示。[macOS 预览版发布页](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-macos-preview.1) · [macOS 预览使用指南](https://github.com/YidanPan/Kairos/blob/v1.0.0-macos-preview.1/docs/macos-preview.md)

打开安装包前请核对校验和。从 1.0.0 预览版升级时，需要手动安装一次首个支持应用内更新的稳定版。[安装校验与安全提示](docs/auto-updater/INSTALLATION.md)

## 快速上手

1. 点击 **+** 添加任务，新任务会放在 **Today（今天）**。打开任务编辑详情，点击 **Confirm（确认）** 一并保存。点击 **Cancel（取消）**、按 Esc 或关闭弹窗会放弃草稿。
2. 通过 **More → Categories** 管理分类，通过 **More → Statistics** 查看完成情况，或在 **Reminders** 中查看提醒、选择稍后提醒。可在 **Settings → Appearance** 设置问候语，问候语在本地时间午夜恢复默认。
3. 在 **Settings → Data and backups** 导出或恢复快照。**Merge（合并）** 保留本机修改，并补回缺少的任务。**Replace（替换）** 会先备份当前数据，再恢复所选快照。Kairos 保留最多 30 份每日自动备份。导入时请选择 Kairos 导出的独立 SQLite 备份，带 WAL、SHM 或回滚日志的数据库需要先导出为独立备份。

在 Windows 上，如果安装器无法写入设定的备份目录，会尝试在当前用户的持久目录保存已校验的升级快照。按安装器或日志中显示的路径找到 `Kairos-*.sqlite3`，即可在 **设置 → 数据与备份 → 恢复** 中选用。临时安装日志和数据库快照是两个独立的文件。 [Windows 升级备份位置](docs/auto-updater/RELEASE_GUIDE.md#windows-upgrade-backups)

<details>
<summary>桌面操作与快捷键</summary>

关闭面板后，Kairos 会隐藏到 Windows 托盘或 macOS 菜单栏并继续发送提醒。通过相应菜单可重新打开面板、恢复鼠标操作或退出。在 **Settings → Behavior** 中可设置登录时启动、启动页面和窗口模式。

| Windows | macOS | 功能 |
| --- | --- | --- |
| Ctrl+Alt+Shift+T | Command+Option+Shift+T | 显示或隐藏 Kairos |
| Ctrl+Alt+Shift+N | Command+Option+Shift+N | 快速添加任务 |
| Ctrl+Alt+Shift+F | Command+Option+Shift+F | 搜索 |
| Ctrl+Alt+Shift+S | Command+Option+Shift+S | 打开设置 |
| Ctrl+Alt+Shift+R | Command+Option+Shift+R | 恢复鼠标操作 |

</details>

## 架构

| 层级 | 职责 |
| --- | --- |
| **前端** | React 和 TypeScript 渲染桌面面板与任务视图，Vite 负责开发与构建。 |
| **后端** | Rust 实现 Tauri 命令、任务操作和数据库迁移。 |
| **本地数据库** | SQLite 在设备上保存任务、日程历史和偏好设置。 |
| **桌面运行时** | Tauri 2 连接 WebView、原生窗口、Windows 托盘、macOS 菜单栏和 Rust 后端。 |

[架构与本地数据](docs/architecture.md)

Kairos 采用零成本分发。Windows NSIS 安装包没有 Authenticode 签名，可能触发 SmartScreen 提示。Apple Silicon App 使用 Ad-hoc 签名，无 Developer ID 签名和 Apple 公证，可能触发 Gatekeeper 提示。请先校验安装包，再决定是否仅对 Kairos 授权。[安装校验与安全提示](docs/auto-updater/INSTALLATION.md)

## 应用更新

使用 1.0.0 预览版的用户需要手动安装首个带应用内更新功能的稳定版。此后可在 **设置 → 应用更新 → 检查更新** 检查更新。Kairos 会显示更新说明，并在确认后才开始下载。更新沿用原有应用标识符和本地数据目录。[更新指南](docs/auto-updater/README.md)

## 界面语言

在**设置 → 语言**中选择**跟随系统**、**简体中文**或 **English**。切换即时生效，应用会记住你的选择。系统语言暂无对应翻译时，使用英文界面。[国际化开发指南](docs/internationalization.md)

## 开发

请安装 Git、Node.js（`^20.19.0 || ^22.13.0 || >=24`）以及带 `rustfmt` 的 Rust 工具链。CI 使用 Node.js 24.15.0 和 Rust 1.100.0。

- **Windows 11 x64** 使用 Rust MSVC 工具链、Microsoft C++ Build Tools（含 **使用 C++ 的桌面开发** 工作负载和 Windows SDK）以及 Microsoft Edge WebView2。打包前请安装 [NSIS 插件构建所需的固定版本工具](src-tauri/windows/nsis-plugin/README.md)。
- **Apple Silicon macOS** 使用 arm64 Rust 工具链和 Xcode 命令行工具。参见 [macOS 构建与桌面验收清单](docs/macos-preview.md)。
- 平台配置细节见 [Tauri 前置依赖](https://v2.tauri.app/start/prerequisites/)。

在仓库根目录运行。

~~~sh
npm ci
npm run tauri dev
npm run lint
npm test
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo test --manifest-path src-tauri/Cargo.toml --locked
~~~

在目标平台运行对应命令构建安装包。

~~~powershell
npm run tauri build -- --ci --no-sign --target x86_64-pc-windows-msvc -- --locked
~~~

~~~sh
npm run tauri build -- --ci --no-sign --target aarch64-apple-darwin -- --locked
~~~

Windows 安装包位于 `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/`。macOS 应用及磁盘映像位于 `src-tauri/target/aarch64-apple-darwin/release/bundle/`。CI 在 Ubuntu 上检查前端，在两个原生平台上运行测试和构建。顶部徽章跟踪此前的预览版构建工作流。

## 项目资料

- [贡献指南](CONTRIBUTING.md) · [安全政策](SECURITY.md)
- [产品需求](PRD.md) · [开发流程](DEVELOPMENT_RULES.md) · [开发和验收进度](docs/progress.md)
- [变更日志](CHANGELOG.md) · [发布记录](https://github.com/YidanPan/Kairos/releases) · [问题反馈](https://github.com/YidanPan/Kairos/issues)

## 开源许可证

Kairos 采用 [MIT 许可证](LICENSE)。依赖项及其条款见[第三方许可声明](THIRD_PARTY_NOTICES.md)。
