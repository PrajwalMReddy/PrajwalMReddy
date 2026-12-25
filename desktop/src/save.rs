//! Saves what the user is looking at: selected text to a note, or else the page open in the
//! browser to the Library. Windows only, like reading a browser's address (usage/windows.rs).
//! The capture page does the saving, because it is what is signed in.

use crate::{native, routes::ADMIN, usage};
use serde::Serialize;
use std::thread;
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// With all three keys, because every program keeps its own shortcuts while this one is taken.
const SHORTCUT: &str = "Ctrl+Alt+Shift+S";

#[derive(Default, Serialize)]
pub struct Seen {
    /// From a private window nothing is read.
    pub private: bool,
    pub text: Option<String>,
    pub url: Option<String>,
    pub title: Option<String>,
}

pub fn setup(app: &AppHandle) {
    let _ = app.global_shortcut().on_shortcut(SHORTCUT, |app, _, event| {
        if event.state != ShortcutState::Pressed {
            return;
        }
        let app = app.clone();
        // Its own thread: reading another program can take a while
        thread::spawn(move || hand_over(&app, usage::look_closely()));
    });
}

fn hand_over(app: &AppHandle, seen: Seen) {
    let Some(window) = app.get_webview_window(native::CAPTURE) else { return };
    let is_admin = window.url().is_ok_and(|url| url.host_str() == Some(ADMIN));
    if let (true, Ok(seen)) = (is_admin, serde_json::to_string(&seen)) {
        let _ = window.eval(format!("window.dispatchEvent(new CustomEvent('desktop-save', {{ detail: {seen} }}))"));
    }
}
