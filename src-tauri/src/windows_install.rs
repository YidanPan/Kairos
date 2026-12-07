use std::{
    ffi::OsString,
    fs::{self, File},
    io::{self, Write},
    os::windows::{
        ffi::OsStrExt,
        fs::{MetadataExt, OpenOptionsExt},
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
    },
    path::{Component, Path, PathBuf},
    thread,
    time::Duration,
};

use windows::{
    core::{PCWSTR, PWSTR},
    Win32::{
        Foundation::{LocalFree, ERROR_MORE_DATA, HANDLE, HLOCAL},
        Security::{
            Authorization::ConvertSidToStringSidW, GetSidSubAuthority, GetSidSubAuthorityCount,
            GetTokenInformation, TokenGroups, TokenIntegrityLevel, TokenPrivileges, TokenUser,
            PSID, SID_AND_ATTRIBUTES, TOKEN_GROUPS, TOKEN_INFORMATION_CLASS, TOKEN_MANDATORY_LABEL,
            TOKEN_PRIVILEGES, TOKEN_QUERY, TOKEN_USER,
        },
        System::{
            Diagnostics::ToolHelp::{
                CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
                TH32CS_SNAPPROCESS,
            },
            RestartManager::{
                RmEndSession, RmGetList, RmRegisterResources, RmStartSession, CCH_RM_SESSION_KEY,
                RM_PROCESS_INFO,
            },
            Threading::{
                GetCurrentProcess, OpenProcess, OpenProcessToken, PROCESS_QUERY_LIMITED_INFORMATION,
            },
        },
    },
};

use super::{known_folder, open_log, same_directory, BUNDLE_ID, REPARSE_POINT};
use windows::Win32::UI::Shell::CSIDL_LOCAL_APPDATA;

const FAILED: i32 = 3;
// Returned to NSIS to select the localized explanation. Setup still exits 3.
const BELOW_MEDIUM: i32 = 31;
const MEDIUM_INTEGRITY: u32 = 0x2000;
const DELETE_AND_WRITE_DATA: u32 = 0x00010002;
const READ_ONLY: u32 = 0x1;

fn win32_error(operation: &str, path: &Path, cause: &io::Error) -> String {
    let raw = cause.raw_os_error();
    let description = match raw {
        Some(5) => "access denied",
        Some(19) => "write protected",
        Some(32 | 33 | 1224) => "locked or in use",
        Some(112) => "disk full",
        _ => "file operation failed",
    };
    let code = raw
        .map(|code| format!(" [Win32 {code}]"))
        .unwrap_or_default();
    format!(
        "{operation} {}: {description}{code}: {cause}",
        path.display()
    )
}

fn sid_string(sid: PSID) -> windows::core::Result<String> {
    let mut value = PWSTR::null();
    unsafe {
        ConvertSidToStringSidW(sid, &mut value)?;
        let result = value.to_string();
        LocalFree(Some(HLOCAL(value.0.cast())));
        Ok(result?)
    }
}

fn token_data(token: HANDLE, class: TOKEN_INFORMATION_CLASS) -> windows::core::Result<Vec<usize>> {
    let mut bytes = 0;
    unsafe {
        let first = GetTokenInformation(token, class, None, 0, &mut bytes);
        if bytes == 0 {
            first?;
        }
        // Token information includes pointers and requires native alignment.
        let mut data = vec![0_usize; (bytes as usize).div_ceil(size_of::<usize>())];
        GetTokenInformation(
            token,
            class,
            Some(data.as_mut_ptr().cast()),
            bytes,
            &mut bytes,
        )?;
        Ok(data)
    }
}

#[derive(PartialEq, Eq)]
struct Identity {
    sid: String,
    integrity: u32,
}

