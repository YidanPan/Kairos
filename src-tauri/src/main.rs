#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

mod backup;
#[cfg(any(windows, target_os = "macos"))]
mod exchange;
mod integration;
mod language;
mod panel;
mod reminders;
mod storage;
mod tasks;
#[cfg(any(windows, target_os = "macos"))]
mod updates;
#[cfg(windows)]
mod windows_upgrade;

use serde::Serialize;
use tauri::Manager;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageInfo {
    schema_version: u32,
    daily_greeting: Option<panel::DailyGreeting>,
}

#[tauri::command]
async fn storage_info(app: tauri::AppHandle) -> Result<StorageInfo, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;

    tauri::async_runtime::spawn_blocking(move || {
        let connection = storage::open(&data_dir).map_err(|error| error.to_string())?;
        let schema_version = storage::version(&connection).map_err(|error| error.to_string())?;
        let daily_greeting = panel::daily_greeting(&connection, chrono::Local::now().date_naive())
            .map_err(|error| error.to_string())?;
        Ok(StorageInfo {
            schema_version,
            daily_greeting,
        })
    })
    .await
    .map_err(|error| error.to_string())?
}

fn main() {
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--sqlite-version")) {
        println!("{}", rusqlite::version());
        return;
    }
    #[cfg(windows)]
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--backup-before-update"))
    {
        std::process::exit(windows_upgrade::run(std::env::args_os().skip(2)));
    }
    #[cfg(windows)]
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--install-files")) {
        std::process::exit(windows_upgrade::install::run(std::env::args_os().skip(2)));
    }
    let context = tauri::generate_context!();
    let builder = tauri::Builder::default();
    #[cfg(any(windows, target_os = "macos"))]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _| {
            #[cfg(windows)]
            if reminders::activation::handle_launch(app, &_args) {
                return;
            }
            if let Err(error) = integration::show(app, None) {
                eprintln!("Could not restore Kairos: {error}");
            }
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(
            tauri_plugin_updater::Builder::new()
                .default_version_comparator(updates::newer_stable_release)
                .build(),
        );
    #[cfg(target_os = "macos")]
    let builder = builder.plugin(tauri_plugin_notification::init());
    builder
        .setup(|app| {
            reminders::identify(app.handle());
            language::setup(app.handle());
            #[cfg(target_os = "macos")]
            language::mac::set_app_menu(app.handle(), language::locale(app.handle()))?;
            panel::setup(app)?;
            integration::setup(app.handle())?;
            app.manage(tasks::undo::Slot::default());
            app.manage(backup::BackupState::default());
            #[cfg(any(windows, target_os = "macos"))]
            app.manage(updates::Session::default());
            app.manage(reminders::activation::UiQueue::default());
            #[cfg(target_os = "macos")]
            reminders::macos::setup(app.handle())?;
            #[cfg(windows)]
            reminders::activation::handle_launch(
                app.handle(),
                &std::env::args().collect::<Vec<_>>(),
            );
            backup::start(app.handle());
            reminders::start(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                if let Err(error) = window.hide() {
                    eprintln!("Could not hide Kairos: {error}");
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            storage_info,
            language::language_settings,
            #[cfg(any(windows, target_os = "macos"))]
            updates::check_for_update,
            #[cfg(any(windows, target_os = "macos"))]
            updates::discard_update,
            #[cfg(any(windows, target_os = "macos"))]
            updates::download_update,
            #[cfg(any(windows, target_os = "macos"))]
            updates::install_update,
            #[cfg(any(windows, target_os = "macos"))]
            exchange::save_text,
            backup::preview_sync,
            backup::backup_status,
            backup::create_backup,
            backup::set_backup_directory,
            backup::export_backup,
            backup::preview_restore,
            backup::restore_backup,
            backup::discard_restore,
            integration::integration_status,
            integration::save_behavior,
            integration::set_click_through,
            integration::set_launch_at_login,
            panel::load_panel_preferences,
            panel::save_panel_preferences,
            panel::save_daily_greeting,
            panel::set_panel_backdrop,
            tasks::task_board,
            reminders::reminder_state,
            reminders::activation::pending_notification_actions,
        ])
        .build(context)
        .expect("Kairos could not start")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen {
                has_visible_windows: false,
                ..
            } = _event
            {
                if let Err(error) = integration::show(_app, None) {
                    eprintln!("Could not reopen Kairos: {error}");
                }
            }
        });
}
