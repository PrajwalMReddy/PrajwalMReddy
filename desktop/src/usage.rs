//! Screen time: which app, and in a browser which website, is in front, and for how long.
//! Kept on disk by day and hour until the site has saved it (src/utils/screenTimeApi.js).
//! Only names and site addresses are kept: never window titles, full addresses or typed text.

use crate::{App, native};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, HashSet},
    fs,
    sync::Arc,
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager};

const LOOK_EVERY: Duration = Duration::from_secs(5);
/// Without keyboard or mouse for this long, nobody is counted as looking, unless something plays.
pub const IDLE_AFTER: Duration = Duration::from_secs(2 * 60);
const WRITE_EVERY: Duration = Duration::from_secs(60);
/// Days that could not be saved yet (signed out, offline) are kept this long.
const KEEP_DAYS: usize = 60;

/// What is in front right now.
#[derive(Clone, Default)]
pub struct Front {
    pub app: String,
    pub name: String,
    pub site: Option<String>,
}

#[derive(Clone, Serialize, Deserialize)]
struct Entry {
    app: String,
    name: String,
    site: String,
    /// Seconds by hour of the day.
    hours: BTreeMap<u32, f64>,
}

#[derive(Clone, Default, Serialize, Deserialize)]
struct Day {
    entries: Vec<Entry>,
    /// Goes up with every change; `saved` is the one the site has.
    revision: u64,
    saved: u64,
}

#[derive(Clone, Serialize, Deserialize)]
struct Limit {
    key: String,
    seconds: f64,
    title: String,
    body: String,
}

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Rules {
    paused: bool,
    ignored: HashSet<String>,
    limits: Vec<Limit>,
}

#[derive(Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Usage {
    device: String,
    days: BTreeMap<String, Day>,
    rules: Rules,
    /// Limits already announced: the day, and their keys.
    announced: (String, HashSet<String>),
}

fn key_of(app: &str, site: &str) -> String {
    if site.is_empty() { format!("app:{app}") } else { format!("site:{site}") }
}

impl Usage {
    /// Adds time to what is in front. Returns the limit this uses up, once a day for each.
    fn add(&mut self, front: Front, day: &str, hour: u32, seconds: f64) -> Option<Limit> {
        let site = front.site.unwrap_or_default();
        let key = key_of(&front.app, &site);
        let ignored = &self.rules.ignored;
        if self.rules.paused || ignored.contains(&key) || ignored.contains(&key_of(&front.app, "")) {
            return None;
        }
        let today = self.days.entry(day.to_owned()).or_default();
        today.revision += 1;
        let at = today.entries.iter().position(|e| e.app == front.app && e.site == site).unwrap_or_else(|| {
            today.entries.push(Entry { app: front.app, name: front.name, site, hours: BTreeMap::new() });
            today.entries.len() - 1
        });
        *today.entries[at].hours.entry(hour).or_default() += seconds;

        // A site counts the same in every browser
        let used: f64 = today
            .entries
            .iter()
            .filter(|e| key_of(&e.app, &e.site) == key)
            .flat_map(|e| e.hours.values())
            .sum();
        let limit = self.rules.limits.iter().find(|limit| limit.key == key && used >= limit.seconds)?;
        if self.announced.0 != day {
            self.announced = (day.to_owned(), HashSet::new());
        }
        self.announced.1.insert(key).then(|| limit.clone())
    }

    /// Forgets the days the site has, except the one still being recorded.
    fn tidy(&mut self, today: &str) {
        self.days.retain(|day, d| day == today || d.saved < d.revision);
        while self.days.len() > KEEP_DAYS {
            self.days.pop_first();
        }
    }
}

pub fn load(dir: &std::path::Path) -> Usage {
    let mut usage: Usage = fs::read(dir.join("usage.json"))
        .ok()
        .and_then(|raw| serde_json::from_slice(&raw).ok())
        .unwrap_or_default();
    if usage.device.is_empty() {
        // Tells computers apart. Random (std seeds its hasher so), and says nothing about this one
        use std::hash::{BuildHasher, Hasher, RandomState};
        usage.device = format!("{:016x}", RandomState::new().build_hasher().finish());
    }
    usage
}

