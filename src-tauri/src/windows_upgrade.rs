use std::{
    ffi::OsString,
    fs::{self, File},
    io::{self, Write},
    os::windows::{ffi::OsStringExt, fs::MetadataExt},
    path::{Path, PathBuf},
};

use windows::Win32::UI::Shell::{SHGetFolderPathW, CSIDL_APPDATA, CSIDL_LOCAL_APPDATA};

use crate::backup::{self, BackupFailure, BackupStage};

const INVALID_ARGUMENTS: i32 = 12;
const LOG_WRITE_FAILED: i32 = 13;
const LOG_DIRECTORIES_FAILED: i32 = 14;
const RESULT_WRITE_FAILED: i32 = 15;
const PROFILE_MISMATCH: i32 = 16;
const BUNDLE_ID: &str = "app.kairos.desktop";
const REPARSE_POINT: u32 = 0x400;

fn known_folder(id: u32) -> windows::core::Result<PathBuf> {
    let mut path = [0u16; 260];
    // The null token resolves the shell folder for this process's current user.
    unsafe { SHGetFolderPathW(None, id as i32, None, 0, &mut path)? };
    let end = path.iter().position(|&ch| ch == 0).unwrap_or(path.len());
    Ok(OsString::from_wide(&path[..end]).into())
}

fn same_directory(left: &Path, right: &Path) -> bool {
    left == right
        || fs::canonicalize(left)
            .ok()
            .zip(fs::canonicalize(right).ok())
            .is_some_and(|(left, right)| left == right)
}

#[derive(Debug)]
struct LogFailure {
    operation: &'static str,
    reason: io::Error,
}

impl LogFailure {
    fn new(operation: &'static str, reason: io::Error) -> Self {
        Self { operation, reason }
    }
}

impl std::fmt::Display for LogFailure {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.operation, self.reason)?;
        if let Some(code) = self.reason.raw_os_error() {
            write!(f, " [Win32 {code}]")?;
        }
        Ok(())
    }
}

fn check_log_directory(path: &Path, operation: &'static str) -> Result<(), LogFailure> {
    let metadata =
        fs::symlink_metadata(path).map_err(|reason| LogFailure::new(operation, reason))?;
    if !metadata.is_dir() {
        return Err(LogFailure::new(
            operation,
            io::Error::from_raw_os_error(267),
        ));
    }
    if metadata.file_attributes() & REPARSE_POINT != 0 {
        return Err(LogFailure::new(
            operation,
            io::Error::other("Log directory redirects through a reparse point"),
        ));
    }
    Ok(())
}

fn create_log_file(directory: &Path, prefix: &str, extension: &str) -> io::Result<(File, PathBuf)> {
    let path = directory.join(format!("{prefix}{}{extension}", uuid::Uuid::new_v4()));
    // Keep the native CreateFile error for the installer response.
    let file = File::options().write(true).create_new(true).open(&path)?;
    Ok((file, path))
}

fn open_log(root: &Path, components: &[&str]) -> Result<(File, PathBuf), LogFailure> {
    if !root.is_absolute() {
        return Err(LogFailure::new(
            "Resolve log root",
            io::Error::from_raw_os_error(123),
        ));
    }
    // Create only the Kairos-owned portion of a known user folder.
    let mut directory = root.to_path_buf();
    for component in components {
        directory.push(component);
        match fs::create_dir(&directory) {
            Ok(()) => {}
            Err(reason) if reason.kind() == io::ErrorKind::AlreadyExists => {}
            Err(reason) => return Err(LogFailure::new("Create log directory", reason)),
        }
        check_log_directory(&directory, "Check log directory")?;
    }

    let (mut probe, probe_path) = create_log_file(&directory, "probe-", ".tmp")
        .map_err(|reason| LogFailure::new("Create log probe", reason))?;
    let written = probe
        .write_all(b"Kairos log write probe")
        .and_then(|()| probe.sync_all())
        .map_err(|reason| LogFailure::new("Write log probe", reason));
    drop(probe);
    let read = written.and_then(|()| {
        fs::read(&probe_path).map_err(|reason| LogFailure::new("Read log probe", reason))
    });
    let deleted =
        fs::remove_file(&probe_path).map_err(|reason| LogFailure::new("Delete log probe", reason));
    let data = read?;
    deleted?;
    if data != b"Kairos log write probe" {
        return Err(LogFailure::new(
            "Check log probe",
            io::Error::other("Probe contents differ"),
        ));
    }
    create_log_file(&directory, "upgrade-", ".log")
        .map_err(|reason| LogFailure::new("Reserve log file", reason))
}

