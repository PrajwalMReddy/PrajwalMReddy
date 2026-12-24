//! The WebKitGTK side. This engine has no way to answer https requests, so the first page of each
//! window is given to it whole, under its real address: the site's address, sign-in and links all
//! work as usual, while the code comes from the app through the `shell:` scheme. Loads after that
//! (a reload, or moving between www and admin) are normal ones from the site.

use super::{IS_DARK, REFRESH_CONTENT};
use crate::{
    App, content_file,
    routes::{CONTENT_TYPES, PUBLIC, Route, route},
    shell::SITE,
};
use std::{fs, process::Command, sync::Arc, thread};
use tauri::{Builder, Manager, Url, WebviewWindow, Wry, http::Response};
use javascriptcore::ValueExt;
use webkit2gtk::{
    GeolocationPermissionRequest, LoadEvent, PermissionRequestExt, SettingsExt,
    UserMediaPermissionRequest, UserMediaPermissionRequestExt, WebView, WebViewExt, gio,
    glib::prelude::*,
};

const BUNDLE_TAG: &str = "src=\"/bundle.js\"";

/// Serves the saved bundle and font stylesheet to the page.
pub fn register(builder: Builder<Wry>) -> Builder<Wry> {
    builder.register_uri_scheme_protocol("shell", |context, request| {
        let state = context.app_handle().state::<Arc<App>>();
        let reply = |kind: &str, body: &[u8]| {
            Response::builder().header("Content-Type", kind).body(body.to_vec()).unwrap()
        };
        let found = match request.uri().path() {
            "/bundle.js" => state.shell.with(&format!("{SITE}/bundle.js"), reply),
            "/fonts.css" => state.shell.fonts(reply),
            _ => None,
        };
        found.unwrap_or_else(|| Response::builder().status(404).body(Vec::new()).unwrap())
    })
}

pub fn attach(window: &WebviewWindow, state: Arc<App>, url: Url) -> tauri::Result<()> {
    let themed = window.clone();
    window.with_webview(move |platform| {
        let view = platform.inner();
        if let Some(settings) = WebViewExt::settings(&view) {
            settings.set_enable_media_stream(true);
        }
        // Voice notes and the dashboard's location. Only the site opens in this window, and it
        // asks for either only when its button is pressed.
        view.connect_permission_request(|view, request| {
            let from_site = view
                .uri()
                .and_then(|uri| Url::parse(&uri).ok())
                .is_some_and(|url| crate::routes::is_site(&url));
            let wanted = request.is::<GeolocationPermissionRequest>()
                || request
                    .downcast_ref::<UserMediaPermissionRequest>()
                    .is_some_and(|media| media.is_for_audio_device() && !media.is_for_video_device());
            if from_site && wanted { request.allow() } else { request.deny() }
            true
        });
        let theme_state = state.clone();
        view.connect_load_changed(move |_, event| {
            if event == LoadEvent::Finished {
                remember_theme(&themed, theme_state.clone());
            }
        });
        match first_page(&state, &url) {
            // Not load_html: that leaves the page out of the history, so Back can't return to it.
            Some(html) => view.load_alternate_html(&html, url.as_str(), Some(url.as_str())),
            None => view.load_uri(url.as_str()),
        }
    })
}

/// The saved page, pointed at the saved files and carrying the content of the last visit.
fn first_page(state: &App, url: &Url) -> Option<String> {
    if route("GET", url.as_str(), true) != Route::Page {
        return None;
    }
    let html = state.shell.with(&format!("{SITE}/"), |_, body| String::from_utf8(body.to_vec()))?.ok()?;
    if !html.contains(BUNDLE_TAG) {
        return None;
    }
    let mut html = html.replace(BUNDLE_TAG, "src=\"shell://localhost/bundle.js\"");
    if let Some(fonts) = state.shell.fonts_url() {
        html = html.replace(&fonts.replace('&', "&amp;"), &fonts);
        html = html.replace(&fonts, "shell://localhost/fonts.css");
    }
    // Admin keeps no saved content here: it can include unlisted items, and its pages don't show it.
    if url.host_str() == Some(PUBLIC) {
        let saved: serde_json::Map<_, _> = CONTENT_TYPES
            .iter()
            .filter_map(|kind| {
                let raw = fs::read(content_file(state, PUBLIC, kind)).ok()?;
                Some((kind.to_string(), serde_json::from_slice(&raw).ok()?))
            })
            .collect();
        if saved.len() == CONTENT_TYPES.len() {
            // "<" is escaped so that no text in the content can end the script
            let saved = serde_json::to_string(&saved).ok()?.replace('<', "\\u003c");
            let script = SAVED_CONTENT.replace("REFRESH", REFRESH_CONTENT).replace("SAVED", &saved);
            html = html.replacen("<head>", &format!("<head><script>{script}</script>"), 1);
        }
    }
    Some(html)
}

/// Answers the page's first request for each kind of content from the last visit. Like the
/// Windows side, only requests with _t: the CMS editor's never match (see routes.rs).
const SAVED_CONTENT: &str = r#"(() => {
    const live = window.fetch, saved = SAVED;
    let refreshing = false;
    window.fetch = function (input, init) {
        const kind = typeof input === 'string' && !init && /^\/api\/cms\/content\?type=(\w+)&_t=/.exec(input)?.[1];
        if (!kind || !Object.hasOwn(saved, kind)) return live.apply(this, arguments);
        const body = JSON.stringify(saved[kind]);
        delete saved[kind];
        if (!refreshing) {
            refreshing = true;
            setTimeout(() => { REFRESH });
        }
        return Promise.resolve(new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    };
})();"#;

/// Notes the site's colour mode, for the next launch.
pub fn remember_theme(window: &WebviewWindow, state: Arc<App>) {
    let _ = window.with_webview(move |platform| {
        let view: WebView = platform.inner();
        view.evaluate_javascript(IS_DARK, None, None, gio::Cancellable::NONE, move |result| {
            if let Ok(value) = result {
                if value.is_boolean() {
                    state.remember_dark(value.to_boolean());
                }
            }
        });
    });
}

/// GTK draws the title bar in the desktop's own colours. Forcing it would also force the page's
/// colour mode, which has to keep following the desktop.
pub fn color_title_bar(_: &WebviewWindow, _: bool) {}

/// Opens a link in the default browser. Only web and mail links: anything else could start a program.
pub fn open_in_browser(url: &Url) {
    if matches!(url.scheme(), "https" | "http" | "mailto") {
        let url = url.to_string();
        thread::spawn(move || Command::new("xdg-open").arg(url).status());
    }
}
