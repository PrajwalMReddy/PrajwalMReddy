//! Desktop app of prajwalmreddy.com.
//!
//! The window shows the real site at its real address, so sign-in, notes and every other feature
//! are the site's own. What makes it fast: the site's code comes from disk (shell.rs), and the
//! startup content is shown from the last visit, then refreshed in place.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(not(any(windows, target_os = "linux")))]
compile_error!("The desktop app runs on Windows and Linux.");

mod backups;
mod native;
mod routes;
#[cfg(windows)]
mod save;
mod shell;
mod startup;
mod updates;
mod usage;
mod webview;

use serde::{Deserialize, Serialize};
use shell::{SITE, Shell};
use std::{
    fs,
    path::PathBuf,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicUsize, Ordering},
    },
    thread,
    time::{Duration, Instant},
};
use tauri::{
    AppHandle, Manager, RunEvent, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    webview::{Color, NewWindowResponse},
};
use tauri_plugin_window_state::{AppHandleExt, StateFlags};

/// How long a window stays open before returning to it checks for a new version again.
const CHECK_EVERY: Duration = Duration::from_secs(10 * 60);

/// What is remembered of the main window. Not whether it was hidden: it opens when asked for.
const WINDOW_STATE: StateFlags = StateFlags::all().difference(StateFlags::VISIBLE);

/// Runs before the site's code. The app keeps the site's files itself, so the service worker
/// would only be a second, slower copy. `__used` tells whether a reload could interrupt anything.
const INIT_SCRIPT: &str = r#"
if (window === window.top) {
    if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => {});
    for (const type of ['keydown', 'pointerdown', 'wheel'])
        addEventListener(type, () => { window.__used = true; }, { capture: true, passive: true, once: true });
    if (location.host === 'admin.prajwalmreddy.com' && window.__TAURI_INTERNALS__) {
        // Tauri first tries a local network address, for which the engine would ask permission.
        // Refusing that makes it use the engine's own message channel, which needs none.
        const { fetch } = window;
        window.fetch = function (input) {
            const isCall = /^(http:\/\/ipc\.localhost|ipc:)/.test(typeof input === 'string' ? input : input?.url);
            return isCall ? Promise.reject(new TypeError('uses messages')) : fetch.apply(this, arguments);
        };
        // For src/utils/desktop.js: what this version of the app can do
        window.__DESKTOP__ = { functions: ['set_schedule', 'hide_capture', 'open_page', 'save_file',
            'take_usage', 'usage_saved', 'set_usage_rules', 'forget_usage',
            'backup_status', 'choose_backup_folder', 'stop_backups', 'write_backup', 'show_notice'] };
        // Files the site makes (backups, PDFs, recordings) are saved by clicking a blob: link with a
        // name. Ask where to put them, and leave the click to the engine if that is not possible.
        const { click } = HTMLAnchorElement.prototype;
        const save = async (link) => {
            const name = link.download;
            const copy = link.cloneNode();
            try {
                const file = await (await fetch(link.href)).blob();
                const url = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
                const data = url.slice(url.indexOf(',') + 1);
                await window.__TAURI_INTERNALS__.invoke('save_file', { name, data });
            } catch { click.call(copy); }
        };
        const isFile = (link) => link.hasAttribute('download') && link.href.startsWith('blob:');
        HTMLAnchorElement.prototype.click = function () { isFile(this) ? save(this) : click.call(this); };
        const { dispatchEvent } = EventTarget.prototype;
        HTMLAnchorElement.prototype.dispatchEvent = function (event) {
            if (event.type !== 'click' || !isFile(this)) return dispatchEvent.call(this, event);
            save(this);
            return true;
        };
        addEventListener('click', (event) => {
            const link = event.isTrusted && event.target.closest?.('a[download]');
            if (link && isFile(link)) { event.preventDefault(); save(link); }
        }, true);
    }
}
"#;

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default)]
struct Saved {
    /// The page that was open last.
    url: Option<String>,
    /// The site's colour mode, so the window opens in the right colour.
    dark: Option<bool>,
    /// The newest version of the app that a notification was shown for.
    announced: Option<String>,
    /// The app is restarting into an update the user asked for, so its window opens again even if
    /// it was first started hidden.
    reopen: bool,
}

pub struct App {
    dir: PathBuf,
    shell: Shell,
    saved: Mutex<Saved>,
    /// When the last check started; none if it failed. Starts at launch, which has its own check.
    checked: Mutex<Option<Instant>>,
    windows: AtomicUsize,
    schedule: Mutex<native::Schedule>,
    /// There is a tray icon to come back from, so closing the window only hides it.
    tray: AtomicBool,
    /// A newer version of the app, waiting to be installed.
    update: Mutex<Option<updates::Ready>>,
    /// Screen time not saved on the site yet.
    usage: Mutex<usage::Usage>,
    backups: Mutex<backups::Backups>,
    /// Held while the main window is being made, so that there is only ever one.
    opening: Mutex<()>,
}

