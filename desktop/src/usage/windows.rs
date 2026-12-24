//! What is in front on Windows. The website comes from the browser's address bar, through
//! UI Automation, the interface screen readers use.

use super::{Front, IDLE_AFTER, is_private, site_of};
use std::{collections::HashMap, path::Path, time::{Duration, Instant}};
use windows::{
    Win32::{
        Foundation::{CloseHandle, HWND, LPARAM, MAX_PATH},
        Storage::FileSystem::{GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW},
        System::{
            Com::{CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx},
            Power::{CallNtPowerInformation, SystemExecutionState},
            SystemInformation::{GetLocalTime, GetTickCount},
            Threading::{OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW},
        },
        UI::{
            Accessibility::{
                CUIAutomation, IUIAutomation, IUIAutomationElement, IUIAutomationTreeWalker, IUIAutomationValuePattern,
                UIA_ComboBoxControlTypeId, UIA_DocumentControlTypeId, UIA_EditControlTypeId, UIA_MenuControlTypeId,
                UIA_PaneControlTypeId, UIA_ValuePatternId,
            },
            Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO},
            WindowsAndMessaging::{EnumChildWindows, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId},
        },
    },
    core::{BOOL, HSTRING, PWSTR, w},
};

const BROWSERS: [&str; 10] =
    ["chrome", "msedge", "firefox", "brave", "opera", "vivaldi", "arc", "zen", "librewolf", "chromium"];
/// Lock screen and sign-in: nobody is using an app.
const NOBODY: [&str; 3] = ["lockapp", "logonui", "scrnsave"];
/// The address bar is read again when the window's title changes, and after this long.
const READ_AGAIN: Duration = Duration::from_secs(30);
/// Parts of a browser window to look through for its address bar.
const MAX_PARTS: usize = 400;
/// The power state's flag for "keep the display on", which players set while a video runs.
const DISPLAY_NEEDED: u32 = 2;

pub fn supported() -> bool {
    true
}

pub struct Watcher {
    automation: Option<IUIAutomation>,
    /// Names of apps by their file.
    names: HashMap<String, String>,
    page: Option<Page>,
}

/// The last website read, and what it was read from.
struct Page {
    window: isize,
    title: String,
    site: Option<String>,
    at: Instant,
}

impl Watcher {
    pub fn new() -> Self {
        // SAFETY: this thread uses COM only through this object
        let automation = unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER).ok()
        };
        Self { automation, names: HashMap::new(), page: None }
    }

    pub fn look(&mut self) -> Option<Front> {
        if idle_for() >= IDLE_AFTER && !display_needed() {
            return None;
        }
        // SAFETY: no conditions; an empty handle is checked
        let window = unsafe { GetForegroundWindow() };
        if window.is_invalid() {
            return None;
        }
        let file = app_file(window)?;
        let app = Path::new(&file).file_stem()?.to_string_lossy().to_lowercase();
        if NOBODY.contains(&app.as_str()) {
            return None;
        }
        let site = if BROWSERS.contains(&app.as_str()) { self.site(window) } else { None };
        let name = self
            .names
            .entry(file)
            .or_insert_with_key(|file| description(file).unwrap_or_else(|| app.clone()))
            .clone();
        Some(Front { app, name, site })
    }

    fn site(&mut self, window: HWND) -> Option<String> {
        let title = title_of(window);
        if let Some(page) = &self.page {
            if page.window == window.0 as isize && page.title == title && page.at.elapsed() < READ_AGAIN {
                return page.site.clone();
            }
        }
        let site = if is_private(&title) { None } else { self.read_address(window) };
        self.page = Some(Page { window: window.0 as isize, title, site: site.clone(), at: Instant::now() });
        site
    }

    /// Looks through the browser's own controls, never into the page.
    fn read_address(&self, window: HWND) -> Option<String> {
        let automation = self.automation.as_ref()?;
        // SAFETY: COM calls on objects this thread made
        unsafe {
            let root = automation.ElementFromHandle(window).ok()?;
            if root.CurrentName().is_ok_and(|name| is_private(&name.to_string())) {
                return None;
            }
            let walker = automation.ControlViewWalker().ok()?;
            let mut seen = 0;
            find_address(&walker, &root, &mut seen)
        }
    }
}

unsafe fn find_address(walker: &IUIAutomationTreeWalker, parent: &IUIAutomationElement, seen: &mut usize) -> Option<String> {
    // SAFETY: as in read_address
    unsafe {
        let mut next = walker.GetFirstChildElement(parent).ok();
        while let Some(part) = next {
            *seen += 1;
            if *seen > MAX_PARTS {
                return None;
            }
            let kind = part.CurrentControlType().unwrap_or_default();
            // Chrome says "(Incognito)" only here, not in the window's title
            if kind == UIA_PaneControlTypeId && part.CurrentName().is_ok_and(|name| is_private(&name.to_string())) {
                *seen = MAX_PARTS;
                return None;
            }
            if kind == UIA_EditControlTypeId || kind == UIA_ComboBoxControlTypeId {
                let value = part
                    .GetCurrentPatternAs::<IUIAutomationValuePattern>(UIA_ValuePatternId)
                    .and_then(|pattern| pattern.CurrentValue());
                if let Some(site) = value.ok().and_then(|value| site_of(&value.to_string())) {
                    return Some(site);
                }
            }
            if kind != UIA_DocumentControlTypeId && kind != UIA_MenuControlTypeId {
                if let Some(site) = find_address(walker, &part, seen) {
                    return Some(site);
                }
            }
            next = walker.GetNextSiblingElement(&part).ok();
        }
        None
    }
}

