//! The WebView2 side: answering requests from disk and keeping the startup content.

use super::{IS_DARK, REFRESH_CONTENT};
use crate::{
    App, content_file,
    routes::{HOSTS, Route, route},
    shell::{SITE, write_atomic},
};
use std::{
    cell::{Cell, RefCell},
    collections::HashSet,
    fs,
    rc::Rc,
    sync::Arc,
};
use tauri::{Builder, Url, WebviewWindow, Wry};
use webview2_com::{
    ExecuteScriptCompletedHandler, Microsoft::Web::WebView2::Win32::*,
    NavigationCompletedEventHandler, WebResourceRequestedEventHandler,
    WebResourceResponseReceivedEventHandler, WebResourceResponseViewGetContentCompletedHandler,
    take_pwstr,
};
use windows::{
    Win32::{
        Graphics::Dwm::{DWMWA_USE_IMMERSIVE_DARK_MODE, DwmSetWindowAttribute},
        System::Com::{ISequentialStream, IStream},
        UI::{
            Shell::{SHCreateMemStream, ShellExecuteW},
            WindowsAndMessaging::SW_SHOWNORMAL,
        },
    },
    core::{BOOL, HSTRING, Interface, PWSTR, w},
};

const MAX_CONTENT: usize = 16 * 1024 * 1024;

/// Reads a string that WebView2 hands out through a pointer.
fn read(get: impl FnOnce(*mut PWSTR) -> windows::core::Result<()>) -> windows::core::Result<String> {
    let mut value = PWSTR::null();
    get(&mut value)?;
    Ok(take_pwstr(value))
}

/// Nothing to add: requests are answered at the site's own addresses.
pub fn register(builder: Builder<Wry>) -> Builder<Wry> {
    builder
}

/// Puts the handlers in place, then opens `url`.
pub fn attach(window: &WebviewWindow, state: Arc<App>, url: Url) -> tauri::Result<()> {
    let themed = window.clone();
    window.with_webview(move |platform| unsafe {
        let open = || -> windows::core::Result<()> {
            let core = platform.controller().CoreWebView2()?;
            // If a handler can't be added the site still works, straight from the network.
            let _ = answer_requests(&core, platform.environment(), state.clone());
            let _ = keep_content(&core, state.clone());

            let mut token = 0;
            core.add_NavigationCompleted(
                &NavigationCompletedEventHandler::create(Box::new(move |_, _| {
                    remember_theme(&themed, state.clone());
                    Ok(())
                })),
                &mut token,
            )?;
            core.Navigate(&HSTRING::from(url.as_str()))
        };
        let _ = open();
    })
}

unsafe fn answer_requests(
    core: &ICoreWebView2,
    environment: ICoreWebView2Environment,
    state: Arc<App>,
) -> windows::core::Result<()> {
    unsafe {
        // Narrow filters: every match is a trip through this process.
        let mut filters = vec![(
            "https://fonts.googleapis.com/css2*".to_owned(),
            COREWEBVIEW2_WEB_RESOURCE_CONTEXT_STYLESHEET,
        )];
        for host in HOSTS {
            filters.extend([
                (format!("https://{host}/*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT),
                (format!("https://{host}/bundle.js"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT),
                (
                    format!("https://{host}/api/cms/content*"),
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH,
                ),
            ]);
        }
        for (filter, context) in filters {
            #[allow(deprecated)]
            core.AddWebResourceRequestedFilter(&HSTRING::from(filter), context)?;
        }

        // Content already given to the page on screen: asking again means it wants the live one.
        let given = RefCell::new(HashSet::new());
        let refreshing = Rc::new(Cell::new(false));

        let mut token = 0;
        core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |core, args| {
                let (Some(core), Some(args)) = (core, args) else { return Ok(()) };
                let request = args.Request()?;
                let url = read(|p| request.Uri(p))?;
                let method = read(|p| request.Method(p))?;
                let mut context = COREWEBVIEW2_WEB_RESOURCE_CONTEXT::default();
                args.ResourceContext(&mut context)?;
                let is_document = context == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT;

                let reply = |kind: &str, body: &[u8]| -> windows::core::Result<()> {
                    let stream = SHCreateMemStream(Some(body));
                    let response = environment.CreateWebResourceResponse(
                        stream.as_ref(),
                        200,
                        w!("OK"),
                        &HSTRING::from(format!("Content-Type: {kind}\r\nCache-Control: no-store")),
                    )?;
                    args.SetResponse(&response)
                };

                match route(&method, &url, is_document) {
                    Route::Page => {
                        given.borrow_mut().clear();
                        refreshing.set(false);
                        state.shell.with(&format!("{SITE}/"), reply).unwrap_or(Ok(()))
                    }
                    Route::Bundle => {
                        state.shell.with(&format!("{SITE}/bundle.js"), reply).unwrap_or(Ok(()))
                    }
                    Route::Fonts => state.shell.with(&url, reply).unwrap_or(Ok(())),
                    Route::Content(host, kind) => {
                        if !given.borrow_mut().insert(kind) {
                            return Ok(());
                        }
                        let Ok(body) = fs::read(content_file(&state, host, kind)) else {
                            return Ok(());
                        };
                        reply("application/json; charset=utf-8", &body)?;
                        if !refreshing.replace(true) {
                            core.ExecuteScript(&HSTRING::from(REFRESH_CONTENT), None)?;
                        }
                        Ok(())
                    }
                    Route::Network => Ok(()),
                }
            })),
            &mut token,
        )
    }
}

