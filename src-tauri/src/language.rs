use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
};
use tauri::{AppHandle, Manager};

#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
pub(crate) enum Preference {
    #[default]
    #[serde(rename = "system")]
    System,
    #[serde(rename = "en-US")]
    English,
    #[serde(rename = "zh-CN")]
    Chinese,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub(crate) enum Locale {
    #[serde(rename = "en-US")]
    English,
    #[serde(rename = "zh-CN")]
    Chinese,
}

impl Preference {
    fn resolve(self, system: Option<&str>) -> Locale {
        match self {
            Self::English => Locale::English,
            Self::Chinese => Locale::Chinese,
            Self::System => match system.and_then(|tag| tag.trim().split(['-', '_']).next()) {
                Some(language) if language.eq_ignore_ascii_case("zh") => Locale::Chinese,
                _ => Locale::English,
            },
        }
    }

    fn effective(self) -> Locale {
        let system = (self == Self::System)
            .then(sys_locale::get_locale)
            .flatten();
        self.resolve(system.as_deref())
    }
}

#[derive(Deserialize)]
pub(crate) struct Strings {
    pub show_window: String,
    pub settings: String,
    pub restore_mouse: String,
    pub exit: String,
    pub open_task: String,
    pub complete: String,
    pub snooze: String,
    task_reminder: String,
    reminders_due: String,
    #[cfg(windows)]
    deadline: String,
    #[cfg(windows)]
    deadline_format: String,
    #[cfg(any(windows, target_os = "macos"))]
    pub backup_folder: String,
    #[cfg(any(windows, target_os = "macos"))]
    pub backup_open: String,
    #[cfg(any(windows, target_os = "macos"))]
    pub backup_file: String,
    #[cfg(target_os = "macos")]
    #[serde(flatten)]
    pub mac: mac::MenuStrings,
}

impl Strings {
    pub fn reminder_body(&self, count: u32) -> String {
        if count > 1 {
            self.reminders_due.replace("{count}", &count.to_string())
        } else {
            self.task_reminder.clone()
        }
    }

    #[cfg(windows)]
    pub fn reminder_deadline(&self, value: &str) -> String {
        let date = chrono::NaiveDateTime::parse_from_str(value, "%Y-%m-%d %H:%M")
            .map(|date| date.format(&self.deadline_format).to_string())
            .unwrap_or_else(|_| value.to_owned());
        self.deadline.replace("{date}", &date)
    }
}

impl Locale {
    pub fn strings(self) -> &'static Strings {
        static ENGLISH: OnceLock<Strings> = OnceLock::new();
        static CHINESE: OnceLock<Strings> = OnceLock::new();
        let (cache, input) = match self {
            Self::English => (&ENGLISH, include_str!("../locales/en-US.json")),
            Self::Chinese => (&CHINESE, include_str!("../locales/zh-CN.json")),
        };
        cache.get_or_init(|| serde_json::from_str(input).expect("bundled native locale catalog"))
    }
}

#[derive(Clone, Copy, Serialize)]
pub(crate) struct Snapshot {
    preference: Preference,
    locale: Locale,
}

pub(crate) struct Language {
    path: Option<PathBuf>,
    snapshot: Mutex<Snapshot>,
}

