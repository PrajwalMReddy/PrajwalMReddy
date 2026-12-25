//! What is in front on Windows. The website comes from the browser's address bar, through
//! UI Automation, the interface screen readers use.

use super::{Front, IDLE_AFTER, is_private, site_of};
use crate::save::Seen;
use std::{collections::HashMap, path::Path, thread, time::{Duration, Instant}};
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
                CUIAutomation, IUIAutomation, IUIAutomationElement, IUIAutomationTextPattern, IUIAutomationTreeWalker,
                IUIAutomationValuePattern,
                UIA_ComboBoxControlTypeId, UIA_DocumentControlTypeId, UIA_EditControlTypeId, UIA_MenuControlTypeId,
                UIA_PaneControlTypeId, UIA_TextPatternId, UIA_ValuePatternId,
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
/// The longest selected text that is saved, in characters.
const MAX_TEXT: i32 = 100_000;
/// How far around the focus to look for selected text.
const MAX_AROUND: usize = 30;
const PAGE_WAIT: Duration = Duration::from_secs(2);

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
        let address = if is_private(&title) { None } else { self.search(window).address };
        let site = address.and_then(|address| site_of(&address));
        self.page = Some(Page { window: window.0 as isize, title, site: site.clone(), at: Instant::now() });
        site
    }

    /// Looks through the browser's own controls, never into the page.
    fn search(&self, window: HWND) -> Search {
        let mut search = Search::default();
        // SAFETY: COM calls on objects this thread made
        let _ = unsafe {
            (|| {
                let automation = self.automation.as_ref()?;
                let root = automation.ElementFromHandle(window).ok()?;
                search.private = root.CurrentName().is_ok_and(|name| is_private(&name.to_string()));
                let walker = automation.ControlViewWalker().ok()?;
                search.look_in(&walker, &root);
                Some(())
            })()
        };
        search
    }

    /// The page open in a browser. Browsers prepare it only once asked, so this waits a little.
    fn page(&self, window: HWND, site: &str) -> Option<IUIAutomationElement> {
        // SAFETY: as in search
        unsafe {
            let automation = self.automation.as_ref()?;
            let walker = automation.ControlViewWalker().ok()?;
            let start = Instant::now();
            loop {
                let root = automation.ElementFromHandle(window).ok()?;
                let page = find_page(&walker, &root, site, &mut 0);
                if page.is_some() || start.elapsed() >= PAGE_WAIT {
                    return page;
                }
                thread::sleep(Duration::from_millis(100));
            }
        }
    }

    /// Text selected in what has the keyboard, or around it.
    fn selected_text(&self) -> Option<String> {
        // SAFETY: as in search
        unsafe {
            let automation = self.automation.as_ref()?;
            let walker = automation.ControlViewWalker().ok()?;
            let mut part = automation.GetFocusedElement().ok()?;
            if part.CurrentIsPassword().is_ok_and(|is| is.as_bool()) {
                return None;
            }
            for _ in 0..MAX_AROUND {
                if let Some(text) = selection_of(&part) {
                    return Some(text);
                }
                part = walker.GetParentElement(&part).ok()?;
            }
            None
        }
    }
}

/// What the user is looking at, read only when they ask to save it.
pub fn look_closely() -> Seen {
    // SAFETY: no conditions; an empty handle is checked
    let window = unsafe { GetForegroundWindow() };
    if window.is_invalid() {
        return Seen::default();
    }
    look_closely_at(window)
}