fn identity(process: HANDLE, label: &str, log: &mut File) -> Result<Identity, String> {
    let read = || -> windows::core::Result<_> {
        let mut token = HANDLE::default();
        unsafe { OpenProcessToken(process, TOKEN_QUERY, &mut token)? };
        let token = unsafe { OwnedHandle::from_raw_handle(token.0) };
        let handle = HANDLE(token.as_raw_handle());
        let user = token_data(handle, TokenUser)?;
        let level = token_data(handle, TokenIntegrityLevel)?;
        let groups = token_data(handle, TokenGroups)?;
        let privileges = token_data(handle, TokenPrivileges)?;
        // The returned pointers and counts are valid while their backing buffers are alive.
        unsafe {
            let sid = sid_string((*user.as_ptr().cast::<TOKEN_USER>()).User.Sid)?;
            let level_sid = (*level.as_ptr().cast::<TOKEN_MANDATORY_LABEL>()).Label.Sid;
            let integrity = *GetSidSubAuthority(
                level_sid,
                u32::from(*GetSidSubAuthorityCount(level_sid)) - 1,
            );
            let groups = groups.as_ptr().cast::<TOKEN_GROUPS>();
            let group_list = std::slice::from_raw_parts(
                std::ptr::addr_of!((*groups).Groups).cast::<SID_AND_ATTRIBUTES>(),
                (*groups).GroupCount as usize,
            )
            .iter()
            .map(|group| {
                Ok(format!(
                    "{}:0x{:x}",
                    sid_string(group.Sid)?,
                    group.Attributes
                ))
            })
            .collect::<windows::core::Result<Vec<_>>>()?;
            let privileges = privileges.as_ptr().cast::<TOKEN_PRIVILEGES>();
            let privilege_list = std::slice::from_raw_parts(
                std::ptr::addr_of!((*privileges).Privileges).cast(),
                (*privileges).PrivilegeCount as usize,
            );
            Ok((
                Identity { sid, integrity },
                group_list,
                privilege_list
                    .iter()
                    .map(
                        |privilege: &windows::Win32::Security::LUID_AND_ATTRIBUTES| {
                            format!(
                                "{}:{}:0x{:x}",
                                privilege.Luid.HighPart,
                                privilege.Luid.LowPart,
                                privilege.Attributes.0
                            )
                        },
                    )
                    .collect::<Vec<_>>(),
            ))
        }
    };
    let (identity, groups, privileges) =
        read().map_err(|error| format!("Read {label} token: {error}"))?;
    writeln!(
        log,
        "{label} token: SID={} integrity=0x{:04x} groups={} privileges (LUID:attributes)={}",
        identity.sid,
        identity.integrity,
        groups.join(","),
        privileges.join(",")
    )
    .map_err(|error| format!("Write token diagnostics: {error}"))?;
    Ok(identity)
}

fn launcher_pid(installer_pid: u32) -> windows::core::Result<u32> {
    let snapshot = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)? };
    let snapshot = unsafe { OwnedHandle::from_raw_handle(snapshot.0) };
    let handle = HANDLE(snapshot.as_raw_handle());
    let mut entry = PROCESSENTRY32W {
        dwSize: size_of::<PROCESSENTRY32W>() as u32,
        ..Default::default()
    };
    unsafe { Process32FirstW(handle, &mut entry)? };
    while entry.th32ProcessID != installer_pid {
        unsafe { Process32NextW(handle, &mut entry)? };
    }
    Ok(entry.th32ParentProcessID)
}

fn log_launcher(installer_pid: u32, log: &mut File) {
    // A launcher can exit before setup checks its token. This snapshot is
    // diagnostic only and must never authorize an installation.
    let result = (|| {
        let pid =
            launcher_pid(installer_pid).map_err(|error| format!("Find NSIS launcher: {error}"))?;
        let launcher = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) }
            .map_err(|error| format!("Open observed launcher PID {pid}: {error}"))?;
        let launcher = unsafe { OwnedHandle::from_raw_handle(launcher.0) };
        identity(
            HANDLE(launcher.as_raw_handle()),
            &format!("NSIS launcher (observed PID {pid})"),
            log,
        )?;
        Ok::<_, String>(())
    })();
    if let Err(error) = result {
        let _ = writeln!(log, "NSIS launcher token unavailable: {error}");
    }
}

