# Kairos for Apple Silicon

Kairos targets Apple Silicon Macs running macOS 12 or newer. The [published preview](https://github.com/YidanPan/Kairos/releases/tag/v1.0.0-macos-preview.1) uses an ad hoc signature and has yet to be notarized. Use Developer ID signing and Apple notarization for a release intended to open under the standard macOS Gatekeeper settings.

The Mac panel offers Smart, Normal, and Always on Top under **Settings → Behavior → Window mode**. Normal is the initial setting. Smart keeps Kairos above approved foreground apps and lowers it when macOS reports fullscreen. Enter one app name or bundle ID per line, such as `Safari` or `com.apple.TextEdit`. Leave the list empty to allow all apps.

Choose Solid, Light, Medium, or Transparent under **Settings → Appearance → Transparency**. The translucent presets use the macOS window backdrop and the selected theme's tint. Quick Add, Search, and Settings use Command in place of Control. Global shortcuts use Command+Option+Shift with the keys listed in **Settings → Behavior**.

## Desktop acceptance

- Drag Kairos into Applications and open it. Check that a second launch or clicking the Dock icon reopens the existing panel.
- Add and confirm a task, close the panel, and reopen the app. Verify the task and window settings persist.
- Check panel position, resizing, Normal and Always on Top, and restoring mouse interaction from the menu bar.
- Select Smart and set a whitelist. Switch between an allowed app and an unlisted app. Enter and exit macOS fullscreen in the allowed app, then relaunch Kairos and verify the mode and whitelist persisted.
- Place the panel over a patterned background. Switch between the four transparency presets in both themes and verify the chosen setting survives relaunch.
- Open a task with an unset deadline, then choose a date and leave its time unset. Verify the form identifies both empty states, the native pickers are usable, and a reminder uses 23:59 when the deadline time is unset.
- Try global shortcuts from another app and check that enabling and disabling Launch at login takes effect on the next login.
- Schedule a reminder. Check the sound, the notification buttons, and delivery after sleep and wake. Leave Kairos running in the menu bar for these checks.
- Choose a backup folder, export a standalone snapshot, and verify Merge and Replace in a disposable profile using sample data.
- If a second display is available, move the panel to it and check its position after disconnecting and reconnecting the display.

## Local build on a Mac

```sh
npm ci
npm run tauri build -- --ci --no-sign --target aarch64-apple-darwin -- --locked
```