struct Reply {
    primary: String,
    fallback: String,
    log: Option<PathBuf>,
    result: String,
    backup: Option<PathBuf>,
}

impl Reply {
    fn write_to(&self, mut response: File) -> io::Result<()> {
        let log = self
            .log
            .as_deref()
            .map(Path::display)
            .map(|value| value.to_string());
        let backup = self
            .backup
            .as_deref()
            .map(Path::display)
            .map(|value| value.to_string());
        for line in [
            self.primary.as_str(),
            self.fallback.as_str(),
            log.as_deref().unwrap_or("-"),
            self.result.as_str(),
            backup.as_deref().unwrap_or("-"),
            "KAIROS_BACKUP_RESULT_V1",
        ] {
            for ch in line
                .replace(['\r', '\n'], " ")
                .encode_utf16()
                .chain([13, 10])
            {
                response.write_all(&ch.to_le_bytes())?;
            }
        }
        response.sync_all()
    }
}

pub fn run(args: impl Iterator<Item = OsString>) -> i32 {
    let args: Vec<_> = args.map(PathBuf::from).collect();
    let [data, local, temp, response_path] = args.as_slice() else {
        return INVALID_ARGUMENTS;
    };
    if !data.is_absolute() || !response_path.is_absolute() {
        return INVALID_ARGUMENTS;
    }
    // NSIS owns the private plugin directory. A new result file prevents reuse
    // of a stale success after a helper crash or a failed launch.
    let Ok(response) = File::options()
        .write(true)
        .create_new(true)
        .open(response_path)
    else {
        return RESULT_WRITE_FAILED;
    };
    let mut reply = Reply {
        primary: "Primary log directory: not tried".into(),
        fallback: "Fallback log directory: not tried".into(),
        log: None,
        result: String::new(),
        backup: None,
    };
    let status = run_backup(data, local, temp, &mut reply);
    if reply.write_to(response).is_err() {
        return RESULT_WRITE_FAILED;
    }
    status
}

