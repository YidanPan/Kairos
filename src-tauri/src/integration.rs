use std::sync::Mutex;

use rusqlite::OptionalExtension;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use crate::storage;

#[cfg(any(windows, target_os = "macos"))]
mod desktop;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(windows)]
mod windows;

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
enum WindowMode {
    #[cfg_attr(target_os = "macos", default)]
    Desktop,
    AlwaysOnTop,
    #[cfg_attr(not(target_os = "macos"), default)]
    Smart,
}

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
enum StartupPage {
    #[default]
    Tasks,
    Completed,
    Statistics,
}

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Behavior {
    window_mode: WindowMode,
    startup_page: StartupPage,
    whitelist: Vec<String>,
    shortcuts: Vec<String>,
}

#[derive(Default)]
pub struct IntegrationState {
    preferences: Mutex<Behavior>,
    click_through: Mutex<bool>,
    unavailable_shortcuts: Mutex<Vec<&'static str>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Integration {
    preferences: Behavior,
    click_through: bool,
    startup: Option<bool>,
    unavailable_shortcuts: Vec<&'static str>,
}

pub fn setup(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let preferences = load_preferences(app).unwrap_or_else(|error| {
        eprintln!("Could not load Kairos behavior: {error}");
        Behavior::default()
    });
    app.manage(IntegrationState {
        preferences: Mutex::new(preferences),
        ..IntegrationState::default()
    });
    #[cfg(any(windows, target_os = "macos"))]
    desktop::setup(app)?;
    #[cfg(windows)]
    windows::setup(app);
    #[cfg(target_os = "macos")]
    macos::setup(app);
    Ok(())
}

fn load_preferences(app: &AppHandle) -> Result<Behavior, Box<dyn std::error::Error>> {
    let connection = storage::open(&app.path().app_data_dir()?)?;
    let json: Option<String> = connection
        .query_row(
            "SELECT value FROM app_settings WHERE key = 'behavior'",
            [],
            |row| row.get(0),
        )
        .optional()?;
    Ok(json
        .as_deref()
        .map(serde_json::from_str::<Behavior>)
        .transpose()?
        .unwrap_or_default())
}

pub fn reload_preferences(app: &AppHandle) {
    if let Ok(preferences) = load_preferences(app) {
        *app.state::<IntegrationState>().preferences.lock().unwrap() = preferences;
    }
}

#[tauri::command]
pub fn integration_status(app: AppHandle) -> Integration {
    let state = app.state::<IntegrationState>();
    let preferences = state.preferences.lock().unwrap().clone();
    let click_through = *state.click_through.lock().unwrap();
    let unavailable_shortcuts = state.unavailable_shortcuts.lock().unwrap().clone();
    Integration {
        preferences,
        click_through,
        #[cfg(any(windows, target_os = "macos"))]
        startup: desktop::startup_enabled(&app).ok(),
        #[cfg(not(any(windows, target_os = "macos")))]
        startup: None,
        unavailable_shortcuts,
    }
}

#[tauri::command]
pub async fn save_behavior(app: AppHandle, mut preferences: Behavior) -> Result<Behavior, String> {
    if !valid_shortcuts(&preferences.shortcuts) {
        return Err("Use five different shortcut letters.".into());
    }
    preferences.whitelist = normalize_whitelist(preferences.whitelist)?;
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<IntegrationState>();
        let mut current = state
            .preferences
            .lock()
            .map_err(|error| error.to_string())?;
        let directory = app
            .path()
            .app_data_dir()
            .map_err(|error| error.to_string())?;
        let connection = storage::open(&directory).map_err(|error| error.to_string())?;
        let json = serde_json::to_string(&preferences).map_err(|error| error.to_string())?;
        connection
            .execute(
                "INSERT INTO app_settings(key,value) VALUES ('behavior',?1)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                [json],
            )
            .map_err(|error| error.to_string())?;
        *current = preferences.clone();
        Ok(preferences)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn valid_shortcuts(keys: &[String]) -> bool {
    keys.is_empty()
        || (keys.len() == 5
            && keys.iter().enumerate().all(|(i, k)| {
                k.len() == 1 && k.as_bytes()[0].is_ascii_uppercase() && !keys[..i].contains(k)
            }))
}

fn normalize_whitelist(entries: Vec<String>) -> Result<Vec<String>, String> {
    let mut list = Vec::new();
    for entry in entries {
        let entry = entry.trim().to_lowercase();
        if entry.is_empty() {
            continue;
        }
        let invalid = entry.contains(['\\', '/', ':', '*', '?', '"', '<', '>', '|'])
            || entry.chars().any(char::is_control);
        if cfg!(target_os = "macos") {
            if invalid {
                return Err("Enter macOS app names or bundle identifiers, one per line.".into());
            }
        } else if invalid || !entry.ends_with(".exe") || entry.len() <= 4 {
            return Err("Enter Windows executable filenames ending in .exe.".into());
        }
        if !list.contains(&entry) {
            list.push(entry);
        }
    }
    Ok(list)
}

#[tauri::command]
pub fn set_launch_at_login(app: AppHandle, enabled: bool) -> Result<bool, String> {
    #[cfg(any(windows, target_os = "macos"))]
    return desktop::set_launch_at_login(&app, enabled);
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = (app, enabled);
        Err("Launch at login is unavailable.".into())
    }
}

#[tauri::command]
pub fn set_click_through(app: AppHandle, enabled: bool) -> Result<bool, String> {
    if enabled && app.tray_by_id("kairos").is_none() {
        return Err("The system tray is needed to restore mouse interaction.".into());
    }
    let window = app
        .get_webview_window("main")
        .ok_or("Kairos window is unavailable.")?;
    let state = app.state::<IntegrationState>();
    let mut current = state
        .click_through
        .lock()
        .map_err(|error| error.to_string())?;
    if *current != enabled {
        window
            .set_ignore_cursor_events(enabled)
            .map_err(|error| error.to_string())?;
        *current = enabled;
        let _ = window.emit("kairos-click-through", enabled);
    }
    Ok(enabled)
}

pub fn show(app: &AppHandle, event: Option<&'static str>) -> Result<(), String> {
    if app.try_state::<IntegrationState>().is_none() {
        return Ok(());
    }
    set_click_through(app.clone(), false)?;
    if let Some(window) = app.get_webview_window("main") {
        window.show().map_err(|error| error.to_string())?;
        window.unminimize().map_err(|error| error.to_string())?;
        window.set_focus().map_err(|error| error.to_string())?;
        if let Some(event) = event {
            window.emit(event, ()).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    fn shortcuts_require_unique_letters_and_support_legacy_defaults() {
        let letters = |s: &str| s.chars().map(|c| c.to_string()).collect::<Vec<_>>();
        assert!(super::valid_shortcuts(&[]));
        assert!(super::valid_shortcuts(&letters("ABCDZ")));
        for s in ["AAAAA", "ABCD", "ABCDEZ", "ABCD8", "ABCDa"] {
            assert!(!super::valid_shortcuts(&letters(s)));
        }
    }
}