fn look_closely_at(window: HWND) -> Seen {
    let watcher = Watcher::new();
    let app = app_file(window).and_then(|file| Some(Path::new(&file).file_stem()?.to_string_lossy().to_lowercase()));
    let mut seen = Seen::default();
    if app.is_some_and(|app| BROWSERS.contains(&app.as_str())) {
        let search = watcher.search(window);
        if search.private || is_private(&title_of(window)) {
            return Seen { private: true, ..seen };
        }
        if let Some(address) = search.address {
            let page = site_of(&address).and_then(|site| watcher.page(window, &site));
            // The page has the exact address; the address bar may leave out how it starts
            // SAFETY: as in search
            unsafe {
                seen.url = page.as_ref().and_then(|page| value_of(page)).or(Some(address));
                seen.title = page.as_ref().and_then(|page| page.CurrentName().ok()).map(|name| name.to_string());
                seen.text = page.as_ref().and_then(|page| selection_of(page));
            }
        }
    }
    // Selected in the address bar, it is the page that is meant
    let is_address = |text: &String| {
        !text.contains(char::is_whitespace) && seen.url.is_some() && site_of(text) == seen.url.as_deref().and_then(site_of)
    };
    seen.text = seen.text.take().or_else(|| watcher.selected_text().filter(|text| !is_address(text)));
    seen
}

#[derive(Default)]
struct Search {
    parts: usize,
    private: bool,
    address: Option<String>,
}

impl Search {
    unsafe fn look_in(&mut self, walker: &IUIAutomationTreeWalker, parent: &IUIAutomationElement) {
        // SAFETY: as in Watcher::search
        unsafe {
            let mut next = walker.GetFirstChildElement(parent).ok();
            while let Some(part) = next {
                self.parts += 1;
                if self.parts > MAX_PARTS || self.private || self.address.is_some() {
                    return;
                }
                let kind = part.CurrentControlType().unwrap_or_default();
                // Chrome says "(Incognito)" only here, not in the window's title
                if kind == UIA_PaneControlTypeId && part.CurrentName().is_ok_and(|name| is_private(&name.to_string())) {
                    self.private = true;
                    return;
                }
                if kind == UIA_EditControlTypeId || kind == UIA_ComboBoxControlTypeId {
                    self.address = value_of(&part).filter(|value| site_of(value).is_some());
                }
                if self.address.is_none() && kind != UIA_DocumentControlTypeId && kind != UIA_MenuControlTypeId {
                    self.look_in(walker, &part);
                }
                next = walker.GetNextSiblingElement(&part).ok();
            }
        }
    }
}

unsafe fn value_of(part: &IUIAutomationElement) -> Option<String> {
    // SAFETY: as in Watcher::search
    unsafe {
        let pattern = part.GetCurrentPatternAs::<IUIAutomationValuePattern>(UIA_ValuePatternId).ok()?;
        Some(pattern.CurrentValue().ok()?.to_string())
    }
}

unsafe fn selection_of(part: &IUIAutomationElement) -> Option<String> {
    // SAFETY: as in Watcher::search
    unsafe {
        let ranges = part
            .GetCurrentPatternAs::<IUIAutomationTextPattern>(UIA_TextPatternId)
            .and_then(|pattern| pattern.GetSelection())
            .ok()?;
        let mut text = String::new();
        for i in 0..ranges.Length().ok()? {
            text += &ranges.GetElement(i).ok()?.GetText(MAX_TEXT).ok()?.to_string();
        }
        let text = text.trim();
        (!text.is_empty()).then(|| text.to_owned())
    }
}

/// Goes up to pages, never into them.
unsafe fn find_page(
    walker: &IUIAutomationTreeWalker,
    parent: &IUIAutomationElement,
    site: &str,
    parts: &mut usize,
) -> Option<IUIAutomationElement> {
    // SAFETY: as in Watcher::search
    unsafe {
        let mut next = walker.GetFirstChildElement(parent).ok();
        while let Some(part) = next {
            *parts += 1;
            if *parts > MAX_PARTS {
                return None;
            }
            let kind = part.CurrentControlType().unwrap_or_default();
            if kind == UIA_DocumentControlTypeId {
                if value_of(&part).is_some_and(|url| url.contains("://") && site_of(&url).as_deref() == Some(site)) {
                    return Some(part);
                }
            } else if kind != UIA_MenuControlTypeId {
                if let Some(page) = find_page(walker, &part, site, parts) {
                    return Some(page);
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
        println!("SEEN {}", serde_json::to_string(&look_closely_at(window)).unwrap());
    }
}