fn idle_for() -> Duration {
    let mut info = LASTINPUTINFO { cbSize: size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    // SAFETY: the struct and its size are right
    unsafe {
        if !GetLastInputInfo(&mut info).as_bool() {
            return Duration::ZERO;
        }
        Duration::from_millis(GetTickCount().wrapping_sub(info.dwTime).into())
    }
}

fn display_needed() -> bool {
    let mut state = 0u32;
    // SAFETY: this level writes one u32
    let result = unsafe {
        CallNtPowerInformation(SystemExecutionState, None, 0, Some((&raw mut state).cast()), size_of::<u32>() as u32)
    };
    result.is_ok() && state & DISPLAY_NEEDED != 0
}

fn title_of(window: HWND) -> String {
    let mut text = [0u16; 512];
    // SAFETY: the buffer's length is passed along with it
    let length = unsafe { GetWindowTextW(window, &mut text) };
    String::from_utf16_lossy(&text[..length.max(0) as usize])
}

fn process_of(window: HWND) -> u32 {
    let mut process = 0;
    // SAFETY: writes one u32
    unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };
    process
}

fn file_of(process: u32) -> Option<String> {
    let mut path = [0u16; MAX_PATH as usize * 2];
    let mut length = path.len() as u32;
    // SAFETY: the handle is closed again; the length is that of the buffer
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process).ok()?;
        let result = QueryFullProcessImageNameW(handle, PROCESS_NAME_WIN32, PWSTR(path.as_mut_ptr()), &mut length);
        let _ = CloseHandle(handle);
        result.ok()?;
    }
    Some(String::from_utf16_lossy(&path[..length as usize]))
}

/// Store apps show inside a window of ApplicationFrameHost; the app itself owns a child of it.
fn app_file(window: HWND) -> Option<String> {
    let process = process_of(window);
    let file = file_of(process)?;
    if !file.to_lowercase().ends_with("applicationframehost.exe") {
        return Some(file);
    }
    unsafe extern "system" fn other_process(child: HWND, found: LPARAM) -> BOOL {
        // SAFETY: `found` is the pair below, alive for the whole call
        let found = unsafe { &mut *(found.0 as *mut (u32, u32)) };
        found.1 = process_of(child);
        BOOL::from(found.1 == found.0)
    }
    let mut found = (process, process);
    // SAFETY: the callback only runs during this call
    let _ = unsafe { EnumChildWindows(Some(window), Some(other_process), LPARAM(&raw mut found as isize)) };
    if found.1 == process { None } else { file_of(found.1) }
}

/// The name an app gives itself, such as "Google Chrome".
fn description(file: &str) -> Option<String> {
    let file = HSTRING::from(file);
    // SAFETY: sizes come from Windows, and the pointers are used only while `data` is alive
    unsafe {
        let size = GetFileVersionInfoSizeW(&file, None);
        if size == 0 {
            return None;
        }
        let mut data = vec![0u8; size as usize];
        GetFileVersionInfoW(&file, None, size, data.as_mut_ptr().cast()).ok()?;
        let (mut found, mut length) = (std::ptr::null_mut(), 0u32);
        if !VerQueryValueW(data.as_ptr().cast(), w!("\\VarFileInfo\\Translation"), &mut found, &mut length).as_bool() || length < 4 {
            return None;
        }
        let language = std::slice::from_raw_parts(found as *const u16, 2);
        let path = HSTRING::from(format!("\\StringFileInfo\\{:04x}{:04x}\\FileDescription", language[0], language[1]));
        if !VerQueryValueW(data.as_ptr().cast(), &path, &mut found, &mut length).as_bool() || length < 2 {
            return None;
        }
        let text = String::from_utf16_lossy(std::slice::from_raw_parts(found as *const u16, length as usize - 1));
        let text = text.trim_matches(['\0', ' ']).to_owned();
        (!text.is_empty()).then_some(text)
    }
}

/// The day (YYYY-MM-DD) and hour on this computer's clock.
pub fn local_time() -> (String, u32) {
    // SAFETY: no conditions
    let now = unsafe { GetLocalTime() };
    (format!("{:04}-{:02}-{:02}", now.wYear, now.wMonth, now.wDay), now.wHour.into())
}

pub fn computer_name() -> String {
    std::env::var("COMPUTERNAME").unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "needs a desktop with a window in front"]
    fn sees_what_is_in_front() {
        assert!(Watcher::new().look().is_some_and(|front| !front.name.is_empty()));
    }

    /// Reads a browser window that is already open: its handle comes in WINDOW.
    #[test]
    #[ignore = "needs a browser window"]
    fn reads_the_address_bar() {
        let window = std::env::var("WINDOW").unwrap().parse::<isize>().unwrap();
        let window = HWND(window as *mut _);
        let mut watcher = Watcher::new();
        let start = Instant::now();
        let site = watcher.site(window);
        let took = start.elapsed();
        let file = app_file(window).unwrap();
        println!("SITE {site:?} NAME {:?} TOOK {took:?} IDLE {:?}", description(&file), idle_for());
    }
}
