# Apple Silicon macOS 人工验收

## 最终实机验收记录

维护者确认 macOS Apple Silicon（arm64）实机验收整体通过（PASS）。本轮复核了已有记录。

| 证据 | 记录 |
| --- | --- |
| 系统及环境 | Apple Silicon（arm64）。本次实测 macOS 版本、build、芯片型号及隔离方式待补充。 |
| 实测 DMG | 版本、文件名、SHA-256 及来源待补充。基线 CI 构建并验证了 arm64 App 和 DMG，日志未提供实机文件的对应哈希。 |
| 日期与证据位置 | 待补充实际验收日期和已有日志、截图或记录链接。 |
| 逐项结果 | 安装到 Applications、覆盖升级、持久化、移除 App 后保留数据及菜单栏、通知、快捷键、窗口和睡眠唤醒的本次逐项记录待补充。 |
| 可复用历史证据 | 旧预览曾在 Apple M4、macOS 15.6 实测，从挂载的 DMG 启动，确认创建任务、编辑及重新启动后的持久化、菜单栏唤回、窗口调整及系统通知送达。历史记录未覆盖部分原生功能及安装生命周期。 [历史实机记录](../progress.md#macos-preview-verification) |

## 隔离测试环境

需要 Apple Silicon Mac、测试专用本地标准账户 `kairosqa`，以及可用于构建的 Git、Node.js 24.15.0、Rustup 和 Xcode 命令行工具。若使用不同的测试账户名，先调整命令中的检查值。测试应用只安装到该账户的 `~/Applications`。测试数据只保存在该账户的 `~/Library/Application Support/app.kairos.desktop`。 [Tauri 开发前置条件](https://v2.tauri.app/start/prerequisites/)

本次 PR 的 [Apple Silicon CI](https://github.com/YidanPan/Kairos/actions/runs/47287986229/job/144889216252) 已通过，但没有可下载的 PR 构建产物。下面从固定提交生成正确的 DMG。历史发布页面中的同名 DMG 用于旧版覆盖升级。

## 获取候选并验证 DMG

在测试账户的终端中执行。此块在新目录克隆代码，并核对 PR ref 的 SHA。PR 前移时记录 BLOCKED，改用维护者批准的验收基线。

~~~sh
QA_ACCOUNT='kairosqa'
QA_HEAD='3c99433b08a46ff96bb30ce3034a3a82443754d6'
if [ "$(id -un)" = "$QA_ACCOUNT" ] && [ "$(uname -m)" = arm64 ]; then
  QA_ROOT="$(mktemp -d "$HOME/kairos-pr7.XXXXXX")"
else
  printf '%s\n' 'Use the isolated Apple Silicon test account.'
  unset QA_ROOT
fi

(
  set -eu
  test "$(id -un)" = "$QA_ACCOUNT"
  test "$(uname -m)" = arm64
  : "${QA_ROOT:?Set up the isolated test account first}"
  git clone --no-checkout https://github.com/YidanPan/Kairos.git "$QA_ROOT/source"
  git -C "$QA_ROOT/source" fetch origin refs/pull/7/head
  test "$(git -C "$QA_ROOT/source" rev-parse FETCH_HEAD)" = "$QA_HEAD"
  git -C "$QA_ROOT/source" switch --detach "$QA_HEAD"
  cd "$QA_ROOT/source"
  xcode-select -p
  node --version
  rustup toolchain install 1.100.0 --profile minimal --target aarch64-apple-darwin
  npm ci
  RUSTUP_TOOLCHAIN=1.100.0 npm run tauri build -- --ci --no-sign --target aarch64-apple-darwin -- --locked
)
~~~

在同一个终端挂载以只读模式检查实际 DMG。保存候选 SHA-256 和下面命令的输出。若由另一位维护者转交了同一提交生成的包，设置 `QA_DMG` 为收到的文件，并另外与交付者的 SHA-256 比较。

~~~sh
QA_DMG="${QA_ROOT:?}/source/src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/Kairos_1.0.0_aarch64.dmg"
(
  set -eu
  test "$(id -un)" = "$QA_ACCOUNT"
  shasum -a 256 "$QA_DMG"
  hdiutil verify "$QA_DMG"
  mounted="$QA_ROOT/verify-mount"
  mkdir "$mounted"
  hdiutil attach -readonly -nobrowse -mountpoint "$mounted" "$QA_DMG"
  trap 'hdiutil detach "$mounted"' EXIT
  plist="$mounted/Kairos.app/Contents/Info.plist"
  plutil -lint "$plist"
  identifier="$(plutil -extract CFBundleIdentifier raw -o - "$plist")"
  printf 'CFBundleIdentifier %s\n' "$identifier"
  test "$identifier" = app.kairos.desktop
  binary="$(plutil -extract CFBundleExecutable raw -o - "$plist")"
  lipo -verify_arch arm64 "$mounted/Kairos.app/Contents/MacOS/$binary"
  sqlite="$("$mounted/Kairos.app/Contents/MacOS/$binary" --sqlite-version)"
  printf 'SQLite %s\n' "$sqlite"
  test "$sqlite" = 3.54.1
)
~~~

## 安装、持久化和桌面交互

在空白测试账户安装。本地候选使用未签名的打包命令，若 Gatekeeper 或组织策略拦截，记录阻断和提示文字，保持系统安全设置。

~~~sh
(
  set -eu
  test "$(id -un)" = "$QA_ACCOUNT"
  : "${QA_ROOT:?Set up the isolated test account first}"
  app="$HOME/Applications/Kairos.app"
  data="$HOME/Library/Application Support/app.kairos.desktop"
  test ! -e "$app"
  test ! -e "$data"
  mkdir -p "$HOME/Applications"
  mounted="$QA_ROOT/install-mount"
  mkdir "$mounted"
  hdiutil attach -readonly -nobrowse -mountpoint "$mounted" "$QA_DMG"
  trap 'hdiutil detach "$mounted"' EXIT
  ditto "$mounted/Kairos.app" "$app"
  open "$app"
)
~~~

1. 允许测试账户的本地通知，首次启动后确认出现 `kairos.sqlite3`。添加、编辑并确认一个合成任务，完成并移入回收站或恢复另一个。退出后重开，确认任务和偏好保留。
2. 关闭面板，通过菜单栏恢复。用另一个前台应用检查全局快捷键，安排本地通知并尝试操作按钮及声音。
3. 检查 Normal、Smart 和 Always on Top，切换全屏与允许列表，验证透明预设和恢复鼠标交互。让机器睡眠并唤醒后检查任务和到期提醒；有第二屏时检查重连后的面板位置。

## 覆盖升级及卸载

在另一份干净测试账户或 VM 快照中先运行旧预览。为该独立会话保留当前候选和对应 SHA-256，再下载旧 DMG。 [旧 macOS 预览发布页](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-macos-preview.1)

~~~sh
(
  set -eu
  test "$(id -un)" = "$QA_ACCOUNT"
  old="${QA_ROOT:?}/Kairos-macos-old-preview.dmg"
  test ! -e "$old"
  old_url='https://github.com/YidanPan/Kairos/releases/download/v1.0.0-macos-preview.1/Kairos_1.0.0_aarch64.dmg'
  curl --fail --show-error --location --output "$old" "$old_url"
  printf '%s  %s\n' 'ad72f9d85bc92cc6119ebe688df1ee2a7b7814e9c255916a97cae46573e1644a' "$old" | shasum -a 256 -c -
  hdiutil verify "$old"
)
~~~

1. 将旧 App 放入测试用户的 `~/Applications`。创建合成任务及偏好，从旧版导出独立快照并保留哈希。退出旧版，复制测试数据作为升级前基线。现有历史包支持 schema 8，仓库未提供一份已准备好的历史测试库。
2. 在 Finder 打开候选 DMG，只替换测试用户的 `~/Applications/Kairos.app`。打开新版，确认相同用户数据路径、任务与偏好。重启一次，再用独立副本验证 Merge 和 Replace。在机上测试升级时保留旧版本和测试数据基线以便恢复。
3. 退出新版，在 Finder 将测试账户的 `Kairos.app` 移入废纸篓。确认 `~/Library/Application Support/app.kairos.desktop` 中的测试数据仍在，比较卸载前后的文件哈希。再安装同一候选，确认能读取保留的任务。把结果填在 [CHECKLIST.md](CHECKLIST.md#macos-桌面逐项证据待补充)。

旧版完全退出后，可以用下方命令复制测试账户的单文件数据库并记录哈希。在上面第 1 步使用此命令。存在 WAL、SHM 或回滚日志时保留这些文件，改用旧版的独立导出快照作基线。

~~~sh
(
  set -eu
  test "$(id -un)" = "$QA_ACCOUNT"
  db="$HOME/Library/Application Support/app.kairos.desktop/kairos.sqlite3"
  test -f "$db"
  for suffix in -wal -shm -journal; do
    test ! -e "$db$suffix"
  done
  fixture="${QA_ROOT:?}/schema8-before-upgrade.sqlite3"
  test ! -e "$fixture"
  cp -p "$db" "$fixture"
  cmp "$db" "$fixture"
  shasum -a 256 "$fixture"
)
~~~
