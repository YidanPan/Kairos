use chrono::{Local, NaiveDate};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    App, AppHandle, Manager, WebviewWindow,
};

use crate::{integration, language, storage};

type SetupError = Box<dyn std::error::Error>;
const GREETING_KEY: &str = "daily-greeting";

#[derive(Debug, PartialEq, Eq, Deserialize, Serialize)]
pub struct DailyGreeting {
    date: String,
    text: String,
}

pub fn daily_greeting(
    connection: &Connection,
    today: NaiveDate,
) -> rusqlite::Result<Option<DailyGreeting>> {
    let json: Option<String> = connection
        .query_row(
            "SELECT value FROM app_settings WHERE key = ?1",
            [GREETING_KEY],
            |row| row.get(0),
        )
        .optional()?;
    let today = today.to_string();
    Ok(json
        .and_then(|json| serde_json::from_str::<DailyGreeting>(&json).ok())
        .filter(|greeting| greeting.date == today))
}

fn write_daily_greeting(
    connection: &Connection,
    today: NaiveDate,
    text: &str,
) -> Result<Option<DailyGreeting>, String> {
    let text = text.trim();
    if text.is_empty() {
        connection
            .execute("DELETE FROM app_settings WHERE key = ?1", [GREETING_KEY])
            .map_err(|error| error.to_string())?;
        return Ok(None);
    }
    let greeting = DailyGreeting {
        date: today.to_string(),
        text: text.to_owned(),
    };
    let value = serde_json::to_string(&greeting).map_err(|error| error.to_string())?;
    connection.execute("INSERT INTO app_settings(key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![GREETING_KEY, value]).map_err(|error| error.to_string())?;
    Ok(Some(greeting))
}

#[tauri::command]
pub async fn save_daily_greeting(
    app: AppHandle,
    text: String,
) -> Result<Option<DailyGreeting>, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let connection = storage::open(&data_dir).map_err(|error| error.to_string())?;
        write_daily_greeting(&connection, Local::now().date_naive(), &text)
    })
    .await
    .map_err(|error| error.to_string())?
}

struct TrayLabels {
    show: MenuItem<tauri::Wry>,
    settings: MenuItem<tauri::Wry>,
    restore: MenuItem<tauri::Wry>,
    exit: MenuItem<tauri::Wry>,
}

pub(crate) fn update_tray_labels(app: &AppHandle, locale: language::Locale) -> tauri::Result<()> {
    let labels = app.state::<TrayLabels>();
    let strings = locale.strings();
    labels.show.set_text(&strings.show_window)?;
    labels.settings.set_text(&strings.settings)?;
    labels.restore.set_text(&strings.restore_mouse)?;
    labels.exit.set_text(&strings.exit)
}

// Logical pixels, shared with the panel's CSS border radius.
#[cfg(any(windows, target_os = "macos"))]
const PANEL_RADIUS: f64 = 26.0;

#[cfg(windows)]
mod backdrop;

#[cfg(windows)]
fn round_panel(window: WebviewWindow) {
    use windows::Win32::Graphics::Gdi::{CreateRoundRectRgn, DeleteObject, SetWindowRgn};

    if let Ok(hwnd) = window.hwnd() {
        if let Ok(effect) = backdrop::Backdrop::new(hwnd) {
            window.manage(effect);
        }
    }
    // Keep shadow disabled on Windows. A frameless window with a system
    // shadow has a non-client frame outside this WebView and its CSS clip.
    let last = std::sync::Mutex::new(None);
    let panel = window.clone();
    let apply = move || {
        let (Ok(hwnd), Ok(size), Ok(scale)) =
            (panel.hwnd(), panel.inner_size(), panel.scale_factor())
        else {
            return;
        };
        let diameter = (2.0 * PANEL_RADIUS * scale).round() as i32;
        let bounds = (size.width as i32, size.height as i32, diameter);
        if bounds.0 <= 0 || bounds.1 <= 0 {
            return;
        }
        // SetWindowRgn can itself send window-position notifications.
        if last.lock().unwrap().replace(bounds) == Some(bounds) {
            return;
        }
        if let Some(effect) = panel.try_state::<backdrop::Backdrop>() {
            let _ = effect.resize(size.width, size.height, (PANEL_RADIUS * scale) as f32);
        }
        // SAFETY: this is the live panel's HWND. Windows owns the region on
        // success. On failure we still own it and must release it.
        unsafe {
            let region = CreateRoundRectRgn(0, 0, bounds.0 + 1, bounds.1 + 1, diameter, diameter);
            if region.is_invalid() || SetWindowRgn(hwnd, Some(region), true) == 0 {
                if !region.is_invalid() {
                    let _ = DeleteObject(region.into());
                }
                *last.lock().unwrap() = None;
            }
        }
    };
    apply();
    window.on_window_event(move |event| {
        if matches!(
            event,
            tauri::WindowEvent::Resized(_) | tauri::WindowEvent::ScaleFactorChanged { .. }
        ) {
            apply();
        }
    });
}

