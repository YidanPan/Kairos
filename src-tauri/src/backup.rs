use std::{
    fs, io,
    path::{Path, PathBuf},
    sync::Mutex,
    thread,
    time::{Duration, UNIX_EPOCH},
};

use chrono::{Local, Utc};
use rusqlite::{
    backup::{Backup, StepResult},
    params, Connection, OpenFlags, OptionalExtension, TransactionBehavior,
};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tempfile::{NamedTempFile, TempDir};

use crate::{integration, reminders, storage};

mod portable;
mod restore;
static AUTO_ERROR: Mutex<Option<String>> = Mutex::new(None);
#[cfg(test)]
mod tests;
#[cfg(windows)]
mod upgrade_destination;

type Result<T> = std::result::Result<T, String>;

const DIRECTORY_KEY: &str = "backup-directory";
const KEEP_BACKUPS: usize = 30;
static BACKUP_LOCK: Mutex<()> = Mutex::new(());

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupFile {
    name: String,
    size: u64,
    modified_at: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupStatus {
    database: PathBuf,
    directory: PathBuf,
    custom_directory: bool,
    backups: Vec<BackupFile>,
    auto_error: Option<String>,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RestoreMode {
    Replace,
    Merge,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestorePreview {
    id: String,
    name: String,
    backup_tasks: i64,
    current_tasks: i64,
    merge_additions: i64,
}

struct Prepared {
    id: String,
    staging: TempDir,
    sync: Option<(PathBuf, Option<Vec<u8>>)>,
}

#[derive(Default)]
pub struct BackupState(Mutex<Option<Prepared>>);

fn error(error: impl std::fmt::Display) -> String {
    error.to_string()
}

fn with_lock<T>(operation: impl FnOnce() -> Result<T>) -> Result<T> {
    let _lock = BACKUP_LOCK.lock().map_err(error)?;
    operation()
}

fn directory_setting(db: &Connection) -> Result<Option<String>> {
    if storage::version(db).map_err(error)? < 2 {
        return Ok(None);
    }
    db.query_row(
        "SELECT value FROM app_settings WHERE key=?1",
        [DIRECTORY_KEY],
        |row| row.get(0),
    )
    .optional()
    .map_err(error)
}

fn backup_folder(data: &Path, setting: Option<&str>) -> PathBuf {
    setting
        .map(PathBuf::from)
        .unwrap_or_else(|| data.join("backups"))
}

fn backup_name() -> String {
    format!("Kairos-{}.sqlite3", Utc::now().format("%Y%m%dT%H%M%S%.9fZ"))
}

fn managed_name(name: &str) -> bool {
    name.strip_prefix("Kairos-")
        .and_then(|name| name.strip_suffix(".sqlite3"))
        .is_some_and(|stamp| {
            chrono::NaiveDateTime::parse_from_str(stamp, "%Y%m%dT%H%M%S%.9fZ").is_ok()
        })
}

fn list_backups(folder: &Path) -> Result<Vec<BackupFile>> {
    let entries = match fs::read_dir(folder) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(reason) => return Err(error(reason)),
    };
    let mut files = Vec::new();
    for entry in entries {
        let entry = entry.map_err(error)?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if managed_name(&name) && entry.file_type().map_err(error)?.is_file() {
            let meta = entry.metadata().map_err(error)?;
            let modified_at = meta
                .modified()
                .map_err(error)?
                .duration_since(UNIX_EPOCH)
                .map_err(error)?
                .as_secs();
            files.push(BackupFile {
                name,
                size: meta.len(),
                modified_at,
            });
        }
    }
    files.sort_by(|left, right| right.name.cmp(&left.name));
    Ok(files)
}

fn read_only(path: &Path) -> Result<Connection> {
    let db = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(error)?;
    db.busy_timeout(Duration::from_secs(5)).map_err(error)?;
    db.pragma_update(None, "trusted_schema", false)
        .map_err(error)?;
    Ok(db)
}

fn copy_database(source: &Connection, target: &mut Connection) -> Result<()> {
    let backup = Backup::new(source, target).map_err(error)?;
    for _ in 0..30 {
        if matches!(backup.step(-1).map_err(error)?, StepResult::Done) {
            return Ok(());
        }
        thread::sleep(Duration::from_millis(100));
    }
    Err("Kairos could not copy the SQLite database while it was busy. Try again.".into())
}

fn check_integrity(db: &Connection) -> Result<()> {
    check_integrity_with(db, "PRAGMA quick_check")
}

fn check_integrity_with(db: &Connection, pragma: &str) -> Result<()> {
    let result: String = db.query_row(pragma, [], |row| row.get(0)).map_err(error)?;
    if result != "ok"
        || db
            .query_row("PRAGMA foreign_key_check", [], |_| Ok(()))
            .optional()
            .map_err(error)?
            .is_some()
    {
        return Err("This backup contains inconsistent or damaged data.".into());
    }
    Ok(())
}

fn snapshot(source: &Connection, dest: &Path, overwrite: bool) -> Result<()> {
    let parent = dest.parent().ok_or("Choose a backup file location.")?;
    fs::create_dir_all(parent).map_err(|reason| format!("Create backup directory: {reason}"))?;
    let pending = NamedTempFile::new_in(parent)
        .map_err(|reason| format!("Create temporary backup file: {reason}"))?;
    write_snapshot(source, pending, dest, overwrite, false).map_err(|failure| failure.to_string())
}

#[derive(Debug)]
pub(crate) enum BackupStage {
    #[cfg(windows)]
    DatabaseOpen,
    SqliteBackup,
    Integrity,
    Save,
}

#[derive(Debug)]
pub(crate) struct BackupFailure(pub(crate) BackupStage, pub(crate) String);

impl std::fmt::Display for BackupFailure {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let Self(stage, reason) = self;
        if f.alternate() {
            return write!(f, "{stage:?}: {reason}");
        }
        f.write_str(reason)
    }
}

fn write_snapshot(
    source: &Connection,
    pending: NamedTempFile,
    dest: &Path,
    overwrite: bool,
    full_check: bool,
) -> std::result::Result<(), BackupFailure> {
    use BackupStage::{Integrity, Save, SqliteBackup};

    {
        let mut copy = Connection::open(pending.path()).map_err(|reason| {
            BackupFailure(Save, format!("Open temporary backup database: {reason}"))
        })?;
        copy_database(source, &mut copy).map_err(|reason| {
            BackupFailure(SqliteBackup, format!("Copy SQLite database: {reason}"))
        })?;
        if storage::version(&copy)
            .map_err(|reason| BackupFailure(SqliteBackup, reason.to_string()))?
            >= 8
        {
            copy.execute("DELETE FROM reminder_activation_tokens", [])
                .map_err(|reason| {
                    BackupFailure(
                        SqliteBackup,
                        format!("Remove transient reminder tokens from backup: {reason}"),
                    )
                })?;
        }
        let mode: String = copy
            .query_row("PRAGMA journal_mode = DELETE", [], |row| row.get(0))
            .map_err(|reason| {
                BackupFailure(
                    SqliteBackup,
                    format!("Finalize standalone backup: {reason}"),
                )
            })?;
        if mode != "delete" {
            return Err(BackupFailure(
                SqliteBackup,
                "Kairos could not create a standalone backup.".into(),
            ));
        }
        let pragma = if full_check {
            "PRAGMA integrity_check"
        } else {
            "PRAGMA quick_check"
        };
        check_integrity_with(&copy, pragma).map_err(|reason| {
            BackupFailure(Integrity, format!("Validate temporary backup: {reason}"))
        })?;
    }
    pending
        .as_file()
        .sync_all()
        .map_err(|reason| save_error("Flush backup file", reason))?;
    if overwrite {
        pending.persist(dest)
    } else {
        pending.persist_noclobber(dest)
    }
    .map_err(|reason| save_error("Atomically publish verified backup", reason.error))?;
    Ok(())
}

fn save_error(stage: &str, reason: io::Error) -> BackupFailure {
    #[cfg(windows)]
    if let Some(code) = reason.raw_os_error() {
        return BackupFailure(
            BackupStage::Save,
            format!("{stage}: {reason} [Win32 {code}]"),
        );
    }
    BackupFailure(BackupStage::Save, format!("{stage}: {reason}"))
}

// Called by storage::open, which can itself be called while BACKUP_LOCK is held.
// Keep the rollback copy local, outside automatic backup rotation.
pub(crate) fn before_migration(source: &Connection, data: &Path) -> Result<()> {
    snapshot(source, &data.join("pre-upgrade").join(backup_name()), false)
}

fn create_in_folder(data: &Path, folder: &Path) -> Result<PathBuf> {
    let destination = folder.join(backup_name());
    snapshot(
        &read_only(&data.join(storage::FILE_NAME))?,
        &destination,
        false,
    )?;
    for old in list_backups(folder)?.into_iter().skip(KEEP_BACKUPS) {
        fs::remove_file(folder.join(old.name)).map_err(error)?;
    }
    Ok(destination)
}

pub fn before_change(data: &Path) -> Result<PathBuf> {
    with_lock(|| {
        let connection = read_only(&data.join(storage::FILE_NAME))?;
        let folder = backup_folder(data, directory_setting(&connection)?.as_deref());
        create_in_folder(data, &folder)
    })
    .map_err(|reason| format!("Could not back up Kairos before changing data. {reason}"))
}

fn status(data: &Path) -> Result<BackupStatus> {
    let db = storage::open(data).map_err(error)?;
    let setting = directory_setting(&db)?;
    let directory = backup_folder(data, setting.as_deref());
    Ok(BackupStatus {
        database: data.join(storage::FILE_NAME),
        backups: list_backups(&directory)?,
        auto_error: AUTO_ERROR.lock().map_err(error)?.clone(),
        directory,
        custom_directory: setting.is_some(),
    })
}

pub fn start(app: &AppHandle) {
    let Ok(data) = app.path().app_data_dir() else {
        return;
    };
    thread::spawn(move || loop {
        let attempt = with_lock(|| {
            let current = status(&data)?;
            let today = Local::now().date_naive();
            let today_backed_up = current
                .backups
                .first()
                .and_then(|entry| {
                    chrono::DateTime::from_timestamp(i64::try_from(entry.modified_at).ok()?, 0)
                })
                .is_some_and(|date| date.with_timezone(&Local).date_naive() == today);
            if !today_backed_up {
                create_in_folder(&data, &current.directory)?;
            }
            Ok(())
        });
        if let Ok(mut last) = AUTO_ERROR.lock() {
            *last = attempt.as_ref().err().cloned();
        }
        if let Err(reason) = attempt {
            eprintln!("Kairos automatic backup: {reason}");
        }
        thread::sleep(Duration::from_secs(1800));
    });
}

#[cfg(windows)]
pub(crate) struct UpgradeSnapshot {
    pub(crate) path: PathBuf,
    pub(crate) emergency: bool,
}

#[cfg(windows)]
pub fn before_update(
    data: &Path,
    installer_temp: &Path,
    mut log: impl FnMut(std::fmt::Arguments<'_>),
) -> std::result::Result<Option<UpgradeSnapshot>, BackupFailure> {
    use BackupStage::{DatabaseOpen, Integrity, Save};

    let _lock = BACKUP_LOCK
        .lock()
        .map_err(|reason| BackupFailure(Save, format!("Lock backup operation: {reason}")))?;
    (|| {
        let source = data.join(storage::FILE_NAME);
        log(format_args!("Inspecting source: {}", source.display()));
        match fs::symlink_metadata(&source) {
            Ok(_) => {}
            Err(reason) if reason.kind() == io::ErrorKind::NotFound => {
                let profile = data.parent().ok_or_else(|| {
                    BackupFailure(DatabaseOpen, "The roaming profile path is invalid.".into())
                })?;
                fs::metadata(profile).map_err(|reason| {
                    BackupFailure(DatabaseOpen, format!("Check roaming profile: {reason}"))
                })?;
                match fs::metadata(data) {
                    Ok(info) if info.is_dir() => {}
                    Ok(_) => {
                        return Err(BackupFailure(
                            DatabaseOpen,
                            "The Kairos data path is not a directory.".into(),
                        ))
                    }
                    Err(reason) if reason.kind() == io::ErrorKind::NotFound => {}
                    Err(reason) => {
                        return Err(BackupFailure(
                            DatabaseOpen,
                            format!("Check Kairos data directory: {reason}"),
                        ))
                    }
                }
                for suffix in ["-wal", "-shm", "-journal"] {
                    let sidecar = data.join(format!("{}{suffix}", storage::FILE_NAME));
                    match fs::symlink_metadata(sidecar) {
                        Ok(_) => {
                            return Err(BackupFailure(
                                DatabaseOpen,
                                "Database file is missing but SQLite side files remain.".into(),
                            ))
                        }
                        Err(reason) if reason.kind() == io::ErrorKind::NotFound => {}
                        Err(reason) => {
                            return Err(BackupFailure(
                                DatabaseOpen,
                                format!("Check SQLite side files: {reason}"),
                            ))
                        }
                    }
                }
                return Ok(None);
            }
            Err(reason) => {
                return Err(BackupFailure(
                    DatabaseOpen,
                    format!("Check existing database: {reason}"),
                ))
            }
        }
        let db = read_only(&source).map_err(|reason| {
            BackupFailure(
                DatabaseOpen,
                format!("Open existing database read-only: {reason}"),
            )
        })?;
        let directory = directory_setting(&db).map_err(|reason| {
            BackupFailure(
                DatabaseOpen,
                format!("Read backup folder preference: {reason}"),
            )
        })?;
        let primary = backup_folder(data, directory.as_deref());
        let selected = upgrade_destination::select(primary, installer_temp, &mut log)?;
        let destination = selected.folder.join(backup_name());
        log(format_args!(
            "Selected backup destination: {}",
            destination.display()
        ));
        write_snapshot(&db, selected.file, &destination, false, true)?;
        let reopened = read_only(&destination)
            .map_err(|reason| BackupFailure(Integrity, format!("Reopen saved backup: {reason}")))?;
        check_integrity_with(&reopened, "PRAGMA integrity_check")
            .map_err(|reason| BackupFailure(Integrity, format!("Verify saved backup: {reason}")))?;
        log(format_args!(
            "Final snapshot path: {}",
            destination.display()
        ));
        Ok(Some(UpgradeSnapshot {
            path: destination,
            emergency: selected.emergency,
        }))
    })()
}

fn reject_sidecars(path: &Path) -> Result<()> {
    for suffix in ["-wal", "-shm", "-journal"] {
        let mut sidecar = path.as_os_str().to_os_string();
        sidecar.push(suffix);
        match fs::symlink_metadata(sidecar) {
            Ok(_) => {
                return Err(
                    "Choose a standalone SQLite backup without WAL, SHM, or journal files.".into(),
                )
            }
            Err(err) if err.kind() == io::ErrorKind::NotFound => {}
            Err(err) => return Err(error(err)),
        }
    }
    Ok(())
}

fn stage_source(source: &Path, target: &Path) -> Result<()> {
    use io::Read;

    if !fs::symlink_metadata(source).map_err(error)?.is_file() {
        return Err("Choose a regular SQLite backup file.".into());
    }
    reject_sidecars(source)?;
    let mut input = fs::File::open(source).map_err(error)?;
    let before = input.metadata().map_err(error)?;
    if !before.is_file() {
        return Err("Choose a regular SQLite backup file.".into());
    }
    let mut copy = fs::File::create_new(target).map_err(error)?;
    let bytes = io::copy(&mut input, &mut copy).map_err(error)?;
    let after = input.metadata().map_err(error)?;
    reject_sidecars(source)?;
    if bytes != before.len()
        || after.len() != before.len()
        || after.modified().map_err(error)? != before.modified().map_err(error)?
    {
        return Err("The backup changed during import. Export a new copy and try again.".into());
    }
    drop(copy);

    let mut header = [0; 20];
    fs::File::open(target)
        .and_then(|mut staged| staged.read_exact(&mut header))
        .map_err(|_| "This backup does not contain a complete SQLite database.".to_owned())?;
    if &header[..16] != b"SQLite format 3\0" {
        return Err("This file is not a SQLite backup.".into());
    }
    // A WAL-mode database can lack its sidecars if it was copied incompletely.
    if header[18..20] != [1, 1] {
        return Err("Choose a standalone SQLite backup. Use Kairos to export a new copy.".into());
    }
    Ok(())
}

fn stage(data: &Path, source: &Path) -> Result<(Prepared, RestorePreview)> {
    let live = data.join(storage::FILE_NAME);
    if live
        .canonicalize()
        .is_ok_and(|live| source.canonicalize().is_ok_and(|source| source == live))
    {
        return Err("Choose a backup file outside the live Kairos database.".into());
    }
    let staging = tempfile::Builder::new()
        .prefix("kairos-restore-")
        .tempdir_in(data)
        .map_err(error)?;
    let path = staging.path().join(storage::FILE_NAME);
    stage_source(source, &path)?;
    let mut copy = Connection::open_with_flags(
        &path,
        OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(error)?;
    copy.pragma_update(None, "trusted_schema", false)
        .map_err(error)?;
    storage::validate_backup_schema(&copy)?;
    check_integrity(&copy)?;
    storage::migrate_backup(&mut copy).map_err(error)?;
    check_integrity(&copy)?;
    let backup_tasks = copy
        .query_row("SELECT count(*) FROM tasks", [], |row| row.get(0))
        .map_err(error)?;
    drop(copy);
    let current = read_only(&live)?;
    current
        .execute(
            "ATTACH DATABASE ?1 AS incoming",
            [path.to_string_lossy().as_ref()],
        )
        .map_err(error)?;
    let current_tasks = current
        .query_row("SELECT count(*) FROM tasks", [], |row| row.get(0))
        .map_err(error)?;
    let merge_additions = restore::count_new_tasks(&current)?;
    let id = staging
        .path()
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned();
    let name = source
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned();
    Ok((
        Prepared {
            id: id.clone(),
            staging,
            sync: None,
        },
        RestorePreview {
            id,
            name,
            backup_tasks,
            current_tasks,
            merge_additions,
        },
    ))
}

fn apply_restore(data: &Path, prepared: &Prepared, mode: RestoreMode) -> Result<BackupStatus> {
    with_lock(|| {
        let mut current = storage::open(data).map_err(error)?;
        let source = prepared.staging.path().join(storage::FILE_NAME);
        current
            .execute(
                "ATTACH DATABASE ?1 AS incoming",
                [source.to_string_lossy().as_ref()],
            )
            .map_err(error)?;
        let change = current
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(error)?;
        let setting = directory_setting(&change)?;
        let directory = backup_folder(data, setting.as_deref());
        create_in_folder(data, &directory)?;
        let result = BackupStatus {
            database: data.join(storage::FILE_NAME),
            backups: list_backups(&directory)?,
            auto_error: AUTO_ERROR.lock().map_err(error)?.clone(),
            directory,
            custom_directory: setting.is_some(),
        };
        match mode {
            RestoreMode::Replace => restore::replace(&change, setting.as_deref())?,
            RestoreMode::Merge => restore::merge(&change)?,
        }
        if change
            .query_row("PRAGMA main.foreign_key_check", [], |_| Ok(()))
            .optional()
            .map_err(error)?
            .is_some()
        {
            return Err("The restore would create inconsistent task relationships.".into());
        }
        change.commit().map_err(error)?;
        Ok(result)
    })
}

#[tauri::command]
pub async fn backup_status(app: AppHandle) -> Result<BackupStatus> {
    let data = app.path().app_data_dir().map_err(error)?;
    tauri::async_runtime::spawn_blocking(move || with_lock(|| status(&data)))
        .await
        .map_err(error)?
}

#[tauri::command]
pub async fn create_backup(app: AppHandle) -> Result<BackupStatus> {
    let data = app.path().app_data_dir().map_err(error)?;
    tauri::async_runtime::spawn_blocking(move || {
        before_change(&data)?;
        with_lock(|| status(&data))
    })
    .await
    .map_err(error)?
}

#[tauri::command]
pub async fn set_backup_directory(app: AppHandle, reset: bool) -> Result<BackupStatus> {
    let data = app.path().app_data_dir().map_err(error)?;
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(any(windows, target_os = "macos"))]
        use tauri_plugin_dialog::DialogExt;
        let folder = if reset { None } else {
            #[cfg(any(windows, target_os = "macos"))]
            {
                let text = crate::language::locale(&app).strings();
                let Some(folder) = app.dialog().file().set_title(&text.backup_folder).blocking_pick_folder() else {
                    return with_lock(|| status(&data));
                };
                Some(folder.into_path().map_err(error)?)
            }
            #[cfg(not(any(windows, target_os = "macos")))]
            return Err("The backup folder picker is unavailable on this platform.".into());
        };
        with_lock(|| {
            let db = storage::open(&data).map_err(error)?;
            if let Some(folder) = folder {
                let folder = folder.canonicalize().map_err(error)?;
                NamedTempFile::new_in(&folder).map_err(error)?;
                db.execute("INSERT INTO app_settings(key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value", params![DIRECTORY_KEY,folder.to_string_lossy()]).map_err(error)?;
            } else {
                db.execute("DELETE FROM app_settings WHERE key=?1", [DIRECTORY_KEY]).map_err(error)?;
            }
            status(&data)
        })
    }).await.map_err(error)?
}