fn load(path: &Path) -> Preference {
    fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn save(path: &Path, preference: Preference) -> io::Result<()> {
    let parent = path
        .parent()
        .ok_or_else(|| io::Error::other("language path has no parent"))?;
    fs::create_dir_all(parent)?;
    let mut pending = tempfile::NamedTempFile::new_in(parent)?;
    serde_json::to_writer(pending.as_file_mut(), &preference)?;
    pending.as_file_mut().flush()?;
    pending.as_file().sync_all()?;
    pending.persist(path).map_err(|error| error.error)?;
    Ok(())
}

pub(crate) fn setup(app: &AppHandle) {
    let path = app
        .path()
        .app_config_dir()
        .ok()
        .map(|directory| directory.join("language.json"));
    let preference = path.as_deref().map(load).unwrap_or_default();
    app.manage(Language {
        path,
        snapshot: Mutex::new(Snapshot {
            preference,
            locale: preference.effective(),
        }),
    });
}

pub(crate) fn locale(app: &AppHandle) -> Locale {
    let state = app.state::<Language>();
    let snapshot = state
        .snapshot
        .lock()
        .unwrap_or_else(|error| error.into_inner());
    snapshot.preference.effective()
}

#[tauri::command]
pub(crate) fn language_settings(
    app: AppHandle,
    preference: Option<Preference>,
) -> Result<Snapshot, String> {
    let state = app.state::<Language>();
    let (previous, next) = {
        let mut snapshot = state.snapshot.lock().map_err(|error| error.to_string())?;
        let previous = *snapshot;
        if let Some(preference) = preference.filter(|value| *value != snapshot.preference) {
            let path = state
                .path
                .as_ref()
                .ok_or("App preferences directory is unavailable")?;
            save(path, preference).map_err(|error| error.to_string())?;
            snapshot.preference = preference;
        }
        snapshot.locale = snapshot.preference.effective();
        (previous, *snapshot)
    };
    if previous.locale != next.locale {
        if let Err(error) = crate::panel::update_tray_labels(&app, next.locale) {
            eprintln!("Kairos tray language: {error}");
        }
        #[cfg(target_os = "macos")]
        if let Err(error) = mac::set_app_menu(&app, next.locale) {
            eprintln!("Kairos menu language: {error}");
        }
    }
    Ok(next)
}

#[cfg(target_os = "macos")]
pub(crate) mod mac;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn system_resolution_and_manual_override() {
        assert_eq!(
            Preference::System.resolve(Some("zh_Hant-TW")),
            Locale::Chinese
        );
        assert_eq!(Preference::System.resolve(Some("en-GB")), Locale::English);
        assert_eq!(Preference::System.resolve(Some("ja-JP")), Locale::English);
        assert_eq!(Preference::System.resolve(None), Locale::English);
        assert_eq!(Preference::English.resolve(Some("zh-CN")), Locale::English);
        assert_eq!(Preference::Chinese.resolve(Some("en-US")), Locale::Chinese);
    }

    #[test]
    fn language_file_is_independent_and_survives_reloads() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config").join("language.json");
        assert_eq!(load(&path), Preference::System);
        save(&path, Preference::Chinese).unwrap();
        assert_eq!(load(&path), Preference::Chinese);
        save(&path, Preference::English).unwrap();
        assert_eq!(load(&path), Preference::English);
        save(&path, Preference::System).unwrap();
        assert_eq!(load(&path), Preference::System);
        fs::write(&path, b"\"invalid\"").unwrap();
        assert_eq!(load(&path), Preference::System);
    }

    #[test]
    fn resolving_a_saved_choice_selects_native_tray_labels() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("language.json");
        for (preference, expected) in [
            (
                Preference::Chinese,
                ["显示窗口", "设置", "恢复鼠标交互", "退出"],
            ),
            (
                Preference::English,
                [
                    "Show Window",
                    "Settings",
                    "Restore Mouse Interaction",
                    "Exit",
                ],
            ),
        ] {
            save(&path, preference).unwrap();
            let text = load(&path).resolve(Some("ja-JP")).strings();
            assert_eq!(
                [
                    text.show_window.as_str(),
                    text.settings.as_str(),
                    text.restore_mouse.as_str(),
                    text.exit.as_str(),
                ],
                expected
            );
        }
    }

    #[test]
    fn bundled_notice_strings_are_localized() {
        assert_eq!(Locale::English.strings().reminder_body(1), "Task reminder");
        assert_eq!(
            Locale::Chinese.strings().reminder_body(3),
            "有 3 项提醒到期"
        );
    }
}