pub fn setup(app: &mut App) -> Result<(), SetupError> {
    #[cfg(windows)]
    if let Some(window) = app.get_webview_window("main") {
        round_panel(window);
    }
    let strings = language::locale(app.handle()).strings();
    let show = MenuItem::with_id(app, "show", &strings.show_window, true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", &strings.settings, true, None::<&str>)?;
    let restore = MenuItem::with_id(
        app,
        "restore-interaction",
        &strings.restore_mouse,
        true,
        None::<&str>,
    )?;
    let exit = MenuItem::with_id(app, "exit", &strings.exit, true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &settings, &restore, &exit])?;
    let mut tray = TrayIconBuilder::with_id("kairos")
        .menu(&menu)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .tooltip("Kairos");
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.on_menu_event(|app, event| {
        let result = match event.id().as_ref() {
            "exit" => {
                app.exit(0);
                return;
            }
            "settings" => integration::show(app, Some("kairos-open-settings")),
            "show" | "restore-interaction" => integration::show(app, None),
            _ => return,
        };
        if let Err(error) = result {
            eprintln!("Could not show Kairos: {error}");
        }
    })
    .on_tray_icon_event(|tray, event| {
        if !cfg!(target_os = "macos")
            && matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            )
        {
            if let Err(error) = integration::show(tray.app_handle(), None) {
                eprintln!("Could not show Kairos: {error}");
            }
        }
    })
    .build(app)?;
    app.manage(TrayLabels {
        show,
        settings,
        restore,
        exit,
    });
    Ok(())
}

#[tauri::command]
pub async fn load_panel_preferences(app: AppHandle) -> Result<Option<Value>, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let connection = storage::open(&data_dir).map_err(|error| error.to_string())?;
        let value: Option<String> = connection
            .query_row(
                "SELECT value FROM app_settings WHERE key = 'panel'",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(|error| error.to_string())?;
        value
            .map(|json| serde_json::from_str(&json))
            .transpose()
            .map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn save_panel_preferences(app: AppHandle, preferences: Value) -> Result<(), String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let connection = storage::open(&data_dir).map_err(|error| error.to_string())?;
        connection.execute(
            "INSERT INTO app_settings(key, value) VALUES ('panel', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [preferences.to_string()],
        ).map_err(|error| error.to_string())?;
        Ok(())
    }).await.map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn set_panel_backdrop(window: WebviewWindow, enabled: bool) -> bool {
    #[cfg(windows)]
    {
        window
            .try_state::<backdrop::Backdrop>()
            .is_some_and(|effect| effect.show(enabled))
    }
    #[cfg(target_os = "macos")]
    {
        use tauri::window::{Effect, EffectState, EffectsBuilder};

        let effects = enabled.then(|| {
            EffectsBuilder::new()
                .effect(Effect::Sidebar)
                .state(EffectState::Active)
                .radius(PANEL_RADIUS)
                .build()
        });
        window.set_effects(effects).is_ok() && enabled
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = (window, enabled);
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn custom_greeting_persists_for_its_saved_day_and_can_be_cleared() {
        let directory = tempfile::tempdir().unwrap();
        let today = NaiveDate::from_ymd_opt(2026, 11, 22).unwrap();
        let next_day = today.succ_opt().unwrap();
        let connection = storage::open(directory.path()).unwrap();
        let saved = write_daily_greeting(&connection, today, "  给今天留一点空白。  ").unwrap();
        assert_eq!(saved.as_ref().unwrap().text, "给今天留一点空白。");
        drop(connection);

        let connection = storage::open(directory.path()).unwrap();
        assert_eq!(daily_greeting(&connection, today).unwrap(), saved);
        assert_eq!(daily_greeting(&connection, next_day).unwrap(), None);
        assert_eq!(
            write_daily_greeting(&connection, next_day, "  ").unwrap(),
            None
        );
        assert_eq!(daily_greeting(&connection, today).unwrap(), None);
    }
}
