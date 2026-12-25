//! Starts the app when the user signs in, with only its tray icon showing.
//! On Linux the package does this with a file in /etc/xdg/autostart (linux/autostart.desktop).
//! Turning it off in the system's own settings holds: neither system keeps that choice in what
//! the app or its package writes.

use crate::{App, native, open_main};
use std::{sync::Arc, thread, time::Duration};
use tauri::{AppHandle, Manager};

/// What the system starts the app with at sign-in.
pub const HIDDEN: &str = "--hidden";
/// The tray can come up later than the app.
const TRAY_WAIT: u32 = 20;

/// Written at every launch, so that it follows the app to another folder. Whether Windows acts on it
/// is kept elsewhere (Explorer\StartupApproved). The uninstaller removes the value by this name.
#[cfg(windows)]
pub fn register(app: &AppHandle) {
    use windows::{
        Win32::System::Registry::{HKEY_CURRENT_USER, REG_SZ, RegSetKeyValueW},
        core::{HSTRING, w},
    };
    // Not a build made while developing
    if cfg!(debug_assertions) {
        return;
    }
    let (Some(name), Ok(exe)) = (&app.config().product_name, std::env::current_exe()) else { return };
    let command: Vec<u16> = format!("\"{}\" {HIDDEN}\0", exe.display()).encode_utf16().collect();
    // SAFETY: the length is that of the text, in bytes, with its ending zero
    let _ = unsafe {
        RegSetKeyValueW(
            HKEY_CURRENT_USER,
            w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run"),
            &HSTRING::from(name),
            REG_SZ.0,
            Some(command.as_ptr().cast()),
            size_of_val(command.as_slice()) as u32,
        )
    };
}

/// After a hidden start: without a tray there would be no way back to the app, so its window
/// then opens minimized instead.
pub fn wait_for_tray(app: &AppHandle) {
    let app = app.clone();
    thread::spawn(move || {
        for _ in 0..TRAY_WAIT {
            if native::has_tray(&app) {
                return;
            }
            thread::sleep(Duration::from_secs(1));
            native::refresh_tray(&app);
        }
        let state = app.state::<Arc<App>>().inner().clone();
        let _opening = state.opening.lock().unwrap();
        if app.get_webview_window("main").is_none() {
            let _ = open_main(&app, true);
        }
    });
}
