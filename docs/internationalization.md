# Internationalization

Kairos supports **English (United States)** and **简体中文**. In **Settings → Language**, choose System Default, 简体中文, or English. The change takes effect in the current window and applies to new desktop notifications. System Default uses the primary operating-system UI language. Chinese language tags resolve to Simplified Chinese, and unsupported languages fall back to English. Kairos checks the system language again when the window regains focus.

The desktop saves the choice in `language.json` under the Tauri application configuration directory. The browser preview uses local storage on its own origin. Tasks, categories, notes, custom greetings, and release notes are displayed as supplied. Picker controls supplied by the operating system or WebView may display in the system language. The Windows installer offers English and Simplified Chinese and follows the installer language, including during an update.

## Preview

These screenshots show the production frontend with synthetic tasks and a simulated desktop connection.

| View | English | 简体中文 |
| --- | --- | --- |
| Task board | [English](screenshots/i18n/en-US-tasks.png) | [简体中文](screenshots/i18n/zh-CN-tasks.png) |
| Language Settings | [English](screenshots/i18n/en-US-settings.png) | [简体中文](screenshots/i18n/zh-CN-settings.png) |
| Task Details | [English](screenshots/i18n/en-US-task-detail.png) | [简体中文](screenshots/i18n/zh-CN-task-detail.png) |

## Maintaining translations

- Add interface messages to [en-US.ts](../src/i18n/en-US.ts) and [zh-CN.ts](../src/i18n/zh-CN.ts). The English catalog defines the allowed keys. Use `useI18n().t(key, values)` for text and accessible labels. Variables use `{name}`, and count messages carry CLDR plural forms with a required `other` form.
- Use the date, time, weekday, and number helpers from `useI18n()`. Calendar dates are formatted as local dates. Keep canonical task dates, action IDs, and user-entered content in their original representation.
- Use translated feedback keys for recoverable errors. The IPC adapter retains actionable backup and validation messages and sends technical details to the developer console.
- Update both native catalogs under [`src-tauri/locales`](../src-tauri/locales) for tray menus, Apple menus, notifications, and backup picker titles. Windows looks up labels per notification. macOS registers locale-specific notification categories with the same action IDs.
- For a new locale, add both catalogs, register the locale and native language choice, and add its endonym to Language Settings. Refine language-tag matching when two supported variants share a primary tag. Keep English as the fallback.
- Run `npm test` for key and placeholder parity, locale fallback, formatting, and rendered settings and task content. Run `cargo test --manifest-path src-tauri/Cargo.toml --locked` for the desktop preference and notification checks. Verify menu labels and notification actions on both desktop platforms before release.
