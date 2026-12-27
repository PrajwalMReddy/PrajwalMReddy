//! What the desktop app does beyond showing the site: tray, quick capture, notifications, saving
//! files where the user chooses. The site decides what to notify about (src/utils/desktop.js).

use crate::{App, backups, open_main, open_window, routes::ADMIN, updates};
use base64::{Engine, prelude::BASE64_STANDARD};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    sync::{Arc, atomic::Ordering, mpsc},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, Url, WebviewWindow,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub const CAPTURE: &str = "capture";
const CAPTURE_SHORTCUT: &str = "Ctrl+Shift+Space";
/// How often the site is asked again what to notify about.
const SYNC_EVERY: Duration = Duration::from_secs(5 * 60);
/// Late by more than this (the computer was off), an announcement is dropped.
const LATE_MS: u64 = 12 * 60 * 60 * 1000;
/// The capture window waits, so that it never slows the main one down.
const CAPTURE_DELAY: Duration = Duration::from_secs(3);

#[derive(Clone, Serialize, Deserialize)]
pub struct Item {
    key: String,
    at: u64,
    title: String,
    body: String,
    path: String,
}

/// Kept on disk, so countdowns also ring before the site has loaded or while offline.
#[derive(Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Schedule {
    items: Vec<Item>,
    /// What was already announced, with its time: (key, at).
    shown: Vec<(String, u64)>,
    pub kannada: bool,
}

impl Schedule {
    /// Takes out what is due now. Each key comes out once.
    fn due(&mut self, now: u64) -> Vec<Item> {
        let shown = &self.shown;
        let due: Vec<Item> = self
            .items
            .iter()
            .filter(|i| i.at <= now && now - i.at < LATE_MS && !shown.iter().any(|s| s.0 == i.key))
            .cloned()
            .collect();
        self.shown.extend(due.iter().map(|i| (i.key.clone(), i.at)));
        self.shown.retain(|(_, at)| now.saturating_sub(*at) < 2 * LATE_MS);
        due
    }
}

/// The tray menu, in the site's two languages.
fn labels(kannada: bool) -> [&'static str; 3] {
    if kannada {
        ["ತೆರೆಯಿರಿ", "ಕೂಡಲೇ ಬರೆದಿಡಿ", "ಮುಚ್ಚಿ"]
    } else {
        ["Open", "Quick capture", "Quit"]
    }
}

fn update_label(version: &str, kannada: bool) -> String {
    if kannada {
        format!("ಆವೃತ್ತಿ {} ಹಾಕಿ", kannada_digits(version))
    } else {
        format!("Update to {version}")
    }
}

pub fn kannada_digits(text: &str) -> String {
    let digit = |c: char| c.to_digit(10).and_then(|n| char::from_u32('೦' as u32 + n)).unwrap_or(c);
    text.chars().map(digit).collect()
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64
}

fn save_schedule(state: &App, schedule: &Schedule) {
    if let Ok(raw) = serde_json::to_vec(schedule) {
        let _ = crate::shell::write_atomic(&state.dir.join("schedule.json"), &raw);
    }
}

pub fn load_schedule(dir: &std::path::Path) -> Schedule {
    fs::read(dir.join("schedule.json"))
        .ok()
        .and_then(|raw| serde_json::from_slice(&raw).ok())
        .unwrap_or_default()
}

pub fn setup(app: &AppHandle) {
    let state = app.state::<Arc<App>>().inner().clone();
    let kannada = state.schedule.lock().unwrap().kannada;
    // Without a tray (some Linux desktops) closing the window has to end the app.
    state.tray.store(build_tray(app, kannada).is_ok(), Ordering::Relaxed);

    // Taken by another program, or not allowed (Wayland): the tray and --capture still work.
    let _ = app.global_shortcut().on_shortcut(CAPTURE_SHORTCUT, |app, _, event| {
        if event.state == ShortcutState::Pressed {
            toggle_capture(app);
        }
    });

    let app = app.clone();
    thread::spawn(move || {
        thread::sleep(CAPTURE_DELAY);
        let _ = capture_window(&app);
        let mut waited = Duration::ZERO;
        loop {
            let (due, next) = {
                let mut schedule = state.schedule.lock().unwrap();
                let now = now_ms();
                let due = schedule.due(now);
                if !due.is_empty() {
                    save_schedule(&state, &schedule);
                }
                let next = schedule.items.iter().filter(|i| i.at > now).map(|i| i.at - now).min();
                (due, next)
            };
            for item in due {
                notify(&app, &item.title, &item.body, move |app| open_path(app, &item.path));
            }
            // Short steps, because a sleeping computer's clock jumps
            let step = Duration::from_millis(next.unwrap_or(u64::MAX).clamp(50, 10_000));
            thread::sleep(step);
            waited += step;
            if waited >= SYNC_EVERY {
                waited = Duration::ZERO;
                sync(&app);
                backups::check(&app);
            }
        }
    });
}