fn matching_integrity(installer: &Identity, helper: &Identity) -> Result<u32, String> {
    if installer != helper {
        return Err(
            "The NSIS installer and helper have different user or integrity tokens. [Win32 5]"
                .into(),
        );
    }
    Ok(installer.integrity)
}

fn verify_tokens(pid: u32, log: &mut File) -> Result<u32, String> {
    let installer = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) }
        .map_err(|error| format!("Open NSIS installer process {pid}: {error}"))?;
    let installer = unsafe { OwnedHandle::from_raw_handle(installer.0) };
    let parent = identity(HANDLE(installer.as_raw_handle()), "NSIS installer", log)?;
    let helper = identity(unsafe { GetCurrentProcess() }, "Install/backup helper", log)?;
    matching_integrity(&parent, &helper)
}

fn locking_processes(path: &Path) -> String {
    struct Session(u32);
    impl Drop for Session {
        fn drop(&mut self) {
            let _ = unsafe { RmEndSession(self.0) };
        }
    }
    let query = || -> Result<Vec<String>, u32> {
        let mut session = 0;
        let mut key = [0u16; CCH_RM_SESSION_KEY as usize + 1];
        let code = unsafe { RmStartSession(&mut session, None, PWSTR(key.as_mut_ptr())) };
        if code.0 != 0 {
            return Err(code.0);
        }
        let session = Session(session);
        let path = path
            .as_os_str()
            .encode_wide()
            .chain([0])
            .collect::<Vec<_>>();
        let code =
            unsafe { RmRegisterResources(session.0, Some(&[PCWSTR(path.as_ptr())]), None, None) };
        if code.0 != 0 {
            return Err(code.0);
        }
        let (mut needed, mut count, mut reasons) = (0, 0, 0);
        let code = unsafe { RmGetList(session.0, &mut needed, &mut count, None, &mut reasons) };
        if code.0 == 0 {
            return Ok(Vec::new());
        }
        if code != ERROR_MORE_DATA || needed > 256 {
            return Err(code.0);
        }
        let mut apps = vec![RM_PROCESS_INFO::default(); needed as usize];
        count = needed;
        let code = unsafe {
            RmGetList(
                session.0,
                &mut needed,
                &mut count,
                Some(apps.as_mut_ptr()),
                &mut reasons,
            )
        };
        if code.0 != 0 {
            return Err(code.0);
        }
        Ok(apps[..count as usize]
            .iter()
            .map(|app| {
                let end = app
                    .strAppName
                    .iter()
                    .position(|ch| *ch == 0)
                    .unwrap_or(app.strAppName.len());
                format!(
                    "{} (PID {})",
                    String::from_utf16_lossy(&app.strAppName[..end]),
                    app.Process.dwProcessId
                )
            })
            .collect())
    };
    match query() {
        Ok(apps) if apps.is_empty() => "Restart Manager reported no locking process".into(),
        Ok(apps) => format!("Restart Manager: {}", apps.join(", ")),
        Err(code) => format!("Restart Manager unavailable [Win32 {code}]"),
    }
}

fn real_directory(path: &Path, create: bool) -> Result<(), String> {
    match fs::symlink_metadata(path) {
        Ok(meta) if meta.is_dir() && meta.file_attributes() & REPARSE_POINT == 0 => Ok(()),
        Ok(_) => Err(format!(
            "Check directory {}: not an ordinary directory [Win32 267]",
            path.display()
        )),
        Err(error) if error.kind() == io::ErrorKind::NotFound && create => {
            fs::create_dir(path).map_err(|error| win32_error("Create directory", path, &error))
        }
        Err(error) => Err(win32_error("Inspect directory", path, &error)),
    }
}

