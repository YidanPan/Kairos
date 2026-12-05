use super::newer_stable_release;
use serde_json::{json, Value};
use std::{env, fs, path::Path};
use tauri::test::{mock_builder, mock_context, noop_assets, MockRuntime};
use tauri_plugin_updater::{Update, UpdaterExt};

const VERSION: &str = env!("CARGO_PKG_VERSION");
const ENDPOINT: &str = "https://github.com/YidanPan/Kairos/releases/latest/download/latest.json";

fn native_package() -> (Vec<u8>, String, String) {
    let package = env::var_os("KAIROS_TEST_UPDATER_ARTIFACT").expect("signed fixture path");
    let key = env::var_os("KAIROS_TEST_UPDATER_PUBLIC").expect("fixture public key path");
    let mut signature = package.clone();
    signature.push(".sig");
    (
        fs::read(package).unwrap(),
        fs::read_to_string(key).unwrap().trim().to_owned(),
        fs::read_to_string(signature).unwrap().trim().to_owned(),
    )
}

fn app_with_test_key(key: &str) -> tauri::App<MockRuntime> {
    let mut context = mock_context(noop_assets());
    context.package_info_mut().version = "0.0.0".parse().unwrap();
    context.config_mut().plugins.0.insert(
        "updater".to_owned(),
        json!({
            "pubkey": key, "endpoints": [ENDPOINT], "requireSignedVersion": true,
            "windows": { "installMode": "passive" }
        }),
    );
    mock_builder()
        .plugin(
            tauri_plugin_updater::Builder::new()
                .default_version_comparator(newer_stable_release)
                .build(),
        )
        .build(context)
        .unwrap()
}

fn metadata(version: &str, signature: &str) -> Value {
    let (target, artifact) = if cfg!(windows) {
        ("windows-x86_64", format!("Kairos_{VERSION}_x64-setup.exe"))
    } else {
        ("darwin-aarch64", "Kairos.app.tar.gz".to_owned())
    };
    json!({
        "version": version,
        "platforms": {
            (target): {
                "url": format!("https://github.com/YidanPan/Kairos/releases/download/v{VERSION}/{artifact}"),
                "signature": signature
            }
        }
    })
}

fn offline_candidate(app: &tauri::App<MockRuntime>, executable: &Path, signature: &str) -> Update {
    let builder = app
        .updater_builder()
        .executable_path(executable)
        .configure_client(|_| panic!("an offline acceptance test must not use the network"));
    #[cfg(windows)]
    let builder = builder
        .restart_after_install(false)
        .installer_arg(format!("/D={}", executable.parent().unwrap().display()));
    let updater = builder.build().unwrap();
    updater
        .restore_update(metadata(VERSION, signature))
        .unwrap()
        .unwrap()
}

#[test]
#[ignore = "requires a newly signed native updater artifact and its public key"]
fn verifies_native_artifact_and_rejects_changed_bytes() {
    let (mut bytes, key, signature) = native_package();
    let app = app_with_test_key(&key);
    let location = env::current_exe().unwrap();
    let updater = app
        .updater_builder()
        .executable_path(location)
        .build()
        .unwrap();
    let candidate = updater
        .restore_update(metadata(VERSION, &signature))
        .unwrap()
        .unwrap();
    candidate.verify(&bytes).unwrap();

    // An otherwise valid signature cannot authenticate another announced version.
    let next_major = semver::Version::parse(VERSION)
        .unwrap()
        .major
        .checked_add(1)
        .unwrap();
    let wrong_version = format!("{next_major}.0.0");
    let mismatched = updater
        .restore_update(metadata(&wrong_version, &signature))
        .unwrap()
        .unwrap();
    assert!(matches!(
        mismatched.verify(&bytes),
        Err(tauri_plugin_updater::Error::SignedVersionMismatch { .. })
    ));
    assert!(updater
        .restore_update(metadata("0.0.0", &signature))
        .unwrap()
        .is_none());
    bytes[0] ^= 1;
    assert!(candidate.verify(&bytes).is_err());
}

#[cfg(windows)]
#[test]
#[ignore = "runs an NSIS update only in a clean GitHub-hosted test profile"]
fn applies_windows_updater_to_hosted_fixture() {
    assert_eq!(env::var("GITHUB_ACTIONS").as_deref(), Ok("true"));
    assert_eq!(
        env::var("RUNNER_ENVIRONMENT").as_deref(),
        Ok("github-hosted")
    );
    let install = std::path::PathBuf::from(
        env::var_os("KAIROS_TEST_UPDATER_INSTALL_DIR").expect("install fixture directory"),
    );
    let product = install.canonicalize().unwrap();
    let scratch = product.parent().unwrap();
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("target/kairos-nsis")
        .canonicalize()
        .unwrap();
    assert_eq!(scratch.parent(), Some(root.as_path()));
    assert!(scratch
        .file_name()
        .unwrap()
        .to_string_lossy()
        .starts_with("test-"));
    assert_eq!(product.file_name().unwrap(), "product");
    let executable = install.join("kairos.exe");
    assert!(executable.is_file());
    let (bytes, key, signature) = native_package();
    let app = app_with_test_key(&key);
    let update = offline_candidate(&app, &executable, &signature);
    update.install(&bytes).unwrap();
    panic!("Windows updater was expected to hand off to NSIS and exit this test process");
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "requires a signed arm64 updater package; replaces only a disposable App bundle"]
fn replaces_macos_app_and_preserves_disposable_database() {
    let temp = tempfile::tempdir().unwrap();
    let bundle = temp.path().join("Kairos.app");
    let executable = bundle.join("Contents/MacOS/kairos");
    fs::create_dir_all(executable.parent().unwrap()).unwrap();
    fs::write(&executable, "previous installed version").unwrap();

    let data = temp.path().join("data");
    let db = crate::storage::open(&data).unwrap();
    db.execute_batch(include_str!("../../../tests/fixtures/updater-data.sql"))
        .unwrap();
    assert_eq!(crate::storage::version(&db).unwrap(), 8);
    drop(db);
    let db_path = data.join(crate::storage::FILE_NAME);
    let before = fs::read(&db_path).unwrap();

    let (mut bytes, key, signature) = native_package();
    let app = app_with_test_key(&key);
    let update = offline_candidate(&app, &executable, &signature);
    bytes[0] ^= 1;
    assert!(update.install(&bytes).is_err());
    assert_eq!(
        fs::read_to_string(&executable).unwrap(),
        "previous installed version"
    );
    assert_eq!(fs::read(&db_path).unwrap(), before);

    bytes[0] ^= 1;
    update.install(&bytes).unwrap();
    assert!(std::process::Command::new("/usr/bin/codesign")
        .args(["--verify", "--deep", "--strict"])
        .arg(&bundle)
        .status()
        .unwrap()
        .success());
    let output = std::process::Command::new(&executable)
        .arg("--sqlite-version")
        .output()
        .unwrap();
    assert!(output.status.success());
    assert_eq!(
        String::from_utf8_lossy(&output.stdout).trim(),
        rusqlite::version()
    );
    assert_eq!(fs::read(&db_path).unwrap(), before);
    assert_eq!(
        crate::storage::version(&crate::storage::open(&data).unwrap()).unwrap(),
        8
    );
}