#[tauri::command]
pub async fn export_backup(app: AppHandle, password: Option<String>) -> Result<bool> {
    #[cfg(any(windows, target_os = "macos"))]
    {
        use tauri_plugin_dialog::DialogExt;
        let data = app.path().app_data_dir().map_err(error)?;
        tauri::async_runtime::spawn_blocking(move || {
            let ext = if password.is_some() {
                "kairos"
            } else {
                "sqlite3"
            };
            let name = backup_name().replace("sqlite3", ext);
            let Some(dest) = app
                .dialog()
                .file()
                .set_file_name(&name)
                .add_filter(&crate::language::locale(&app).strings().backup_file, &[ext])
                .blocking_save_file()
            else {
                return Ok(false);
            };
            let dest = dest.into_path().map_err(error)?;
            let extension = dest
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or_default();
            if extension.eq_ignore_ascii_case("kairos") != password.is_some() {
                return Err(format!("Choose a .{ext} file."));
            }
            let live = data.join(storage::FILE_NAME);
            let is_storage_sidecar = dest.parent().and_then(|parent| parent.canonicalize().ok())
                == data.canonicalize().ok()
                && dest
                    .file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| {
                        let name = name.to_ascii_lowercase();
                        ["", "-wal", "-shm", "-journal"]
                            .into_iter()
                            .any(|suffix| name == format!("{}{suffix}", storage::FILE_NAME))
                    });
            if is_storage_sidecar
                || dest
                    .canonicalize()
                    .ok()
                    .is_some_and(|path| live.canonicalize().ok().as_ref() == Some(&path))
            {
                return Err("Choose an export file outside the live Kairos database.".into());
            }
            with_lock(|| {
                if let Some(password) = password {
                    let folder = tempfile::tempdir_in(&data).map_err(error)?;
                    let path = folder.path().join("export.sqlite3");
                    snapshot(&read_only(&live)?, &path, false)?;
                    portable::encrypt(&path, &dest, &password)
                } else {
                    snapshot(&read_only(&live)?, &dest, true)
                }
            })?;
            Ok(true)
        })
        .await
        .map_err(error)?
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = app;
        Err("The export dialog is unavailable on this platform.".into())
    }
}