fn verify_ancestors(path: &Path, create: bool) -> Result<(), String> {
    if !path.is_absolute()
        || path.parent().is_none()
        || path
            .components()
            .any(|part| matches!(part, Component::ParentDir | Component::CurDir))
    {
        return Err(format!(
            "Invalid installation target {} [Win32 123]",
            path.display()
        ));
    }
    for parent in path
        .ancestors()
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .skip(1)
        .filter(|p| *p != path)
    {
        if create
            || !matches!(fs::symlink_metadata(parent), Err(err) if err.kind() == io::ErrorKind::NotFound)
        {
            real_directory(parent, create)?;
        }
    }
    Ok(())
}

fn check_existing(path: &Path, wait_for_exit: bool) -> Result<bool, String> {
    let meta = match fs::symlink_metadata(path) {
        Ok(meta) => meta,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(false),
        Err(error) => return Err(win32_error("Inspect replacement target", path, &error)),
    };
    if !meta.is_file() || meta.file_attributes() & REPARSE_POINT != 0 {
        return Err(format!(
            "Replace {}: not an ordinary file [Win32 5]",
            path.display()
        ));
    }
    if meta.file_attributes() & READ_ONLY != 0 {
        return Err(format!(
            "Replace {}: target has the read-only attribute [Win32 5]",
            path.display()
        ));
    }
    for attempt in 0..=20 {
        // OPEN_EXISTING requests write/delete access without truncating, and no sharing.
        match File::options()
            .access_mode(DELETE_AND_WRITE_DATA)
            .share_mode(0)
            .open(path)
        {
            Ok(_) => return Ok(true),
            Err(error) => {
                let locked = matches!(error.raw_os_error(), Some(32 | 33 | 1224));
                if locked && wait_for_exit && attempt < 20 {
                    thread::sleep(Duration::from_millis(250));
                    continue;
                }
                let mut message = win32_error("Open existing file for replacement", path, &error);
                if locked || wait_for_exit {
                    message.push_str(&format!("; {}", locking_processes(path)));
                }
                return Err(message);
            }
        }
    }
    unreachable!()
}

fn collect_payload(root: &Path, relative: &Path, files: &mut Vec<PathBuf>) -> Result<(), String> {
    let dir = root.join(relative);
    let entries =
        fs::read_dir(&dir).map_err(|error| win32_error("Read staged payload", &dir, &error))?;
    for entry in entries {
        let entry = entry.map_err(|error| win32_error("Enumerate staged payload", &dir, &error))?;
        let path = entry.path();
        let meta = fs::symlink_metadata(&path)
            .map_err(|error| win32_error("Inspect staged payload", &path, &error))?;
        if meta.file_attributes() & REPARSE_POINT != 0 {
            return Err(format!(
                "Staged payload contains a reparse point: {}",
                path.display()
            ));
        }
        let relative = relative.join(entry.file_name());
        if meta.is_dir() {
            collect_payload(root, &relative, files)?;
        } else if meta.is_file() {
            files.push(relative);
        } else {
            return Err(format!(
                "Unexpected staged payload entry: {}",
                path.display()
            ));
        }
    }
    Ok(())
}

struct Replacement {
    target: PathBuf,
    incoming: tempfile::TempPath,
    original: PathBuf,
    had_original: bool,
    saved_original: bool,
    installed: bool,
}

