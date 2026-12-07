#!/usr/bin/env bash
set -euo pipefail

[[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted && $(uname -m) == arm64 ]]

app=src-tauri/target/aarch64-apple-darwin/release/bundle/macos/Kairos.app
binary=$(plutil -extract CFBundleExecutable raw -o - "$app/Contents/Info.plist")
database="$HOME/Library/Application Support/app.kairos.desktop/kairos.sqlite3"
test ! -e "$database"
"$app/Contents/MacOS/$binary" > "$RUNNER_TEMP/kairos-startup.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; cat "$RUNNER_TEMP/kairos-startup.log"' EXIT
for attempt in {1..15}; do
  sleep 1
  kill -0 "$pid"
  if test -f "$database"; then
    sleep 2
    kill -0 "$pid"
    exit 0
  fi
done
echo "Kairos did not initialize its database."
exit 1