#[tauri::command]
pub async fn preview_restore(
    app: AppHandle,
    name: Option<String>,
    password: Option<String>,
) -> Result<Option<RestorePreview>> {
    let data = app.path().app_data_dir().map_err(error)?;
    tauri::async_runtime::spawn_blocking(move || {
        let source = if let Some(name) = name {
            if !managed_name(&name) {
                return Err("Choose a backup from the list.".into());
            }
            with_lock(|| {
                let current = read_only(&data.join(storage::FILE_NAME))?;
                let directory = directory_setting(&current)?;
                Ok(backup_folder(&data, directory.as_deref()).join(name))
            })?
        } else {
            #[cfg(any(windows, target_os = "macos"))]
            {
                use tauri_plugin_dialog::DialogExt;
                let text = crate::language::locale(&app).strings();
                let Some(file) = app
                    .dialog()
                    .file()
                    .set_title(&text.backup_open)
                    .add_filter(
                        &text.backup_file,
                        if password.is_some() {
                            &["kairos"][..]
                        } else {
                            &["sqlite3", "db", "sqlite"][..]
                        },
                    )
                    .blocking_pick_file()
                else {
                    return Ok(None);
                };
                file.into_path().map_err(error)?
            }
            #[cfg(not(any(windows, target_os = "macos")))]
            return Err("The import dialog is unavailable on this platform.".into());
        };
        let (prepared, mut preview) = with_lock(|| {
            if let Some(password) = password {
                let temp = portable::decrypt(&source, &data, &password)?;
                stage(&data, temp.path())
            } else {
                stage(&data, &source)
            }
        })?;
        preview.name = source
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();
        *app.state::<BackupState>().0.lock().map_err(error)? = Some(prepared);
        Ok(Some(preview))
    })
    .await
    .map_err(error)?
}