fn install_payload(target: &Path, stage: &Path, exe: &Path, log: &mut File) -> Result<(), String> {
    let mut paths = Vec::new();
    real_directory(stage, false)?;
    collect_payload(stage, Path::new(""), &mut paths)?;
    if !paths.iter().any(|p| p == exe) || !paths.iter().any(|p| p == Path::new("uninstall.exe")) {
        return Err(
            "Private staging directory does not contain the application and uninstaller.".into(),
        );
    }
    // Expose the new app only after the rest of its payload has been installed.
    paths.sort_by_key(|p| (p == exe, p.clone()));
    verify_ancestors(target, true)?;
    real_directory(target, true)?;
    // The OS removes this file on close, including after a process crash.
    let lock_path = target.join(".kairos-install.lock");
    let _lock = File::options()
        .write(true)
        .create_new(true)
        .share_mode(0)
        .custom_flags(0x04000000) // FILE_FLAG_DELETE_ON_CLOSE
        .open(&lock_path)
        .map_err(|error| win32_error("Reserve installation target", &lock_path, &error))?;
    let temporary = tempfile::Builder::new()
        .prefix(".kairos-install-")
        .tempdir_in(target)
        .map_err(|error| win32_error("Create same-volume staging directory", target, &error))?;
    let mut files = Vec::new();
    for (index, path) in paths.iter().enumerate() {
        let destination = target.join(path);
        for dir in path
            .ancestors()
            .skip(1)
            .collect::<Vec<_>>()
            .into_iter()
            .rev()
        {
            real_directory(&target.join(dir), true)?;
        }
        let had_original = check_existing(&destination, false)?;
        // Stage new files beside their destination so they inherit its directory ACL.
        let mut incoming = tempfile::Builder::new()
            .prefix(".kairos-new-")
            .make_in(destination.parent().unwrap(), |path| {
                File::options().write(true).create_new(true).open(path)
            })
            .map_err(|error| win32_error("Create replacement sibling", &destination, &error))?;
        File::open(stage.join(path))
            .and_then(|mut input| io::copy(&mut input, &mut incoming))
            .and_then(|_| incoming.as_file().sync_all())
            .map_err(|error| win32_error("Stage and flush replacement", &destination, &error))?;

        if had_original {
            let old = mandatory_label(&destination).map_err(|error| {
                win32_error("Read mandatory integrity label", &destination, &error)
            })?;
            let new = mandatory_label(incoming.path()).map_err(|error| {
                win32_error(
                    "Read staged mandatory integrity label",
                    &destination,
                    &error,
                )
            })?;
            if old != new {
                return Err(format!(
                    "Replace {}: the mandatory integrity label differs from the destination directory's inherited label [Win32 5]",
                    destination.display()
                ));
            }
        }
        files.push(Replacement {
            target: destination,
            incoming: incoming.into_temp_path(),
            original: temporary.path().join(format!("old-{index}")),
            had_original,
            saved_original: false,
            installed: false,
        });
    }
    writeln!(
        log,
        "PASS: preflight for {} installation files",
        files.len()
    )
    .and_then(|()| log.sync_all())
    .map_err(|error| format!("Flush install diagnostics before replacement: {error}"))?;

    commit_replacements(files, temporary, log)
}

fn commit_replacements(
    mut files: Vec<Replacement>,
    temporary: tempfile::TempDir,
    log: &mut File,
) -> Result<(), String> {
    let mut journal = File::create(temporary.path().join("recovery-map.txt"))
        .map_err(|error| format!("Create file recovery map: {error}"))?;
    for file in &files {
        writeln!(
            journal,
            "{} -> {}",
            file.original.display(),
            file.target.display()
        )
        .map_err(|error| format!("Write file recovery map: {error}"))?;
    }
    journal
        .sync_all()
        .map_err(|error| format!("Flush file recovery map: {error}"))?;
    drop(journal);
    let moved = (|| -> Result<(), String> {
        for file in &mut files {
            if file.had_original {
                // ReplaceFile keeps the destination DACL. Preserve the backup
                // even on 1177, where Windows has already moved the original.
                let result = replace_preserving_acl(&file.target, &file.incoming, &file.original);
                file.saved_original = result.is_ok()
                    || matches!(
                        result.as_ref().err().and_then(io::Error::raw_os_error),
                        Some(1177)
                    );
                result
                    .map_err(|error| win32_error("Replace existing file", &file.target, &error))?;
            } else {
                move_without_replacing(&file.incoming, &file.target).map_err(|error| {
                    win32_error("Promote staged replacement", &file.target, &error)
                })?;
            }
            file.installed = true;
        }
        writeln!(log, "PASS: committed {} installation files", files.len())
            .and_then(|()| log.sync_all())
            .map_err(|error| format!("Flush install diagnostics: {error}"))
    })();
    if let Err(mut failure) = moved {
        let mut recovery_failed = false;
        for file in files.iter().rev() {
            let result = if file.saved_original {
                if file.installed {
                    fs::rename(&file.original, &file.target)
                } else {
                    move_without_replacing(&file.original, &file.target)
                }
            } else if file.installed {
                fs::remove_file(&file.target)
            } else {
                Ok(())
            };
            if let Err(error) = result {
                recovery_failed = true;
                let _ = writeln!(
                    log,
                    "{}",
                    win32_error("Roll back replacement", &file.target, &error)
                );
                let _ = writeln!(log, "Original staging path: {}", file.original.display());
            }
        }
        if recovery_failed {
            let recovery = temporary.keep();
            failure.push_str(&format!(
                "; some files could not be rolled back. Preserved recovery files: {}",
                recovery.display()
            ));
        }
        return Err(failure);
    }
    if let Err(error) = temporary.close() {
        let _ = writeln!(log, "Unable to remove rollback staging: {error}");
    }
    Ok(())
}