fn run_backup(data: &Path, local: &Path, temp: &Path, reply: &mut Reply) -> i32 {
    match known_folder(CSIDL_APPDATA) {
        Ok(profile)
            if data.file_name().is_some_and(|name| name == BUNDLE_ID)
                && data
                    .parent()
                    .is_some_and(|parent| same_directory(parent, &profile)) => {}
        Ok(profile) => {
            reply.result = format!(
                "Installer profile {} differs from the helper's Roaming profile {}.",
                data.display(),
                profile.display(),
            );
            return PROFILE_MISMATCH;
        }
        Err(reason) => {
            reply.result = format!("Resolve the backup helper's Roaming profile: {reason}");
            return PROFILE_MISMATCH;
        }
    }

    let primary = match known_folder(CSIDL_LOCAL_APPDATA) {
        Ok(profile) if same_directory(local, &profile) => {
            open_log(local, &[BUNDLE_ID, "installer-logs"]).map_err(|reason| reason.to_string())
        }
        Ok(_) => {
            Err("Installer LocalAppData differs from the helper's current user profile.".into())
        }
        Err(reason) => Err(format!("Resolve LocalAppData: {reason}")),
    };
    let (mut log, path) = match primary {
        Ok(log) => {
            reply.primary = "Primary log directory: selected".into();
            log
        }
        Err(reason) => {
            reply.primary = format!(
                "Primary log directory {}: {reason}",
                local.join(BUNDLE_ID).join("installer-logs").display()
            );
            match open_log(temp, &["Kairos", "installer-logs"]) {
                Ok(log) => {
                    reply.fallback = "Fallback log directory: selected".into();
                    log
                }
                Err(reason) => {
                    reply.fallback = format!(
                        "Fallback log directory {}: {reason}",
                        temp.join("Kairos").join("installer-logs").display()
                    );
                    reply.result =
                        "Neither log directory passed the write, read, and delete checks.".into();
                    return LOG_DIRECTORIES_FAILED;
                }
            }
        }
    };
    let mut log_error = None;
    let mut record = |message: std::fmt::Arguments<'_>| {
        if log_error.is_none() {
            log_error = writeln!(log, "[{}] {}", chrono::Utc::now().to_rfc3339(), message).err();
        }
    };
    record(format_args!(
        "Kairos {} pre-install backup",
        env!("CARGO_PKG_VERSION")
    ));
    record(format_args!("{}", reply.primary));
    record(format_args!("{}", reply.fallback));
    record(format_args!("Log: {}", path.display()));
    reply.log = Some(path);
    if let Some(reason) = log_error.take() {
        reply.result = format!("Write initial backup log: {reason}");
        return LOG_WRITE_FAILED;
    }
    if let Err(reason) = log.sync_all() {
        reply.result = format!("Flush initial backup log: {reason}");
        return LOG_WRITE_FAILED;
    }

    let mut log_error = None;
    let mut record = |message: std::fmt::Arguments<'_>| {
        if log_error.is_none() {
            log_error = writeln!(log, "[{}] {}", chrono::Utc::now().to_rfc3339(), message).err();
        }
    };
    let result = match backup::before_update(data, temp, &mut record) {
        Ok(Some(snapshot)) => {
            record(format_args!(
                "PASS: verified and saved {}",
                snapshot.path.display()
            ));
            reply.backup = Some(snapshot.path);
            reply.result = if snapshot.emergency {
                "Verified persistent fallback snapshot."
            } else {
                "Saved and reopened SQLite snapshot; integrity_check and foreign_key_check passed."
            }
            .into();
            0
        }
        Ok(None) => {
            reply.result = "No existing database.".into();
            record(format_args!("{}", reply.result));
            10
        }
        Err(BackupFailure(stage, reason)) => {
            record(format_args!("FAIL: {reason}"));
            reply.result = reason;
            match stage {
                BackupStage::DatabaseOpen => 20,
                BackupStage::SqliteBackup => 21,
                BackupStage::Integrity => 22,
                BackupStage::Save => 23,
            }
        }
    };
    if let Some(reason) = log_error.or_else(|| log.sync_all().err()) {
        reply.result = format!(
            "Write or flush backup log: {reason}; backup result: {}",
            reply.result
        );
        return LOG_WRITE_FAILED;
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_and_reuses_a_unicode_directory_without_leaving_probes() {
        let root = tempfile::tempdir().unwrap();
        let components = ["Kairos 日志", "installer-logs"];
        let (mut first, first_path) = open_log(root.path(), &components).unwrap();
        first.write_all(b"first log").unwrap();
        first.sync_all().unwrap();
        let (_, second_path) = open_log(root.path(), &components).unwrap();
        assert_ne!(first_path, second_path);
        assert_eq!(fs::read(&first_path).unwrap(), b"first log");
        assert_eq!(
            fs::read_dir(first_path.parent().unwrap()).unwrap().count(),
            2
        );
    }

    #[test]
    fn a_same_name_file_is_preserved_for_fallback() {
        let root = tempfile::tempdir().unwrap();
        let occupied = root.path().join("Kairos");
        fs::write(&occupied, b"previous file").unwrap();
        let error = open_log(root.path(), &["Kairos", "installer-logs"]).unwrap_err();
        assert_eq!(error.operation, "Check log directory");
        assert_eq!(error.reason.raw_os_error(), Some(267));
        assert_eq!(fs::read(occupied).unwrap(), b"previous file");
    }
}

#[path = "windows_install.rs"]
pub mod install;