/// Asks the capture page to look again at reminders and countdowns.
pub fn sync(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(CAPTURE) {
        let _ = window.eval("window.dispatchEvent(new Event('desktop-sync'))");
    }
}

fn build_tray(app: &AppHandle, kannada: bool) -> tauri::Result<()> {
    let menu = tray_menu(app, kannada)?;
    if let Some(tray) = app.tray_by_id("main") {
        return tray.set_menu(Some(menu));
    }
    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Prajwal Reddy")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main(app),
            "capture" => toggle_capture(app),
            "update" => updates::install(app, true),
            "quit" => updates::quit(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app).map(|_| ())
}

/// Shows a newly downloaded version in the menu. Also makes the tray icon if that failed before.
pub fn refresh_tray(app: &AppHandle) {
    let state = app.state::<Arc<App>>();
    let kannada = state.schedule.lock().unwrap().kannada;
    if build_tray(app, kannada).is_ok() {
        state.tray.store(true, Ordering::Relaxed);
    }
}

/// There is a tray icon to come back from. Asked each time, because on Linux the tray belongs to
/// the desktop and may start later, or not exist.
pub fn has_tray(app: &AppHandle) -> bool {
    app.state::<Arc<App>>().tray.load(Ordering::Relaxed) && desktop_has_tray()
}

#[cfg(windows)]
fn desktop_has_tray() -> bool {
    true
}

/// The current kind of tray announces itself on the session bus, the old kind on the X11 screen.
#[cfg(target_os = "linux")]
fn desktop_has_tray() -> bool {
    let current = || {
        let bus = zbus::blocking::Connection::session().ok()?;
        let name = "org.kde.StatusNotifierWatcher";
        let bus_itself = Some("org.freedesktop.DBus");
        let reply = bus
            .call_method(bus_itself, "/org/freedesktop/DBus", bus_itself, "NameHasOwner", &(name,))
            .ok()?;
        reply.body().deserialize::<bool>().ok()
    };
    let old = || {
        use x11rb::protocol::xproto::ConnectionExt;
        let (screen, number) = x11rb::connect(None).ok()?;
        let name = format!("_NET_SYSTEM_TRAY_S{number}");
        let atom = screen.intern_atom(false, name.as_bytes()).ok()?.reply().ok()?.atom;
        Some(screen.get_selection_owner(atom).ok()?.reply().ok()?.owner != x11rb::NONE)
    };
    current() == Some(true) || old() == Some(true)
}

fn tray_menu(app: &AppHandle, kannada: bool) -> tauri::Result<Menu<tauri::Wry>> {
    let [open, capture, quit] = labels(kannada);
    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "open", open, true, None::<&str>)?,
            &MenuItem::with_id(app, "capture", capture, true, Some(CAPTURE_SHORTCUT))?,
        ],
    )?;
    if let Some(version) = updates::ready_version(&app.state::<Arc<App>>()) {
        menu.append(&MenuItem::with_id(app, "update", update_label(&version, kannada), true, None::<&str>)?)?;
    }
    menu.append(&MenuItem::with_id(app, "quit", quit, true, None::<&str>)?)?;
    Ok(menu)
}

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        return show(&window);
    }
    // The app was started hidden
    let app = app.clone();
    thread::spawn(move || {
        let state = app.state::<Arc<App>>().inner().clone();
        let _opening = state.opening.lock().unwrap();
        match app.get_webview_window("main") {
            Some(window) => show(&window),
            None => {
                let _ = open_main(&app, false);
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_focus();
                }
            }
        }
    });
}

fn show(window: &WebviewWindow) {
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
}

fn capture_window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(window) = app.get_webview_window(CAPTURE) {
        return Ok(window);
    }
    let url = admin_url("/desktop").expect("a fixed address");
    open_window(app, url, Some(CAPTURE))
}

