use semver::Version;
use serde::Serialize;
use std::time::Duration;
use tauri::{async_runtime::Mutex, ipc::Channel, AppHandle, State};
use tauri_plugin_updater::RemoteRelease;
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct Session(Mutex<Option<Pending>>);

struct Pending {
    update: Update,
    bytes: Option<Vec<u8>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    current_version: String,
    version: String,
    body: Option<String>,
}

#[derive(Serialize)]
#[serde(tag = "event", content = "data", rename_all_fields = "camelCase")]
pub enum Progress {
    Started { content_length: Option<u64> },
    Progress { chunk_length: usize },
    Finished,
}

#[tauri::command]
pub async fn check_for_update(
    app: AppHandle,
    state: State<'_, Session>,
) -> Result<Option<Offer>, String> {
    let mut pending = state.0.lock().await;
    *pending = None;
    let update = app
        .updater_builder()
        // Tauri checks the manifest endpoint's scheme. Restrict the HTTP client as well,
        // including artifact URLs and redirects encountered during download.
        .configure_client(|client| client.https_only(true))
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|error| error.to_string())?
        .check()
        .await
        .map_err(|error| error.to_string())?;
    Ok(update.map(|update| {
        let offer = Offer {
            current_version: update.current_version.clone(),
            version: update.version.clone(),
            body: update.body.clone(),
        };
        *pending = Some(Pending {
            update,
            bytes: None,
        });
        offer
    }))
}

#[tauri::command]
pub async fn discard_update(state: State<'_, Session>) -> Result<(), String> {
    *state.0.lock().await = None;
    Ok(())
}

#[tauri::command]
pub async fn download_update(
    state: State<'_, Session>,
    on_event: Channel<Progress>,
) -> Result<(), String> {
    let mut pending = state.0.lock().await;
    let candidate = pending.as_mut().ok_or("Check for updates first.")?;
    candidate.bytes = None;
    candidate.update.timeout = Some(Duration::from_secs(300));
    let mut started = false;
    candidate.bytes = Some(
        candidate
            .update
            .download(
                |chunk_length, content_length| {
                    if !started {
                        started = true;
                        let _ = on_event.send(Progress::Started { content_length });
                    }
                    let _ = on_event.send(Progress::Progress { chunk_length });
                },
                || {
                    let _ = on_event.send(Progress::Finished);
                },
            )
            .await
            .map_err(|error| error.to_string())?,
    );
    Ok(())
}

#[tauri::command]
pub async fn install_update(state: State<'_, Session>) -> Result<(), String> {
    let candidate = state
        .0
        .lock()
        .await
        .take()
        .ok_or("Check for updates first.")?;
    let bytes = candidate
        .bytes
        .ok_or("Download and verify the update first.")?;
    tauri::async_runtime::spawn_blocking(move || candidate.update.install(bytes))
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())
}

pub fn newer_stable_release(current: Version, update: RemoteRelease) -> bool {
    update.version.pre.is_empty() && update.version.cmp_precedence(&current).is_gt()
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::{engine::general_purpose::STANDARD, Engine};
    use minisign_verify::{PublicKey, Signature};
    use serde_json::json;

    fn manifest(version: &str) -> serde_json::Value {
        json!({
            "version": version,
            "platforms": {
                "windows-x86_64": { "url": "https://github.com/YidanPan/Kairos/releases/download/v1.0.1/Kairos_1.0.1_x64-setup.exe", "signature": "fixture" },
                "darwin-aarch64": { "url": "https://github.com/YidanPan/Kairos/releases/download/v1.0.1/Kairos.app.tar.gz", "signature": "fixture" }
            }
        })
    }

    #[test]
    fn offers_only_newer_stable_releases() {
        for (version, expected) in [
            ("1.0.1", true),
            ("1.1.0", true),
            ("1.0.0", false),
            ("1.0.0+rebuild", false),
            ("0.9.9", false),
            ("1.1.0-beta.1", false),
        ] {
            let release = serde_json::from_value(manifest(version)).unwrap();
            assert_eq!(
                newer_stable_release(Version::new(1, 0, 0), release),
                expected
            );
        }
    }

    #[test]
    fn parses_expected_platforms_and_rejects_malformed_metadata() {
        let release: RemoteRelease = serde_json::from_value(manifest("1.0.1")).unwrap();
        assert!(release.notes.is_none());
        for target in ["windows-x86_64", "darwin-aarch64"] {
            assert_eq!(release.download_url(target).unwrap().scheme(), "https");
            assert_eq!(release.signature(target).unwrap(), "fixture");
        }
        assert!(release.download_url("darwin-x86_64").is_err());
        assert!(serde_json::from_value::<RemoteRelease>(manifest("unknown")).is_err());
        let mut missing = manifest("1.0.1");
        missing["platforms"]["windows-x86_64"]
            .as_object_mut()
            .unwrap()
            .remove("signature");
        assert!(serde_json::from_value::<RemoteRelease>(missing).is_err());
    }

    #[test]
    #[ignore = "requires a newly signed native updater artifact and its public key"]
    fn verifies_native_artifact_and_rejects_changed_bytes() {
        let artifact = std::env::var_os("KAIROS_TEST_UPDATER_ARTIFACT").expect("artifact path");
        let public = std::env::var_os("KAIROS_TEST_UPDATER_PUBLIC").expect("public key path");
        let sig = format!("{}.sig", artifact.to_string_lossy());
        let decode = |path: &std::path::Path| {
            let encoded = std::fs::read_to_string(path).unwrap();
            String::from_utf8(STANDARD.decode(encoded.trim()).unwrap()).unwrap()
        };
        let key = PublicKey::decode(&decode(std::path::Path::new(&public))).unwrap();
        let signature = Signature::decode(&decode(std::path::Path::new(&sig))).unwrap();
        let mut bytes = std::fs::read(artifact).unwrap();
        key.verify(&bytes, &signature, false).unwrap();
        let embedded = signature
            .trusted_comment()
            .split('\t')
            .find_map(|field| field.strip_prefix("version:"));
        assert_eq!(embedded, Some(env!("CARGO_PKG_VERSION")));
        bytes[0] ^= 1;
        assert!(key.verify(&bytes, &signature, false).is_err());
    }
}
