use std::{
    ffi::OsString,
    fs::{self, File},
    io::{self, Write},
    os::windows::{ffi::OsStringExt, fs::MetadataExt},
    path::{Component, Path, PathBuf, Prefix},
};

use tempfile::{NamedTempFile, TempPath};
use windows::{
    core::GUID,
    Win32::{
        System::Com::CoTaskMemFree,
        UI::Shell::{
            FOLDERID_LocalAppData, FOLDERID_LocalAppDataLow, FOLDERID_Profile,
            SHGetKnownFolderPath, KF_FLAG_DONT_VERIFY,
        },
    },
};

use super::{BackupFailure, BackupStage};

const EMERGENCY_FOLDER: &str = "Kairos Upgrade Backups";
const REPARSE_POINT: u32 = 0x400;

pub(super) struct Destination {
    pub(super) folder: PathBuf,
    pub(super) file: NamedTempFile,
    pub(super) emergency: bool,
}

fn known_folder(id: &GUID) -> Result<PathBuf, String> {
    // A null token resolves paths for the helper's current user.
    let path = unsafe { SHGetKnownFolderPath(id, KF_FLAG_DONT_VERIFY, None) }
        .map_err(|reason| reason.to_string())?;
    let folder = PathBuf::from(OsString::from_wide(unsafe { path.as_wide() }));
    unsafe { CoTaskMemFree(Some(path.as_ptr().cast())) };
    Ok(folder)
}

#[derive(Debug)]
struct DestinationError {
    operation: &'static str,
    reason: io::Error,
}

impl DestinationError {
    fn at(operation: &'static str) -> impl FnOnce(io::Error) -> Self {
        move |reason| Self { operation, reason }
    }

    fn disk_full(&self) -> bool {
        matches!(self.reason.raw_os_error(), Some(39 | 112))
            || self.reason.kind() == io::ErrorKind::StorageFull
    }

    fn rejected(operation: &'static str, detail: &'static str) -> Self {
        Self {
            operation,
            reason: io::Error::other(detail),
        }
    }
}

impl std::fmt::Display for DestinationError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.operation, self.reason)?;
        if let Some(code) = self.reason.raw_os_error() {
            write!(f, " [Win32 {code}]")?;
        }
        Ok(())
    }
}

fn is_under(path: &Path, root: &Path) -> bool {
    let folded_path = path.as_os_str().to_string_lossy().to_lowercase();
    let folded_root = root.as_os_str().to_string_lossy().to_lowercase();
    Path::new(&folded_path).starts_with(Path::new(&folded_root))
}

fn valid_path(path: &Path) -> bool {
    path.is_absolute()
        && matches!(
            path.components().next(),
            Some(Component::Prefix(prefix))
                if matches!(
                    prefix.kind(),
                    Prefix::Disk(_) | Prefix::VerbatimDisk(_) | Prefix::UNC(..) | Prefix::VerbatimUNC(..)
                )
        )
        && path.components().all(|part| match part {
            Component::ParentDir => false,
            Component::Normal(name) => {
                let name = name.to_string_lossy();
                !name.contains(':') && !name.ends_with([' ', '.'])
            }
            _ => true,
        })
}

fn create_checked_directory(path: &Path) -> Result<(), DestinationError> {
    let ancestors: Vec<_> = path.ancestors().collect();
    for path in ancestors.into_iter().rev() {
        check_component(path)?;
    }
    Ok(())
}

fn check_component(path: &Path) -> Result<(), DestinationError> {
    let info = match fs::symlink_metadata(path) {
        Ok(info) => info,
        Err(reason) if reason.kind() == io::ErrorKind::NotFound && path.parent().is_some() => {
            match fs::create_dir(path) {
                Ok(()) => {}
                Err(reason) if reason.kind() == io::ErrorKind::AlreadyExists => {}
                Err(reason) => return Err(DestinationError::at("Create backup directory")(reason)),
            }
            fs::symlink_metadata(path).map_err(DestinationError::at("Inspect backup directory"))?
        }
        Err(reason) => return Err(DestinationError::at("Inspect backup directory")(reason)),
    };
    if info.file_attributes() & REPARSE_POINT != 0 {
        return Err(DestinationError::rejected(
            "Inspect backup directory",
            "A directory component is a Windows reparse point",
        ));
    }
    if !info.is_dir() {
        return Err(DestinationError::at("Inspect backup directory")(
            io::Error::from_raw_os_error(267),
        ));
    }
    Ok(())
}

fn temporary_file(folder: &Path) -> io::Result<NamedTempFile> {
    let path = folder.join(format!(".kairos-upgrade-{}.tmp", uuid::Uuid::new_v4()));
    let file = File::options()
        .read(true)
        .write(true)
        .create_new(true)
        .open(&path)?;
    // This is already absolute, so TempPath can take ownership without resolving
    // or creating anything. CreateFile errors above retain their raw OS code.
    Ok(NamedTempFile::from_parts(
        file,
        TempPath::try_from_path(path)?,
    ))
}

