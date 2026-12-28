use std::{env, fs, path::PathBuf};
use tauri::ipc::Response;

/// Where Windows keeps the fonts installed for the current user only.
fn folder() -> Option<PathBuf> {
    Some(PathBuf::from(env::var_os("LOCALAPPDATA")?).join("Microsoft/Windows/Fonts"))
}

fn is_font(name: &str) -> bool {
    let name = name.to_lowercase();
    name.ends_with(".otf") || name.ends_with(".ttf")
}

#[tauri::command(async)]
pub fn list_fonts() -> Vec<String> {
    let Some(entries) = folder().and_then(|folder| fs::read_dir(folder).ok()) else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter_map(|entry| entry.file_name().into_string().ok())
        .filter(|name| is_font(name))
        .collect()
}

/// Reads only names from the listing, so a crafted path cannot leave the folder.
#[tauri::command(async)]
pub fn read_font(name: String) -> Result<Response, String> {
    if !list_fonts().contains(&name) {
        return Err("unknown font".into());
    }
    let path = folder().ok_or("no font folder")?.join(name);
    fs::read(path)
        .map(Response::new)
        .map_err(|error| error.to_string())
}
