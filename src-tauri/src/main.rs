// Without this, Windows opens a console next to the window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod files;
mod fonts;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            fonts::list_fonts,
            fonts::read_font,
            files::pick_video,
            files::save_file,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start the app");
}
