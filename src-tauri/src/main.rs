// Without this, Windows opens a console next to the window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod files;
mod fonts;
mod opened;
mod projects;
mod videos;

use tauri::{Manager, RunEvent};
use tauri_plugin_window_state::StateFlags;

fn main() {
    let remembered = StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED;
    tauri::Builder::default()
        // First, so a second start ends before it does anything.
        .plugin(tauri_plugin_single_instance::init(opened::on_second_start))
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(remembered)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .manage(files::CurrentSave::default())
        .manage(opened::Opened::from_start())
        .setup(|app| {
            // It starts hidden, so nobody sees it jump to where it was the last time.
            if let Some(window) = app.get_webview_window("main") {
                window.show()?;
            }
            Ok(())
        })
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
            opened::take_opened_project,
        ])
        .build(tauri::generate_context!())
        .expect("failed to start the app")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                // Removes the unfinished file of a save that was interrupted.
                let _ = files::cancel_save(app.state());
            }
        });
}