impl App {
    fn load(dir: PathBuf) -> Self {
        let _ = fs::create_dir_all(dir.join("content"));
        let saved = fs::read(dir.join("state.json"))
            .ok()
            .and_then(|raw| serde_json::from_slice(&raw).ok())
            .unwrap_or_default();
        Self {
            shell: Shell::load(&dir),
            saved: Mutex::new(saved),
            checked: Mutex::new(Some(Instant::now())),
            windows: AtomicUsize::new(0),
            schedule: Mutex::new(native::load_schedule(&dir)),
            tray: AtomicBool::new(false),
            update: Mutex::new(None),
            usage: Mutex::new(usage::load(&dir)),
            backups: Mutex::new(backups::load(&dir)),
            opening: Mutex::new(()),
            dir,
        }
    }

    fn save(&self, change: impl FnOnce(&mut Saved)) {
        let mut saved = self.saved.lock().unwrap();
        change(&mut saved);
        if let Ok(raw) = serde_json::to_vec(&*saved) {
            let _ = shell::write_atomic(&self.dir.join("state.json"), &raw);
        }
    }

    fn remember_dark(&self, dark: bool) {
        if self.saved.lock().unwrap().dark != Some(dark) {
            self.save(|saved| saved.dark = Some(dark));
        }
    }
}

/// Startup content of the last visit. Each address keeps its own: signed in on admin, the content
/// includes unlisted items, which the public address must not show.
fn content_file(state: &App, host: &str, kind: &str) -> PathBuf {
    state.dir.join("content").join(format!("{host} {kind}.json"))
}

fn main() {
    webview::register(tauri::Builder::default())
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            // For a shortcut set up in the system's own settings, where the app can't add one
            if args.iter().any(|arg| arg == "--capture") {
                native::toggle_capture(app);
            } else if !args.iter().any(|arg| arg == startup::HIDDEN) {
                native::show_main(app);
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            native::set_schedule,
            native::hide_capture,
            native::open_page,
            native::save_file,
            native::show_notice,
            usage::take_usage,
            usage::usage_saved,
            usage::set_usage_rules,
            usage::forget_usage,
            backups::backup_status,
            backups::choose_backup_folder,
            backups::stop_backups,
            backups::write_backup
        ])
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(WINDOW_STATE)
                .with_filter(|label| label == "main")
                .build(),
        )
        .setup(|app| {
            let state = Arc::new(App::load(app.path().app_local_data_dir()?));
            app.manage(state.clone());
            let reopen = state.saved.lock().unwrap().reopen;
            if reopen {
                state.save(|saved| saved.reopen = false);
            }
            // The window is then only made when asked for, which keeps signing in quick
            let hidden = !reopen && std::env::args().any(|arg| arg == startup::HIDDEN);
            if !hidden {
                open_main(app.handle(), false)?;
            }
            native::setup(app.handle());
            if hidden {
                startup::wait_for_tray(app.handle());
            }
            #[cfg(windows)]
            {
                startup::register(app.handle());
                save::setup(app.handle());
            }
            check_for_update(app.handle(), true);
            updates::start(app.handle());
            usage::start(app.handle());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("the app could not start")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                usage::save(app);
            }
        });
}

/// The window that remembers its place and page.
fn open_main(app: &AppHandle, minimized: bool) -> tauri::Result<()> {
    let last = app.state::<Arc<App>>().saved.lock().unwrap().url.clone();
    let url = last
        .and_then(|url| Url::parse(&url).ok())
        .filter(routes::is_site)
        .unwrap_or_else(|| Url::parse(SITE).expect("a fixed address"));
    let window = open_window(app, url, Some("main"))?;
    if minimized {
        window.minimize()?;
    }
    Ok(())
}

