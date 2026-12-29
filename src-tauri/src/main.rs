// Without this, Windows opens a console next to the window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod files;
mod fonts;
mod projects;
mod videos;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(files::CurrentSave::default())
        .invoke_handler(tauri::generate_handler![
            fonts::list_fonts,
            fonts::read_font,
            files::start_save,
            files::write_save,
            files::finish_save,
            files::cancel_save,
            videos::pick_video,
            videos::open_video,
            videos::reopen_video,
            projects::list_projects,
            projects::read_project,
            projects::create_project,
            projects::save_project,
            projects::rename_project,
            projects::delete_project,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start the app");
}
