use std::{ffi::OsString, fs::OpenOptions, io::Write, path::PathBuf};

pub fn run(args: impl Iterator<Item = OsString>) -> i32 {
    let args: Vec<_> = args.map(PathBuf::from).collect();
    let [data, log_path] = args.as_slice() else {
        return 12;
    };
    if !data.is_absolute() || !log_path.is_absolute() {
        return 12;
    }

    // The installer reserves a unique file and sends the same profile path it uses for setup.
    let Ok(mut log) = OpenOptions::new().append(true).open(log_path) else {
        return 13;
    };
    let mut log_error = None;
    let mut record = |message: std::fmt::Arguments<'_>| {
        if let Err(reason) = writeln!(log, "[{}] {}", chrono::Utc::now().to_rfc3339(), message,) {
            log_error.get_or_insert(reason);
        }
    };
    record(format_args!(
        "Kairos {} pre-install backup",
        env!("CARGO_PKG_VERSION")
    ));
    let code = match crate::backup::before_update(data, &mut record) {
        Ok(Some(path)) => {
            record(format_args!("PASS: verified and saved {}", path.display()));
            0
        }
        Ok(None) => {
            record(format_args!("No existing database."));
            10
        }
        Err(reason) => {
            record(format_args!("FAIL: {reason}"));
            11
        }
    };
    if log_error.is_some() || log.sync_all().is_err() {
        return 13;
    }
    code
}