/// Saves the startup content as the page receives it, for the next launch.
unsafe fn keep_content(core: &ICoreWebView2, state: Arc<App>) -> windows::core::Result<()> {
    unsafe {
        let mut token = 0;
        core.cast::<ICoreWebView2_2>()?.add_WebResourceResponseReceived(
            &WebResourceResponseReceivedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let request = args.Request()?;
                let url = read(|p| request.Uri(p))?;
                let method = read(|p| request.Method(p))?;
                let Route::Content(host, kind) = route(&method, &url, false) else {
                    return Ok(());
                };
                let response = args.Response()?;
                let mut status = 0;
                response.StatusCode(&mut status)?;
                if status != 200 {
                    return Ok(());
                }
                let file = content_file(&state, host, kind);
                response.GetContent(&WebResourceResponseViewGetContentCompletedHandler::create(
                    Box::new(move |result, stream| {
                        result?;
                        let Some(body) = stream.and_then(|s| read_stream(&s)) else { return Ok(()) };
                        let is_json = serde_json::from_slice::<serde_json::Value>(&body).is_ok();
                        if is_json && fs::read(&file).ok().as_deref() != Some(&body[..]) {
                            let _ = write_atomic(&file, &body);
                        }
                        Ok(())
                    }),
                ))
            })),
            &mut token,
        )
    }
}

fn read_stream(stream: &IStream) -> Option<Vec<u8>> {
    let stream: ISequentialStream = stream.cast().ok()?;
    let mut body = Vec::new();
    let mut chunk = [0u8; 16 * 1024];
    loop {
        let mut count = 0;
        unsafe { stream.Read(chunk.as_mut_ptr().cast(), chunk.len() as u32, Some(&mut count)) }
            .ok()
            .ok()?;
        if count == 0 {
            return Some(body);
        }
        body.extend_from_slice(&chunk[..count as usize]);
        if body.len() > MAX_CONTENT {
            return None;
        }
    }
}

/// Notes the site's colour mode, for the title bar and the next launch.
pub fn remember_theme(window: &WebviewWindow, state: Arc<App>) {
    let themed = window.clone();
    let _ = window.with_webview(move |platform| unsafe {
        let Ok(core) = platform.controller().CoreWebView2() else { return };
        let _ = core.ExecuteScript(
            &HSTRING::from(IS_DARK),
            &ExecuteScriptCompletedHandler::create(Box::new(move |_, result| {
                let dark = match result.as_str() {
                    "true" => true,
                    "false" => false,
                    _ => return Ok(()),
                };
                color_title_bar(&themed, dark);
                state.remember_dark(dark);
                Ok(())
            })),
        );
    });
}

/// Matches the title bar to the site. Tauri's `set_theme` would also force the page into that mode,
/// and the site has to keep following Windows until a mode is chosen in its settings.
pub fn color_title_bar(window: &WebviewWindow, dark: bool) {
    let Ok(hwnd) = window.hwnd() else { return };
    let dark = BOOL::from(dark);
    let _ = unsafe {
        DwmSetWindowAttribute(
            hwnd,
            DWMWA_USE_IMMERSIVE_DARK_MODE,
            (&raw const dark).cast(),
            size_of::<BOOL>() as u32,
        )
    };
}

/// Opens a link in the default browser. Only web and mail links: anything else could start a program.
pub fn open_in_browser(url: &Url) {
    if matches!(url.scheme(), "https" | "http" | "mailto") {
        unsafe {
            ShellExecuteW(None, w!("open"), &HSTRING::from(url.as_str()), None, None, SW_SHOWNORMAL)
        };
    }
}