/// Without a label it is one more window. The quick capture box is small, and stays hidden until called.
fn open_window(app: &AppHandle, url: Url, label: Option<&str>) -> tauri::Result<WebviewWindow> {
    let state = app.state::<Arc<App>>().inner().clone();
    let is_capture = label == Some(native::CAPTURE);
    let label = match label {
        Some(label) => label.to_owned(),
        None => format!("window-{}", state.windows.fetch_add(1, Ordering::Relaxed)),
    };
    let dark = state.saved.lock().unwrap().dark;

    // The window starts empty: the request handler has to be in place before the site loads.
    let started = AtomicBool::new(false);
    let opener = app.clone();
    let mut builder =
        WebviewWindowBuilder::new(app, label, WebviewUrl::External("about:blank".parse().unwrap()))
            .title("Prajwal Reddy")
            .inner_size(1280.0, 840.0)
            .min_inner_size(380.0, 500.0)
            .visible(false)
            .zoom_hotkeys_enabled(true)
            // Lets the site take dropped files itself
            .disable_drag_drop_handler()
            .initialization_script(INIT_SCRIPT)
            .on_document_title_changed(|window, title| {
                let _ = window.set_title(&title);
            })
            .on_navigation(move |url| {
                if routes::is_site(url) {
                    started.store(true, Ordering::Relaxed);
                    return true;
                }
                // Files the site makes itself, such as a backup or a voice note, being saved
                if url.scheme() == "blob" {
                    return true;
                }
                if url.scheme() == "about" {
                    return !started.load(Ordering::Relaxed);
                }
                webview::open_in_browser(url);
                false
            })
            .on_new_window(move |url, _| {
                if routes::is_site(&url) {
                    // Building a window inside this callback would deadlock WebView2.
                    let app = opener.clone();
                    thread::spawn(move || open_window(&app, url, None));
                } else {
                    webview::open_in_browser(&url);
                }
                NewWindowResponse::Deny
            });
    if is_capture {
        builder = builder
            .inner_size(480.0, 250.0)
            .min_inner_size(320.0, 200.0)
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .center();
    }
    if let Some(dark) = dark {
        builder = builder.background_color(if dark {
            Color(0x11, 0x20, 0x1F, 0xFF)
        } else {
            Color(0xF5, 0xF1, 0xE6, 0xFF)
        });
    }
    let window = builder.build()?;
    if let Some(dark) = dark {
        webview::color_title_bar(&window, dark);
    }
    if !is_capture {
        window.show()?;
    }

    webview::attach(&window, state.clone(), url)?;

    let (events_window, app) = (window.clone(), app.clone());
    window.on_window_event(move |event| match event {
        // Clicking elsewhere puts the box away; what was typed is still there next time.
        WindowEvent::Focused(false) if is_capture => {
            let _ = events_window.hide();
        }
        WindowEvent::CloseRequested { api, .. } if is_capture => {
            api.prevent_close();
            let _ = events_window.hide();
        }
        WindowEvent::CloseRequested { api, .. } => {
            if events_window.label() == "main" && native::has_tray(&app) {
                api.prevent_close();
                let _ = events_window.hide();
            }
            remember_url(&events_window, &state);
        }
        // The capture box stays behind, so without a tray the app has to be ended with its last window
        WindowEvent::Destroyed if !is_capture => {
            let is_other = |label: &String| label != events_window.label() && label != native::CAPTURE;
            if !app.webview_windows().keys().any(is_other) && !native::has_tray(&app) {
                app.exit(0);
            }
        }
        WindowEvent::Focused(true) => check_for_update(&app, false),
        WindowEvent::Focused(false) => {
            webview::remember_theme(&events_window, state.clone());
            // A reminder or countdown may just have been changed here
            native::sync(&app);
        }
        _ => {}
    });
    Ok(window)
}

/// The page to open next time.
fn remember_url(window: &WebviewWindow, state: &App) {
    if let Ok(url) = window.url() {
        if routes::is_site(&url) && !url.path().starts_with("/api") {
            state.save(|saved| saved.url = Some(url.into()));
        }
    }
}

/// An update ends the app without closing its windows, so keep the page and window size first.
fn remember_page(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        remember_url(&window, &app.state::<Arc<App>>());
    }
    let _ = app.save_window_state(WINDOW_STATE);
    usage::save(app);
}

/// Gets the site's newest code in the background. At launch, windows nobody has touched yet
/// reload into it; otherwise it is there from the next load on, as in a browser.
fn check_for_update(app: &AppHandle, launching: bool) {
    let state = app.state::<Arc<App>>().inner().clone();
    {
        let mut checked = state.checked.lock().unwrap();
        if !launching && checked.is_some_and(|at| at.elapsed() < CHECK_EVERY) {
            return;
        }
        *checked = Some(Instant::now());
    }
    let app = app.clone();
    thread::spawn(move || {
        let result = state.shell.refresh();
        // Windows keeps the content as the pages receive it; WebKitGTK can't pass it on.
        #[cfg(target_os = "linux")]
        if result.is_ok() {
            for kind in routes::CONTENT_TYPES {
                let _ = shell::save_content(&content_file(&state, routes::PUBLIC, kind), kind);
            }
        }
        match result {
            Ok(true) if launching => {
                for window in app.webview_windows().values() {
                    let _ = window.eval("if (!window.__used) location.reload()");
                }
            }
            Ok(_) => {}
            // Offline: try again the next time the window is used.
            Err(_) => *state.checked.lock().unwrap() = None,
        }
    });
}
