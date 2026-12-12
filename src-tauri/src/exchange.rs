use std::io::Write;
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;
use tempfile::NamedTempFile;

#[tauri::command]
pub async fn save_text(app: AppHandle, format: String, text: String) -> Result<bool, String> {
    if !matches!(format.as_str(), "md" | "csv" | "json" | "ics") {
        return Err("Unknown format.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let Some(dest) = app
            .dialog()
            .file()
            .set_file_name(format!("Kairos.{}", format))
            .add_filter("Kairos", &[&format])
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let dest = dest.into_path().map_err(|e| e.to_string())?;
        if dest.extension().and_then(|s| s.to_str()) != Some(format.as_str()) {
            return Err(format!("Choose a .{format} file."));
        }
        let mut temp = NamedTempFile::new_in(dest.parent().ok_or("Choose a folder.")?)
            .map_err(|e| e.to_string())?;
        temp.write_all(text.as_bytes()).map_err(|e| e.to_string())?;
        temp.as_file().sync_all().map_err(|e| e.to_string())?;
        temp.persist(dest).map_err(|e| e.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}
