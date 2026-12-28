use percent_encoding::percent_decode_str;
use std::fs;
use tauri::{ipc::InvokeBody, ipc::Request, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

/// Asks for a video and lets the page read that file, and no other, from where it is.
#[tauri::command(async)]
pub fn pick_video(window: WebviewWindow) -> Result<Option<String>, String> {
    let picked = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("Vídeo", &["mp4", "mov", "mkv", "webm"])
        .blocking_pick_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|error| error.to_string())?;
    window
        .asset_protocol_scope()
        .allow_file(&path)
        .map_err(|error| error.to_string())?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

/// Asks where to save and writes there. Tells whether the file was saved.
///
/// The page never names a path, so it cannot write anywhere the user did not choose.
#[tauri::command(async)]
pub fn save_file(window: WebviewWindow, request: Request<'_>) -> Result<bool, String> {
    let InvokeBody::Raw(content) = request.body() else {
        return Err("expected the bytes of the file".into());
    };
    let name = request
        .headers()
        .get("name")
        .and_then(|name| name.to_str().ok())
        .ok_or("missing file name")?;
    let name = percent_decode_str(name).decode_utf8_lossy();
    let chosen = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(name)
        .blocking_save_file();
    let Some(chosen) = chosen else {
        return Ok(false);
    };
    let path = chosen.into_path().map_err(|error| error.to_string())?;
    fs::write(path, content).map_err(|error| error.to_string())?;
    Ok(true)
}