fn wide(path: &Path) -> Vec<u16> {
    path.as_os_str().encode_wide().chain([0]).collect()
}

fn replace_preserving_acl(target: &Path, source: &Path, original: &Path) -> io::Result<()> {
    use windows::Win32::Storage::FileSystem::{ReplaceFileW, REPLACE_FILE_FLAGS};
    let target = wide(target);
    let source = wide(source);
    let original = wide(original);
    unsafe {
        ReplaceFileW(
            PCWSTR(target.as_ptr()),
            PCWSTR(source.as_ptr()),
            PCWSTR(original.as_ptr()),
            REPLACE_FILE_FLAGS(0),
            None,
            None,
        )
        .map_err(|error| io::Error::from_raw_os_error(error.code().0 & 0xffff))
    }
}

fn mandatory_label(path: &Path) -> io::Result<Option<(String, u32)>> {
    use windows::Win32::Security::{
        Authorization::{GetNamedSecurityInfoW, SE_FILE_OBJECT},
        GetAce, ACL, LABEL_SECURITY_INFORMATION, PSECURITY_DESCRIPTOR, SYSTEM_MANDATORY_LABEL_ACE,
    };
    struct Descriptor(PSECURITY_DESCRIPTOR);
    impl Drop for Descriptor {
        fn drop(&mut self) {
            unsafe { LocalFree(Some(HLOCAL(self.0 .0))) };
        }
    }
    let name = wide(path);
    let mut descriptor = Descriptor(PSECURITY_DESCRIPTOR::default());
    let mut acl: *mut ACL = std::ptr::null_mut();
    unsafe {
        let status = GetNamedSecurityInfoW(
            PCWSTR(name.as_ptr()),
            SE_FILE_OBJECT,
            LABEL_SECURITY_INFORMATION,
            None,
            None,
            None,
            Some(&mut acl),
            &mut descriptor.0,
        );
        if status.0 != 0 {
            return Err(io::Error::from_raw_os_error(status.0 as i32));
        }
        // Asking specifically for the label returns only mandatory-label ACEs.
        if acl.is_null() || (*acl).AceCount == 0 {
            return Ok(None);
        }
        let mut ace = std::ptr::null_mut();
        GetAce(acl, 0, &mut ace)
            .map_err(|error| io::Error::from_raw_os_error(error.code().0 & 0xffff))?;
        let ace = &*ace.cast::<SYSTEM_MANDATORY_LABEL_ACE>();
        let sid = sid_string(PSID(std::ptr::addr_of!(ace.SidStart).cast_mut().cast()))
            .map_err(|error| io::Error::from_raw_os_error(error.code().0 & 0xffff))?;
        Ok(Some((sid, ace.Mask)))
    }
}

