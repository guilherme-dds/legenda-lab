fn main() {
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
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("failed to prepare the app");
}
