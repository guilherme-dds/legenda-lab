fn main() {
    // Without this, a new icon would only show after a clean build.
    println!("cargo:rerun-if-changed=icons");
    // Listing the commands makes each one need a permission in capabilities/.
    let commands = tauri_build::AppManifest::new().commands(&[
        "list_fonts",
        "read_font",
        "start_save",
        "write_save",
        "finish_save",
        "cancel_save",
        "pick_video",
        "open_video",
        "reopen_video",
        "list_projects",
        "read_project",
        "create_project",
        "save_project",
        "rename_project",
        "delete_project",
        "take_opened_project",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("failed to prepare the app");
}
