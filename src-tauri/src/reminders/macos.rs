use std::{io::Write, path::Path, process::Command};

use chrono::Local;
use rusqlite::Connection;
use tauri::AppHandle;
use tauri_plugin_notification::{Action, ActionType, NotificationExt};

use super::{activation, Notice, Result};
use crate::language::{self, Locale};

fn actions_id(locale: Locale) -> &'static str {
    match locale {
        Locale::English => "kairos-reminder",
        Locale::Chinese => "kairos-reminder-zh-CN",
    }
}
const TOKEN: &str = "kairos-activation-token";

pub(crate) fn setup(app: &AppHandle) -> tauri_plugin_notification::Result<()> {
    let categories = [Locale::English, Locale::Chinese].map(|locale| {
        let text = locale.strings();
        ActionType::builder(actions_id(locale))
            .actions(vec![
                Action::builder("open", &text.open_task).build(),
                Action::builder("snooze", &text.snooze).build(),
                Action::builder("complete", &text.complete).build(),
            ])
            .build()
    });
    app.notification()
        .register_action_types(categories.to_vec())?;

    let handle = app.clone();
    app.notification().on_action(move |event| {
        let action = if event.action_id() == "tap" {
            Some(activation::Action::Open)
        } else {
            activation::Action::parse(event.action_id())
        };
        if let (Some(action), Some(token)) = (
            action,
            event
                .notification()
                .and_then(|item| item.extra().get(TOKEN))
                .and_then(|value| value.as_str()),
        ) {
            activation::dispatch(&handle, action, token);
        }
    })
}

pub(super) fn show(app: &AppHandle, db: &Connection, notice: Notice, custom: bool) -> Result<()> {
    let token = activation::issue(db, notice.id, Local::now().timestamp())?;
    let locale = language::locale(app);
    let body = locale.strings().reminder_body(notice.count);
    let mut builder = app
        .notification()
        .builder()
        .title(notice.title)
        .body(body)
        .action_type_id(actions_id(locale))
        .extra(TOKEN, token);
    if !notice.silent && !custom {
        builder = builder.sound("default");
    }
    builder.show().map_err(|error| error.to_string())
}

pub(super) fn play(directory: &Path, sound: &[u8]) -> Result<()> {
    let mut file = tempfile::Builder::new()
        .prefix("kairos-reminder-")
        .suffix(".wav")
        .tempfile_in(directory)
        .map_err(|error| error.to_string())?;
    file.write_all(sound).map_err(|error| error.to_string())?;
    let mut child = Command::new("/usr/bin/afplay")
        .arg(file.path())
        .spawn()
        .map_err(|error| error.to_string())?;
    std::thread::spawn(move || {
        let _file = file;
        let _ = child.wait();
    });
    Ok(())
}