#[tauri::command]
pub async fn restore_backup(
    app: AppHandle,
    id: String,
    mode: RestoreMode,
    password: Option<String>,
) -> Result<BackupStatus> {
    let data = app.path().app_data_dir().map_err(error)?;
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<BackupState>();
        let selected = state
            .0
            .lock()
            .map_err(error)?
            .take_if(|entry| entry.id == id)
            .ok_or("Preview this backup again before restoring it.")?;
        if let Some((path, expected)) = &selected.sync {
            if !matches!(mode, RestoreMode::Merge)
                || password.as_deref().is_none_or(|p| p.chars().count() < 10)
                || fingerprint(path)? != *expected
            {
                return Err("Shared file changed. Preview again.".into());
            }
            if expected.is_some() {
                portable::decrypt(path, &data, password.as_deref().unwrap())?;
            }
        }
        let undo = app.state::<crate::tasks::undo::Slot>();
        let mut last = undo.0.lock().map_err(error)?;
        let result = apply_restore(&data, &selected, mode)?;
        *last = None;
        drop(last);
        if let Some((path, expected)) = &selected.sync {
            with_lock(|| {
                let folder = tempfile::tempdir_in(&data).map_err(error)?;
                let temp = folder.path().join("sync.sqlite3");
                snapshot(&read_only(&data.join(storage::FILE_NAME))?, &temp, false)?;
                if fingerprint(path)? != *expected {
                    return Err("Shared file changed. Preview again.".into());
                }
                portable::encrypt(&temp, path, password.as_deref().unwrap())
            })
            .map_err(|e| format!("Local merge saved. Shared file not updated. {e}"))?;
        }
        if matches!(mode, RestoreMode::Replace) {
            reminders::invalidate_callbacks();
            integration::reload_preferences(&app);
        }
        Ok(result)
    })
    .await
    .map_err(error)?
}