fn prepare(
    folder: &Path,
    temp_roots: &[PathBuf],
    user_profile: Option<&Path>,
) -> Result<NamedTempFile, DestinationError> {
    if !valid_path(folder) {
        return Err(DestinationError::rejected(
            "Validate backup directory",
            "Expected an absolute Windows file-system path",
        ));
    }
    if temp_roots.iter().any(|root| is_under(folder, root)) {
        return Err(DestinationError::rejected(
            "Validate backup directory",
            "Windows temporary directories cannot store an upgrade backup",
        ));
    }
    if user_profile.is_some_and(|profile| !is_under(folder, profile)) {
        return Err(DestinationError::rejected(
            "Validate backup directory",
            "The emergency location is outside the current user's profile",
        ));
    }
    create_checked_directory(folder)?;
    if fs::metadata(folder)
        .map_err(DestinationError::at("Inspect backup directory attributes"))?
        .permissions()
        .readonly()
    {
        return Err(DestinationError::rejected(
            "Inspect backup directory attributes",
            "The destination is marked read-only",
        ));
    }

    // Compare the resolved path as well, including Windows short-name aliases.
    let canonical =
        fs::canonicalize(folder).map_err(DestinationError::at("Resolve backup directory"))?;
    for root in temp_roots {
        if fs::canonicalize(root).is_ok_and(|root| is_under(&canonical, &root)) {
            return Err(DestinationError::rejected(
                "Validate backup directory",
                "Windows temporary directories cannot store an upgrade backup",
            ));
        }
    }
    if let Some(profile) = user_profile {
        let profile =
            fs::canonicalize(profile).map_err(DestinationError::at("Resolve user profile"))?;
        if !is_under(&canonical, &profile) {
            return Err(DestinationError::rejected(
                "Validate backup directory",
                "The resolved emergency location is outside the current user's profile",
            ));
        }
    }

    let mut probe =
        temporary_file(folder).map_err(DestinationError::at("Create backup write probe"))?;
    let bytes = b"Kairos persistent backup probe";
    probe
        .write_all(bytes)
        .map_err(DestinationError::at("Write backup probe"))?;
    probe
        .as_file()
        .sync_all()
        .map_err(DestinationError::at("Flush backup probe"))?;
    if fs::read(probe.path()).map_err(DestinationError::at("Reopen backup probe"))? != bytes {
        return Err(DestinationError::rejected(
            "Verify backup probe",
            "Probe contents differ",
        ));
    }
    probe
        .close()
        .map_err(DestinationError::at("Delete backup probe"))?;
    temporary_file(folder).map_err(DestinationError::at("Create temporary backup file"))
}

pub(super) fn select(
    primary: PathBuf,
    installer_temp: &Path,
    log: &mut impl FnMut(std::fmt::Arguments<'_>),
) -> Result<Destination, BackupFailure> {
    let local = known_folder(&FOLDERID_LocalAppData);
    let mut temp_roots = vec![std::env::temp_dir()];
    if installer_temp.is_absolute() {
        temp_roots.push(installer_temp.to_path_buf());
    }
    if let Ok(local) = &local {
        temp_roots.push(local.join("Temp"));
    }
    if let Some(windows) = std::env::var_os("SystemRoot") {
        temp_roots.push(PathBuf::from(windows).join("Temp"));
    }

    log(format_args!(
        "Primary backup destination: {}",
        primary.display()
    ));
    let first_failure = match prepare(&primary, &temp_roots, None) {
        Ok(file) => {
            log(format_args!("Primary backup result: selected"));
            return Ok(Destination {
                folder: primary,
                file,
                emergency: false,
            });
        }
        Err(reason) => reason,
    };
    log(format_args!("Primary backup failure: {first_failure}"));
    if first_failure.disk_full() {
        return Err(BackupFailure(
            BackupStage::Save,
            format!("Backup disk full: {first_failure}"),
        ));
    }

    let profile = known_folder(&FOLDERID_Profile).map_err(|reason| {
        BackupFailure(BackupStage::Save, format!("Primary backup failed: {first_failure}. Resolve current user profile for persistent fallback: {reason}"))
    })?;
    let mut failures = vec![format!("Primary: {first_failure}")];
    for (name, root) in [
        ("LocalAppData", local),
        ("LocalAppDataLow", known_folder(&FOLDERID_LocalAppDataLow)),
    ] {
        let folder = match root {
            Ok(folder) => folder.join(EMERGENCY_FOLDER),
            Err(reason) => {
                log(format_args!("Fallback backup result ({name}): {reason}"));
                failures.push(format!("{name}: {reason}"));
                continue;
            }
        };
        log(format_args!(
            "Fallback backup destination ({name}): {}",
            folder.display()
        ));
        match prepare(&folder, &temp_roots, Some(&profile)) {
            Ok(file) => {
                log(format_args!(
                    "Fallback backup result ({name}): selected; configured preference unchanged"
                ));
                return Ok(Destination {
                    folder,
                    file,
                    emergency: true,
                });
            }
            Err(reason) => {
                log(format_args!("Fallback backup result ({name}): {reason}"));
                failures.push(format!("{name}: {reason}"));
                if reason.disk_full() {
                    break;
                }
            }
        }
    }
    Err(BackupFailure(
        BackupStage::Save,
        format!(
            "No persistent backup destination was usable. {}",
            failures.join(" | ")
        ),
    ))
}