pub fn toggle_capture(app: &AppHandle) {
    let app = app.clone();
    // Its own thread: making a window inside an event handler deadlocks on Windows
    thread::spawn(move || {
        let Ok(window) = capture_window(&app) else { return };
        if window.is_visible().unwrap_or(false) {
            let _ = window.hide();
        } else {
            let _ = window.center();
            show(&window);
        }
    });
}

/// Opens a page of the admin address. In a window of its own, so that nothing half-written in
/// the main one is lost, unless the main one already shows it or only the sign-in page.
pub fn open_path(app: &AppHandle, path: &str) {
    let Some(url) = admin_url(path) else { return };
    if let Some(main) = app.get_webview_window("main") {
        let current = main.url().ok();
        if current.as_ref() == Some(&url) {
            return show(&main);
        }
        if url.path() == "/login" || current.is_some_and(|c| c.host_str() == Some(ADMIN) && c.path() == "/login") {
            let _ = main.navigate(url);
            return show(&main);
        }
    }
    let app = app.clone();
    thread::spawn(move || {
        if let Ok(window) = open_window(&app, url, None) {
            let _ = window.set_focus();
        }
    });
}

/// Only a plain path: anything that would leave the admin address is refused.
fn admin_url(path: &str) -> Option<Url> {
    let url = Url::parse(&format!("https://{ADMIN}")).ok()?.join(path).ok()?;
    (path.starts_with('/') && url.scheme() == "https" && url.host_str() == Some(ADMIN)).then_some(url)
}

#[cfg(windows)]
pub fn notify(app: &AppHandle, title: &str, body: &str, clicked: impl Fn(&AppHandle) + Send + 'static) {
    use tauri_winrt_notification::Toast;
    // Windows shows notifications only for installed programs; the installer registers this id.
    let id = if cfg!(debug_assertions) || std::env::var_os("DESKTOP_TEST_TOAST").is_some() {
        Toast::POWERSHELL_APP_ID
    } else {
        &app.config().identifier
    };
    let handle = app.clone();
    let _ = Toast::new(id)
        .title(title)
        .text1(body)
        .on_activated(move |_| {
            clicked(&handle);
            Ok(())
        })
        .show();
}

#[cfg(target_os = "linux")]
pub fn notify(app: &AppHandle, title: &str, body: &str, clicked: impl Fn(&AppHandle) + Send + 'static) {
    let (app, title, body) = (app.clone(), title.to_owned(), body.to_owned());
    thread::spawn(move || {
        let shown = notify_rust::Notification::new()
            .appname("Prajwal Reddy")
            .icon("prajwal-reddy")
            .summary(&title)
            .body(&body)
            .action("default", "default")
            .show();
        if let Ok(shown) = shown {
            shown.wait_for_action(|action| {
                if action == "default" {
                    clicked(&app);
                }
            });
        }
    });
}

#[tauri::command]
pub fn set_schedule(app: AppHandle, items: Vec<Item>, language: String) {
    let state = app.state::<Arc<App>>();
    let kannada = language == "kn";
    let changed = {
        let mut schedule = state.schedule.lock().unwrap();
        schedule.items = items;
        let changed = std::mem::replace(&mut schedule.kannada, kannada) != kannada;
        save_schedule(&state, &schedule);
        changed
    };
    if changed {
        let _ = build_tray(&app, kannada);
    }
}

#[tauri::command]
pub fn hide_capture(app: AppHandle) {
    if let Some(window) = app.get_webview_window(CAPTURE) {
        let _ = window.hide();
    }
}

/// Makes the box as tall as its page needs, within the screen. Both are in the page's own pixels, which
/// its zoom changes, so the width says how large one is.
#[tauri::command]
pub fn fit_capture(app: AppHandle, width: f64, height: f64) -> tauri::Result<()> {
    let Some(window) = app.get_webview_window(CAPTURE) else { return Ok(()) };
    let size = window.inner_size()?;
    let Some(screen) = window.current_monitor()? else { return Ok(()) };
    let (area_top, area) = (screen.work_area().position.y, screen.work_area().size.height);
    let Some(height) = fitted_height(size.width, width, height, area) else { return Ok(()) };
    window.set_size(PhysicalSize::new(size.width, height))?;
    // It grows downwards, and moves up only where it would leave the screen
    let place = window.outer_position()?;
    let lowest = area_top + (area - height) as i32;
    if place.y > lowest {
        window.set_position(PhysicalPosition::new(place.x, lowest))?;
    }
    Ok(())
}

