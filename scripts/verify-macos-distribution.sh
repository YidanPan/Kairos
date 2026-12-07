#!/usr/bin/env bash
set -euo pipefail

bundle=${1:?bundle directory}
version=${2:?version}
app="$bundle/macos/Kairos.app"
archive="$bundle/macos/Kairos.app.tar.gz"
dmg="$bundle/dmg/Kairos_${version}_aarch64.dmg"
test -s "$archive"
test -s "$archive.sig"
test -s "$dmg"

scratch=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/kairos-macos-release.XXXXXX")
mounted=false
cleanup() {
  if "$mounted"; then hdiutil detach "$scratch/dmg" || return; fi
  rm -r -- "$scratch"
}
trap cleanup EXIT
mkdir "$scratch/archive" "$scratch/dmg"
tar -xzf "$archive" -C "$scratch/archive"
hdiutil verify "$dmg"
hdiutil attach -readonly -nobrowse -mountpoint "$scratch/dmg" "$dmg"
mounted=true
cmp src-tauri/icons/icon.icns "$scratch/dmg/.VolumeIcon.icns"

for copy in "$app" "$scratch/archive/Kairos.app" "$scratch/dmg/Kairos.app"; do
  plist="$copy/Contents/Info.plist"
  plutil -lint "$plist"
  test "$(plutil -extract CFBundleIdentifier raw -o - "$plist")" = app.kairos.desktop
  test "$(plutil -extract CFBundleShortVersionString raw -o - "$plist")" = "$version"
  test "$(plutil -extract CFBundleIconFile raw -o - "$plist")" = icon.icns
  cmp src-tauri/icons/icon.icns "$copy/Contents/Resources/icon.icns"
  executable=$(plutil -extract CFBundleExecutable raw -o - "$plist")
  lipo "$copy/Contents/MacOS/$executable" -verify_arch arm64
  codesign --verify --deep --strict "$copy"
  signature=$(codesign --display --verbose=4 "$copy" 2>&1)
  grep -Fx 'Signature=adhoc' <<< "$signature"
  for expected in LICENSE src-tauri/release-notices/*; do
    cmp "$expected" "$copy/Contents/Resources/licenses/$(basename "$expected")"
  done
done

diff -qr "$app" "$scratch/archive/Kairos.app"
diff -qr "$app" "$scratch/dmg/Kairos.app"
test "$("$app/Contents/MacOS/$executable" --sqlite-version)" = 3.54.1
printf '\n' >> "$scratch/archive/Kairos.app/Contents/Info.plist"
if codesign --verify --deep --strict "$scratch/archive/Kairos.app" >/dev/null 2>&1; then
  echo 'Tampered App copy unexpectedly passed code signature verification.' >&2
  exit 1
fi

echo 'Verified matching ad-hoc arm64 App, updater archive and DMG contents; tampered copy rejected.'
shasum -a 256 "$dmg" "$archive" "$archive.sig"
