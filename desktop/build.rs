fn main() {
    // Commands the site may call; tauri.conf.json allows them for the admin address only
    const COMMANDS: &[&str] = &[
        "set_schedule",
        "hide_capture",
        "open_page",
        "save_file",
        "take_usage",
        "usage_saved",
        "set_usage_rules",
        "forget_usage",
    ];
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).unwrap()
}