fn fitted_height(window_width: u32, width: f64, height: f64, area: u32) -> Option<u32> {
    let fitted = (height * f64::from(window_width) / width).ceil();
    (width > 0.0 && fitted.is_finite() && fitted > 0.0).then(|| (fitted as u32).min(area))
}

#[tauri::command]
pub fn open_page(app: AppHandle, path: String) {
    open_path(&app, &path);
}

/// A notification in the site's own words. Clicking it opens `path`.
#[tauri::command]
pub fn show_notice(app: AppHandle, title: String, body: String, path: String) {
    notify(&app, &title, &body, move |app| open_path(app, &path));
}

/// Asks where to save a file the site made (`data` is base64), then writes it. False when cancelled.
#[tauri::command]
pub async fn save_file(window: WebviewWindow, name: String, data: String) -> Result<bool, String> {
    let bytes = BASE64_STANDARD.decode(data).map_err(|e| e.to_string())?;
    let name = file_name(&name);
    let mut dialog = window.dialog().file().set_parent(&window).set_file_name(&name);
    if let Some((_, extension)) = name.rsplit_once('.') {
        dialog = dialog.add_filter(extension.to_uppercase(), &[extension]);
    }
    if let Ok(downloads) = window.app_handle().path().download_dir() {
        dialog = dialog.set_directory(downloads);
    }
    let (send, receive) = mpsc::channel();
    dialog.save_file(move |path| {
        let _ = send.send(path);
    });
    let path = tauri::async_runtime::spawn_blocking(move || receive.recv().ok().flatten())
        .await
        .map_err(|e| e.to_string())?;
    let Some(path) = path.and_then(|p| p.into_path().ok()) else { return Ok(false) };
    fs::write(path, bytes).map_err(|e| e.to_string())?;
    Ok(true)
}

/// The suggested name, without anything that could name a folder.
fn file_name(name: &str) -> String {
    let clean: String = name
        .chars()
        .map(|c| if c.is_control() || "/\\:*?\"<>|".contains(c) { '_' } else { c })
        .collect();
    clean.trim_matches([' ', '.']).to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(key: &str, at: u64) -> Item {
        Item { key: key.into(), at, title: "t".into(), body: "b".into(), path: "/".into() }
    }

    #[test]
    fn each_item_is_announced_once_and_on_time() {
        let now = 10 * LATE_MS;
        let mut schedule = Schedule {
            items: vec![item("due", now - 5), item("later", now + 5), item("old", now - LATE_MS)],
            ..Default::default()
        };
        let keys = |items: Vec<Item>| items.into_iter().map(|i| i.key).collect::<Vec<_>>();
        assert_eq!(keys(schedule.due(now)), ["due"]);
        assert!(schedule.due(now).is_empty());
        // The site sends the same list again
        schedule.items = vec![item("due", now - 5), item("later", now + 5)];
        assert_eq!(keys(schedule.due(now + 5)), ["later"]);
    }

    #[test]
    fn capture_box_fits_its_page() {
        assert_eq!(fitted_height(700, 560.0, 400.0, 1000), Some(500)); // a screen at 125%
        assert_eq!(fitted_height(560, 560.0, 1400.0, 1000), Some(1000));
        assert_eq!(fitted_height(560, 0.0, 400.0, 1000), None);
        assert_eq!(fitted_height(560, 560.0, -1.0, 1000), None);
    }

    #[test]
    fn pages_stay_on_the_admin_address() {
        assert_eq!(admin_url("/notes/a-f544cc").unwrap().as_str(), "https://admin.prajwalmreddy.com/notes/a-f544cc");
        for path in ["//evil.com/", "/\\evil.com", "https://evil.com", "notes", "javascript:1"] {
            assert!(admin_url(path).is_none(), "{path}");
        }
    }

    #[test]
    fn file_names_cannot_leave_the_folder() {
        assert_eq!(file_name("ಟಿಪ್ಪಣಿ 1.pdf"), "ಟಿಪ್ಪಣಿ 1.pdf");
        assert_eq!(file_name("../..\\evil.exe"), "_.._evil.exe");
    }
}