fn move_without_replacing(source: &Path, destination: &Path) -> io::Result<()> {
    use windows::Win32::Storage::FileSystem::{MoveFileExW, MOVEFILE_WRITE_THROUGH};
    let source = wide(source);
    let destination = wide(destination);
    unsafe {
        MoveFileExW(
            PCWSTR(source.as_ptr()),
            PCWSTR(destination.as_ptr()),
            MOVEFILE_WRITE_THROUGH,
        )
        .map_err(|error| io::Error::from_raw_os_error(error.code().0 & 0xffff))
    }
}

pub fn run(args: impl Iterator<Item = OsString>) -> i32 {
    let args: Vec<_> = args.collect();
    let [mode, pid, target, executable, stage, local, temp, response] = args.as_slice() else {
        return FAILED;
    };
    let target = Path::new(target);
    let local = Path::new(local);
    let response = Path::new(response);
    let mut log_path = String::from("-");
    let mut failure_status = FAILED;
    let run = || -> Result<(), String> {
        let profile = known_folder(CSIDL_LOCAL_APPDATA).map_err(|error| error.to_string())?;
        if !same_directory(local, &profile) {
            return Err("Installer LocalAppData differs from the helper profile [Win32 5].".into());
        }
        let (mut log, path) = match open_log(local, &[BUNDLE_ID, "install-target-logs"]) {
            Ok(log) => log,
            Err(primary) => open_log(Path::new(temp), &["Kairos", "install-target-logs"]).map_err(
                |fallback| {
                    format!("Install log unavailable. Primary: {primary}; temporary: {fallback}")
                },
            )?,
        };
        log_path = path.display().to_string();
        let result = (|| {
            writeln!(log, "Kairos installation target: {}", target.display())
                .map_err(|error| error.to_string())?;
            let pid = pid
                .to_str()
                .and_then(|value| value.parse().ok())
                .ok_or("Invalid NSIS process identifier")?;
            if verify_tokens(pid, &mut log)? < MEDIUM_INTEGRITY {
                log_launcher(pid, &mut log);
                failure_status = BELOW_MEDIUM;
                return Err("The installer is running below Medium integrity. [Win32 5]".into());
            }
            verify_ancestors(target, false)?;
            let exe = Path::new(executable);
            if exe.file_name() != Some(executable.as_os_str()) {
                return Err("Invalid application binary name.".into());
            }
            if mode == "check" {
                if target.exists() {
                    real_directory(target, false)?;
                    check_existing(&target.join(exe), true)?;
                }
                log.sync_all()
                    .map_err(|error| format!("Flush install diagnostics: {error}"))?;
                return Ok(());
            }
            if mode != "apply" {
                return Err("Unknown installer file operation.".into());
            }
            install_payload(target, Path::new(stage), exe, &mut log)
        })();
        if let Err(error) = &result {
            let _ = writeln!(log, "FAIL: {error}").and_then(|()| log.sync_all());
        }
        result
    };
    let result = {
        let mut run = run;
        run()
    };
    let message = result.as_ref().err().map_or("OK", String::as_str);
    let report = [message, &log_path, "KAIROS_INSTALL_RESULT_V1"]
        .into_iter()
        .flat_map(|line| {
            line.replace(['\r', '\n'], " ")
                .encode_utf16()
                .chain([13, 10])
                .collect::<Vec<_>>()
        })
        .flat_map(u16::to_le_bytes)
        .collect::<Vec<_>>();
    if fs::write(response, report).is_err() {
        FAILED
    } else if result.is_err() {
        failure_status
    } else {
        0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn installer_and_helper_must_agree_on_user_and_integrity() {
        let installer = Identity {
            sid: "installer".into(),
            integrity: MEDIUM_INTEGRITY,
        };
        for helper in [
            Identity {
                sid: "another user".into(),
                integrity: MEDIUM_INTEGRITY,
            },
            Identity {
                sid: installer.sid.clone(),
                integrity: 0x1000,
            },
        ] {
            assert!(matching_integrity(&installer, &helper).is_err());
        }
        assert_eq!(
            matching_integrity(&installer, &installer),
            Ok(MEDIUM_INTEGRITY)
        );
    }

    #[test]
    fn replacement_failure_restores_earlier_files_and_the_current_original() {
        let root = tempfile::tempdir().unwrap();
        let transaction = tempfile::tempdir_in(root.path()).unwrap();
        let mut files = Vec::new();
        for name in ["Cargo.lock", "kairos.exe"] {
            let target = root.path().join(name);
            let incoming = tempfile::NamedTempFile::new_in(root.path())
                .unwrap()
                .into_temp_path();
            let original = transaction.path().join(format!("old-{name}"));
            fs::write(&target, name).unwrap();
            if name == "Cargo.lock" {
                fs::write(&incoming, b"replacement").unwrap();
            } else {
                fs::remove_file(&incoming).unwrap();
            }
            files.push(Replacement {
                target,
                incoming,
                original,
                had_original: true,
                saved_original: false,
                installed: false,
            });
        }
        let recovery_path = transaction.path().to_path_buf();
        let mut log = tempfile::tempfile().unwrap();
        let error = commit_replacements(files, transaction, &mut log).unwrap_err();
        assert!(error.contains("Replace existing file"));
        assert!(error.contains("kairos.exe"));
        assert_eq!(
            fs::read(root.path().join("Cargo.lock")).unwrap(),
            b"Cargo.lock"
        );
        assert_eq!(
            fs::read(root.path().join("kairos.exe")).unwrap(),
            b"kairos.exe"
        );
        assert!(!recovery_path.exists());
    }

    #[test]
    fn replaces_the_payload_and_keeps_new_files_in_their_destination_directories() {
        let root = tempfile::tempdir().unwrap();
        let stage = root.path().join("payload");
        let target = root.path().join("测试 Kairos");
        for base in [&stage, &target] {
            fs::create_dir_all(base.join("licenses/nsis-plugin")).unwrap();
        }
        fs::write(target.join("kairos.exe"), b"previous app").unwrap();
        fs::write(
            target.join("licenses/nsis-plugin/Cargo.lock"),
            b"previous notice",
        )
        .unwrap();
        fs::write(stage.join("kairos.exe"), b"replacement app").unwrap();
        fs::write(stage.join("uninstall.exe"), b"new uninstaller").unwrap();
        fs::write(
            stage.join("licenses/nsis-plugin/Cargo.lock"),
            b"replacement notice",
        )
        .unwrap();

        install_payload(
            &target,
            &stage,
            Path::new("kairos.exe"),
            &mut tempfile::tempfile().unwrap(),
        )
        .unwrap();

        assert_eq!(
            fs::read(target.join("kairos.exe")).unwrap(),
            b"replacement app"
        );
        assert_eq!(
            fs::read(target.join("uninstall.exe")).unwrap(),
            b"new uninstaller"
        );
        assert_eq!(
            fs::read(target.join("licenses/nsis-plugin/Cargo.lock")).unwrap(),
            b"replacement notice"
        );
        assert!(!target.join(".kairos-install.lock").exists());
        assert_eq!(fs::read_dir(&target).unwrap().count(), 3);
    }

    #[test]
    fn destination_checks_preserve_locked_file_contents() {
        let root = tempfile::tempdir().unwrap();
        let path = root.path().join("Cargo.lock");
        fs::write(&path, b"old").unwrap();
        let lock = File::options()
            .read(true)
            .share_mode(1)
            .open(&path)
            .unwrap();
        let error = check_existing(&path, false).unwrap_err();
        assert!(error.contains("[Win32 32]"));
        drop(lock);
        assert!(check_existing(&path, false).unwrap());
        assert_eq!(fs::read(path).unwrap(), b"old");
    }
}