fn write(state: &App, usage: &Usage) {
    if let Ok(raw) = serde_json::to_vec(usage) {
        let _ = crate::shell::write_atomic(&state.dir.join("usage.json"), &raw);
    }
}

/// Today's date (YYYY-MM-DD) on this computer's clock.
pub fn today() -> String {
    platform::local_time().0
}

#[cfg(windows)]
pub use platform::look_closely;

/// Before the app ends, so that the last minute is not lost.
pub fn save(app: &AppHandle) {
    let state = app.state::<Arc<App>>();
    write(&state, &state.usage.lock().unwrap());
}

pub fn start(app: &AppHandle) {
    if !platform::supported() {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        let state = app.state::<Arc<App>>().inner().clone();
        let mut watcher = platform::Watcher::new();
        let (mut last, mut written) = (Instant::now(), Instant::now());
        loop {
            thread::sleep(LOOK_EVERY);
            // A longer gap means the computer was asleep, not that someone was looking
            let passed = last.elapsed().min(LOOK_EVERY * 2);
            last = Instant::now();
            if state.usage.lock().unwrap().rules.paused {
                continue;
            }
            let Some(front) = watcher.look() else { continue };
            let (day, hour) = platform::local_time();
            let reached = state.usage.lock().unwrap().add(front, &day, hour, passed.as_secs_f64());
            if let Some(limit) = reached {
                native::notify(&app, &limit.title, &limit.body, |app| native::open_path(app, "/screen-time"));
            }
            if written.elapsed() >= WRITE_EVERY {
                written = Instant::now();
                write(&state, &state.usage.lock().unwrap());
            }
        }
    });
}

#[derive(Serialize)]
pub struct UnsavedDay {
    day: String,
    revision: u64,
    entries: Vec<Entry>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Unsaved {
    device: String,
    device_name: String,
    days: Vec<UnsavedDay>,
}

#[tauri::command]
pub fn take_usage(app: AppHandle) -> Unsaved {
    let state = app.state::<Arc<App>>();
    let usage = state.usage.lock().unwrap();
    let days = usage.days.iter().filter(|(_, d)| d.saved < d.revision);
    Unsaved {
        device: usage.device.clone(),
        device_name: platform::computer_name(),
        days: days
            .map(|(day, d)| UnsavedDay { day: day.clone(), revision: d.revision, entries: d.entries.clone() })
            .collect(),
    }
}

#[tauri::command]
pub fn usage_saved(app: AppHandle, day: String, revision: u64) {
    let state = app.state::<Arc<App>>();
    let mut usage = state.usage.lock().unwrap();
    if let Some(d) = usage.days.get_mut(&day) {
        d.saved = d.saved.max(revision);
    }
    usage.tidy(&platform::local_time().0);
    write(&state, &usage);
}

/// Goes with deleting everything on the site, which would otherwise get today back from here.
#[tauri::command]
pub fn forget_usage(app: AppHandle) {
    let state = app.state::<Arc<App>>();
    let mut usage = state.usage.lock().unwrap();
    usage.days.clear();
    write(&state, &usage);
}

#[tauri::command]
pub fn set_usage_rules(app: AppHandle, rules: Rules) {
    let state = app.state::<Arc<App>>();
    let mut usage = state.usage.lock().unwrap();
    usage.rules = rules;
    write(&state, &usage);
}

/// The site in what an address bar shows: "github.com/a?b" gives "github.com". None for anything
/// that is not a web address, such as a search being typed.
#[cfg_attr(target_os = "linux", allow(dead_code))]
pub fn site_of(address: &str) -> Option<String> {
    let text = address.trim();
    let text = match text.split_once("://") {
        Some(("http" | "https", rest)) => rest,
        Some(_) => return None,
        None => text,
    };
    let host = text.split(['/', '?', '#']).next()?;
    let host = host.rsplit('@').next()?;
    let host = host.split(':').next()?.to_lowercase();
    let host = host.strip_prefix("www.").unwrap_or(&host).to_owned();
    // Outside ASCII too: other scripts write vowel signs as characters of their own
    let is_name = |c: char| c.is_ascii_alphanumeric() || c == '-' || (!c.is_ascii() && !c.is_whitespace());
    let parts: Vec<&str> = host.split('.').collect();
    let is_number = parts.iter().all(|part| part.chars().all(|c| c.is_ascii_digit()));
    let valid = parts.iter().all(|part| !part.is_empty() && part.chars().all(is_name))
        && if is_number { parts.len() == 4 } else { parts.len() > 1 || host == "localhost" };
    valid.then_some(host)
}

/// Browsers' names for windows that keep no history. Such a window counts only as the browser.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn is_private(title: &str) -> bool {
    let title = title.to_lowercase();
    ["incognito", "inprivate", "private browsing", "private window"].iter().any(|word| title.contains(word))
}