#[tauri::command]
pub fn discard_restore(state: tauri::State<'_, BackupState>, id: String) -> Result<()> {
    let mut slot = state.0.lock().map_err(error)?;
    if slot.as_ref().is_some_and(|prepared| prepared.id == id) {
        *slot = None;
    }
    Ok(())
}

fn fingerprint(path: &Path) -> Result<Option<Vec<u8>>> {
    if !path.try_exists().map_err(error)? {
        return Ok(None);
    }
    if path.metadata().map_err(error)?.len() > 256 * 1024 * 1024 + 52 {
        return Err("Shared file is too large.".into());
    }
    Ok(Some(
        ring::digest::digest(&ring::digest::SHA256, &fs::read(path).map_err(error)?)
            .as_ref()
            .to_vec(),
    ))
}

fn prepare_sync(data: &Path, folder: &Path, password: &str) -> Result<(Prepared, RestorePreview)> {
    let path = folder.join("Kairos-Sync.kairos");
    let stamp = fingerprint(&path)?;
    let (mut prepared, mut preview) = if stamp.is_some() {
        let copy = portable::decrypt(&path, data, password)?;
        stage(data, copy.path())?
    } else {
        let blank = tempfile::tempdir_in(data).map_err(error)?;
        drop(storage::open(blank.path()).map_err(error)?);
        stage(data, &blank.path().join(storage::FILE_NAME))?
    };
    preview.name = path.display().to_string();
    prepared.sync = Some((path, stamp));
    Ok((prepared, preview))
}

#[cfg(not(any(windows, target_os = "macos")))]
#[tauri::command]
pub async fn preview_sync() -> Result<Option<RestorePreview>> {
    Err("The folder picker is unavailable on this platform.".into())
}

#[cfg(any(windows, target_os = "macos"))]
#[tauri::command]
pub async fn preview_sync(app: AppHandle, password: String) -> Result<Option<RestorePreview>> {
    use tauri_plugin_dialog::DialogExt;
    let data = app.path().app_data_dir().map_err(error)?;
    tauri::async_runtime::spawn_blocking(move || {
        let Some(folder) = app
            .dialog()
            .file()
            .set_title("Choose your shared Kairos folder")
            .blocking_pick_folder()
        else {
            return Ok(None);
        };
        let (prepared, preview) =
            with_lock(|| prepare_sync(&data, &folder.into_path().map_err(error)?, &password))?;
        *app.state::<BackupState>().0.lock().map_err(error)? = Some(prepared);
        Ok(Some(preview))
    })
    .await
    .map_err(error)?
}
