fn main() {
    // Listing the commands makes each one need a permission in capabilities/.
    let commands = tauri_build::AppManifest::new().commands(&[
        "list_fonts",
        "read_font",
        "pick_video",
        "save_file",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("failed to prepare the app");
}
