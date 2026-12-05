# Windows 11 x64 人工验收

## 最终实机验收记录

**Windows 实机验收汇总：PASS。** `KairosQA` 的 13 条自动化 PASS 与维护者补充确认的 3 项人工 PASS，共有 16 条通过证据。自动化日志末尾的合并 BLOCKED 记录保留原样，所列三项已由独立人工证据补齐。

| 证据 | 记录 |
| --- | --- |
| 自动化环境 | Windows 11 家庭中文版 26H2、Build `26300.9711`、x64、Intel Core Ultra 9 275HX，独立本地账户 `KairosQA`。 |
| 自动化实测安装包 | `Kairos_1.0.0_x64-setup.exe`，SHA-256 `BA8AD6AE5B4F47786C73981739EC05C2ADD74D5BACF7B428DF925821C7F4DDB0`，对应 PR HEAD `3c99433b08a46ff96bb30ce3034a3a82443754d6`。 |
| 自动化时间与证据 | 2026-12-04 22:27–22:28（UTC+08）。原始日志与截图位于 `results-20261204-222757-206-resume`。 |
| 补充人工证据 | Maintainer-confirmed manual verification。维护者确认 Explorer 系统托盘菜单、Windows 原生通知及系统睡眠与唤醒均正常。人工执行时间、设备和安装包哈希未单独提供。 |
| 可复用历史证据 | 历史隔离安装记录覆盖托盘、快捷键、登录启动、任务持久化、覆盖安装前快照及卸载后库字节一致。历史 Windows 睡眠唤醒及多屏记录仍有缺项。详见[历史验收记录](../progress.md#phase-7-verification)和[备份与安装记录](../progress.md#phase-8-verification)。 |

## 本轮 Windows 自动验收

本轮核对的 PR HEAD 为 `3c99433b08a46ff96bb30ce3034a3a82443754d6`。本机环境为 Windows 11 家庭中文版 26H2（build `26300.9711`，x64），CPU 为 Intel Core Ultra 9 275HX。Codex 当前会话未提升权限。当前账户已有 Kairos 1.0.0，安装于 `%LOCALAPPDATA%\Kairos`，`%APPDATA%\app.kairos.desktop` 目录存在，检查未打开其中的数据库。Windows 家庭版没有 Windows Sandbox，未发现已准备好的测试虚拟机。维护者已批准通过独立的本地标准账户 `KairosQA` 测试。

| 检查 | 状态 | 操作或结果 |
| --- | --- | --- |
| 固定 PR 源码重新打包 | PASS | 使用 `git archive` 导出上述提交，执行 `npm ci --no-audit --no-fund` 和 `npm run tauri build -- --ci --no-sign --target x86_64-pc-windows-msvc -- --locked`。 |
| 当前候选版本、哈希和签名 | PASS | `Kairos_1.0.0_x64-setup.exe`，文件及产品版本均为 `1.0.0`，3,348,220 字节。`Get-FileHash` 返回 `BA8AD6AE5B4F47786C73981739EC05C2ADD74D5BACF7B428DF925821C7F4DDB0`。`Get-AuthenticodeSignature` 返回 `NotSigned`，与构建参数一致。 |
| 当前候选解包和 SQLite | PASS | 2026-12-04 21:45（UTC+08），`7zz l -slt`、`7zz x`、PE 头及解出的 `kairos.exe --sqlite-version` 核实 x64、SQLite `3.54.1`。归档列出 `kairos.exe`、`uninstall.exe` 和 `$PLUGINSDIR` 下的备份程序、插件与向导图。该远端 HEAD 的包还未包含本地待审的许可资源。 |
| 旧 Windows 预览包 | PASS | 已下载同名 `1.0.0` 安装包，哈希 `82A8B3B0BF2170A61F1C66DE9C6C5FDE079F354BA71475EF60F8FB84B8232AD2` 与历史发布记录一致。 |
| 安装及卸载配置 | PASS | `currentUser` 安装。NSIS 安装前如发现同标识符数据库，会尝试生成快照，失败即停止。卸载仅在选择删除应用数据且处于非更新模式时删除相应路径。这里核对的是安装器配置。 |
| 隔离桌面与安装生命周期 | PASS | 2026-12-04 22:27–22:28（UTC+08），`KairosQA` 复验通过任务操作、持久化、窗口切换、全局快捷键、历史预览覆盖升级及卸载重装。 |

本机工作区的构建、包内容和程序版本日志均保存在被 Git 忽略的 `src-tauri/target/kairos-windows-acceptance-3c99433/`。桌面验收会在测试账户下使用合成任务，记录管道为 `C:\Users\Public\Documents\KairosQA-PR7-3c99433\results-*`。这些文件只供本地复核。

| 实机验收项 | 状态 | 证据 |
| --- | --- | --- |
| 全新安装 | PASS | 2026-12-04 22:10（UTC+08），隔离账户实际执行 NSIS /S 安装，日志记录安装成功及应用路径。 |
| 首次启动 | PASS | 维护者在 `KairosQA` 确认应用启动，脚本日志记录启动后建库。首轮截图仅有 22 × 22 像素，无法证明主面板呈现。 |
| 数据库初始化 | PASS | 首轮确认生成 `kairos.sqlite3`。续测以只读方式核对 schema 8、`quick_check` 和外键。 |
| 创建任务 | PASS | Quick Add 成功提交含空格的合成任务标题，经 SQLite 只读核实。 |
| 编辑任务 | PASS | 通过任务详情修改标题并保存，经 SQLite 只读核实。 |
| 完成任务 | PASS | 通过 UI 勾选完成，数据库记录完成时间。 |
| 删除任务 | PASS | 通过 UI 将任务移入回收站，数据库记录删除时间。 |
| 重启应用 | PASS | 重启 `KairosQA` 进程后主窗口恢复。 |
| 持久化 | PASS | 重启后仍显示合成任务，证据为 `persisted.png`。 |
| Explorer 系统托盘菜单 | PASS | Maintainer-confirmed manual verification。 |
| Windows 原生通知 | PASS | Maintainer-confirmed manual verification。 |
| 全局快捷键 | PASS | Close to tray 隐藏窗口，`Ctrl+Alt+Shift+T` 恢复同一个窗口。 |
| 窗口管理 | PASS | 扩展与恢复前后用 `GetWindowRect` 核对窗口尺寸。 |
| 系统睡眠与唤醒 | PASS | Maintainer-confirmed manual verification。 |
| 旧预览覆盖升级 | PASS | 旧预览生成隔离库，用副本执行 NSIS `/UPDATE`，升级后程序哈希与候选匹配。 |
| 升级前快照 | PASS | 验证 `Kairos-20261204T142813.129878100Z.sqlite3` 包含升级前的合成任务并通过完整性检查。 |
| 升级后完整性 | PASS | 升级后的任务 ID、标题、备注与优先级匹配，SQLite 检查通过，界面仍显示任务。证据为 `upgraded.png`。 |
| 卸载保留数据 | PASS | 静默卸载移除程序，数据库 SHA-256 保持 `86534FC5BE8F2A477AAA7C3F41377EFEFB59D2DAE82935C66C42630AB2FB9C01`。 |
| 重新安装读取数据 | PASS | 重装后 UI 仍显示原合成任务。证据为 `reinstalled.png`。 |

首轮的结果保存在 `results-20261204-220957`。原脚本通过进程的 `MainWindowHandle` 选择 UI Automation 根节点，证据表明捕获区域只是辅窗大小。续测脚本枚举同一测试会话内属于候选进程的窗口，校验标题和尺寸，检查 WebView2 无障碍树并支持 Ctrl+N。续测使用独立结果目录，原日志与截图仍保留。卸载前复制并验证了 QA 数据。升级使用历史预览生成的隔离副本。

第二轮 `results-20261204-222444-843-resume` 识别了主面板与 `New task`，输入缺少空格，提交受阻。第三轮 `results-20261204-222757-206-resume` 确认 Quick Add 提交及后续窗口和安装生命周期通过。该轮原始统计为 13 条 PASS、1 条合并的 BLOCKED 记录。维护者后来人工补验了该合并记录中的三项，结果见上表。回收站恢复、旧源码 schema 4 的真实安装升级、Merge／Replace 与不可信备份的实机 UI 验收为清单中的独立证据项。

## 选择隔离环境

优先使用可回滚快照的 Windows 11 x64 虚拟机。关闭宿主机磁盘、真实用户目录和云盘共享，只转入测试安装包与测试数据。需要验证物理睡眠、唤醒或多屏时，使用独立 Windows 11 测试机。

同一台电脑也可以由维护者在 **设置 → 账户 → 其他用户** 创建单独的本地标准账户 `KairosQA`，登录到完整的桌面会话后测试。只用该账户的个人目录与当前用户安装范围。测试时从该账户自己的托盘退出 Kairos，避免按进程名结束其他账户的应用。虚拟机睡眠只代表来宾系统，物理睡眠和显示器热插拔需要单独的硬件证据。

以下 PowerShell 命令由测试人员在隔离桌面运行。若使用其他专用账户名，先更改 `$qaAccount`。

## 准备安装包

以下示例哈希只适用于已核实的基线候选。重建后使用对应构建独立提供的哈希。将待测安装包拷贝到隔离账户的 `$env:USERPROFILE\KairosAcceptance\pr7`，将历史包放在 `old-preview`，避免两个同名的 `1.0.0` 安装包混用。

~~~powershell
$ErrorActionPreference = 'Stop'
$qaAccount = 'KairosQA'
if ($env:USERNAME -ine $qaAccount) { throw 'Sign in to the isolated test account first.' }
$qa = Join-Path $env:USERPROFILE 'KairosAcceptance'
$current = Join-Path $qa 'pr7\Kairos_1.0.0_x64-setup.exe'
$old = Join-Path $qa 'old-preview\Kairos_1.0.0_x64-setup.exe'
$currentHash = '0232086A65866FB68DD02E3F834228B7D07C116458137AB0AD430C9B4048D313'
$oldHash = '82A8B3B0BF2170A61F1C66DE9C6C5FDE079F354BA71475EF60F8FB84B8232AD2'
function Assert-KairosHash($file, $expected) {
    $actual = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
    if ($actual -ne $expected) { throw "Unexpected SHA-256 for $file" }
    [pscustomobject]@{ File = $file; SHA256 = $actual }
}
Assert-KairosHash $current $currentHash
~~~

当前样本为未签名 NSIS 安装包。若维护者提供另一份从相同提交重构建的样本，先核对构建记录并使用交付者独立提供的哈希。哈希用于识别这份文件，签名状态需单独记录。

需要运行旧预览时，在同一个隔离终端下载并校验。 [Windows 预览发布页](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-preview.1)

~~~powershell
if ($env:USERNAME -ine $qaAccount) { throw 'Use the isolated test account.' }
$oldDirectory = Split-Path -Parent $old
New-Item -ItemType Directory -Path $oldDirectory -Force | Out-Null
if (-not (Test-Path -LiteralPath $old)) {
    Invoke-WebRequest -Uri 'https://github.com/YidanPan/Kairos/releases/download/v1.0.0-preview.1/Kairos_1.0.0_x64-setup.exe' -OutFile $old
}
Assert-KairosHash $old $oldHash
~~~

## 全新安装

在干净快照或新测试账户中确认以下路径不存在。路径已有内容时，换一个干净的测试环境。

~~~powershell
if ($env:USERNAME -ine $qaAccount) { throw 'Use the isolated test account.' }
$testData = Join-Path $env:APPDATA 'app.kairos.desktop'
$testDb = Join-Path $testData 'kairos.sqlite3'
if (Test-Path -LiteralPath $testData) { throw 'Use a fresh test profile.' }
Assert-KairosHash $current $currentHash
Start-Process -FilePath $current -Wait
~~~

1. 以当前用户安装，从开始菜单启动，确认界面正常且创建了 `$testDb`。手动记录操作系统、包哈希和首次启动结果。
2. 创建合成任务，分别编辑并确认、完成、移入回收站和恢复。退出应用后重新打开，确认至少一个保留任务及其编辑结果仍在。
3. 关闭面板，通过托盘重新打开。测试原生通知及已有通知按钮，以及全局快捷键。切换窗口模式，验证前后台切换和恢复鼠标交互。
4. 在隔离环境测试通知到期后的睡眠唤醒和状态恢复。若只能测试虚拟机暂停恢复，记录来宾环境及未覆盖的物理睡眠行为。测试后从托盘退出该账户的应用。

## 覆盖升级

选择另一套干净的测试快照或账户。此测试先安装已校验的旧预览，保留旧版安装位置。两个包的界面版本都是 `1.0.0`，新旧身份以 SHA-256 和来源为准。

1. 安装旧 Windows 预览。在其界面创建合成分类、任务、子任务、重复规则、提醒和音效偏好。退出旧应用，从旧版的测试库生成一个独立导出文件，再复制该文件作预升级基线。若还需要精确保留原始库文件，确保写入进程已退出且没有待 checkpoint 的 WAL，再从测试账户的数据目录制作副本。保留基线的 SHA-256 和样本记录。
2. 确认旧安装仍在且旧应用已退出，运行当前安装包并选保留数据的覆盖、更新或重装路径。安装器若只提供移除旧安装的路径，记录并停止这条覆盖升级测试。
3. 确认安装前的安全快照已在选定测试备份目录生成，记录路径和哈希。在新版打开合成数据，对比任务和偏好，重启一次。分别在新的测试副本上通过 **Settings → Data and backups** 验证 Merge 和 Replace。
4. 旧 schema 4 Windows 源码可固定到 `b469cb827afb1373db464a63d90477c2c1f05ea4`。该版本是 `0.1.0`，没有已发布的 NSIS 安装包。请在另一个干净 VM 或账户中由旧源码构建并生成合成库，或使用维护者提供的已注明来源和 schema 的副本。把此路径登记为旧源码数据升级。缺少样本时标记 BLOCKED。 [旧 Windows 源码](https://github.com/YidanPan/Kairos/tree/b469cb827afb1373db464a63d90477c2c1f05ea4)


如需生成 schema 4 测试库，可在专用 Windows 测试环境执行以下构建命令。运行生成的旧程序并录入合成任务，退出程序后再制作两个测试副本。一个留作基线，另一个用于升级。

~~~powershell
if ($env:USERNAME -ine $qaAccount) { throw 'Use the isolated test account.' }
$historicSource = Join-Path $qa 'schema4-source'
if (Test-Path -LiteralPath $historicSource) { throw 'Choose a new folder for the historic source.' }
git clone --no-checkout https://github.com/YidanPan/Kairos.git $historicSource
if ($LASTEXITCODE -ne 0) { throw 'Unable to clone historic source.' }
git -C $historicSource switch --detach b469cb827afb1373db464a63d90477c2c1f05ea4
if ($LASTEXITCODE -ne 0) { throw 'Unable to select the verified schema 4 source.' }
Push-Location -LiteralPath $historicSource
try {
    npm ci
    if ($LASTEXITCODE -ne 0) { throw 'Historical npm install failed.' }
    npm run tauri build -- --ci --no-bundle --target x86_64-pc-windows-msvc -- --locked
    if ($LASTEXITCODE -ne 0) { throw 'Historical build failed.' }
    Get-Item -LiteralPath 'src-tauri/target/x86_64-pc-windows-msvc/release/kairos.exe'
} finally {
    Pop-Location
}
~~~

## 卸载及数据保留

退出测试实例，记录 `%APPDATA%\app.kairos.desktop\kairos.sqlite3` 及测试备份的路径和 SHA-256。从测试账户的已安装应用卸载 Kairos，保留 **Delete app data** 的未选中状态。确认程序已卸载、测试数据文件仍在，比较卸载前后的哈希。重新安装当前已校验的候选，确认能够重新打开保留的数据。原始测试数据库或需要继续保留的样本始终留在单独的副本目录。将结果记入 [CHECKLIST.md](CHECKLIST.md#windows-桌面逐项验收)。