#[cfg(windows)]
#[path = "usage/windows.rs"]
mod platform;
#[cfg(target_os = "linux")]
#[path = "usage/linux.rs"]
mod platform;

#[cfg(test)]
mod tests {
    use super::*;

    fn front(app: &str, site: &str) -> Front {
        Front { app: app.into(), name: app.into(), site: (!site.is_empty()).then(|| site.into()) }
    }

    #[test]
    fn finds_the_site_and_nothing_else() {
        for (address, site) in [
            ("github.com/rust-lang/rust?tab=1", "github.com"),
            ("https://www.YouTube.com/watch?v=x", "youtube.com"),
            ("localhost:3000/admin", "localhost"),
            ("https://user:pass@example.co.in:8443/a", "example.co.in"),
            ("192.168.1.1/setup", "192.168.1.1"),
            ("ಕನ್ನಡ.ಭಾರತ/ಪುಟ", "ಕನ್ನಡ.ಭಾರತ"),
        ] {
            assert_eq!(site_of(address).as_deref(), Some(site), "{address}");
        }
        for address in ["", "you", "how to cook rice. fast", "chrome://settings", "file:///C:/a.html", "about:blank", "a..b", "2.5"] {
            assert_eq!(site_of(address), None, "{address}");
        }
    }

    #[test]
    fn adds_up_by_hour_and_announces_a_limit_once_a_day() {
        let limit = Limit { key: "site:a.com".into(), seconds: 10.0, title: "t".into(), body: "b".into() };
        let mut usage = Usage { rules: Rules { limits: vec![limit], ..Default::default() }, ..Default::default() };
        assert!(usage.add(front("chrome", "a.com"), "2026-01-01", 9, 6.0).is_none());
        // Another browser, the same site
        assert!(usage.add(front("firefox", "a.com"), "2026-01-01", 10, 5.0).is_some());
        assert!(usage.add(front("chrome", "a.com"), "2026-01-01", 10, 5.0).is_none());
        assert!(usage.add(front("chrome", "a.com"), "2026-01-02", 0, 11.0).is_some());
        let day = &usage.days["2026-01-01"];
        assert_eq!(day.entries.len(), 2);
        assert_eq!(day.entries[0].hours, BTreeMap::from([(9, 6.0), (10, 5.0)]));
    }

    #[test]
    fn respects_pause_and_ignored_items() {
        let mut usage = Usage::default();
        usage.rules.ignored = HashSet::from(["app:game".into(), "site:a.com".into()]);
        for (app, site) in [("game", ""), ("chrome", "a.com")] {
            usage.add(front(app, site), "2026-01-01", 9, 5.0);
        }
        usage.rules.paused = true;
        usage.add(front("code", ""), "2026-01-01", 9, 5.0);
        assert!(usage.days.is_empty());
    }

    #[test]
    fn keeps_unsaved_days_only() {
        let mut usage = Usage::default();
        for day in ["2026-01-01", "2026-01-02", "2026-01-03"] {
            usage.add(front("code", ""), day, 9, 5.0);
        }
        usage.days.get_mut("2026-01-01").unwrap().saved = 1;
        usage.days.get_mut("2026-01-03").unwrap().saved = 1;
        usage.tidy("2026-01-03");
        assert_eq!(usage.days.keys().collect::<Vec<_>>(), ["2026-01-02", "2026-01-03"]);
    }

    #[test]
    fn knows_private_windows() {
        assert!(is_private("New Tab - Google Chrome (Incognito)"));
        assert!(is_private("Start - [InPrivate] - Microsoft Edge"));
        assert!(!is_private("Privacy policy - Mozilla Firefox"));
    }
}
