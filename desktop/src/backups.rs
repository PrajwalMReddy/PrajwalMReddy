//! Weekly backups of the site's database into a folder the user chose on this computer.
//! The site makes the backup (src/utils/desktopBackup.js), because it is what is signed in;
//! this says when one is due, and writes it.

use crate::{App, native, usage};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::{Arc, mpsc},
};
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

/// Only files named exactly so, with a date between, are ever counted or deleted.
const PREFIX: &str = "prajwal-reddy-automatic-backup-";
const EXTENSION: &str = ".json";
const EVERY_DAYS: i64 = 7;
const KEEP: usize = 5;
/// Due for this long without success, the user is told.
const PATIENCE_DAYS: i64 = 3;

#[derive(Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Backups {
    folder: Option<PathBuf>,
    /// The day the next backup became due.
    due_since: Option<i64>,
    told: bool,
}

pub fn load(dir: &Path) -> Backups {
    fs::read(dir.join("backups.json"))
        .ok()
        .and_then(|raw| serde_json::from_slice(&raw).ok())
        .unwrap_or_default()
}

fn save(state: &App, backups: &Backups) {
    if let Ok(raw) = serde_json::to_vec(backups) {
        let _ = crate::shell::write_atomic(&state.dir.join("backups.json"), &raw);
    }
}

/// Days since 1970 of a real date written YYYY-MM-DD.
fn day_number(date: &str) -> Option<i64> {
    let bytes = date.as_bytes();
    let shaped = bytes.len() == 10
        && bytes.iter().enumerate().all(|(i, b)| if i == 4 || i == 7 { *b == b'-' } else { b.is_ascii_digit() });
    if !shaped {
        return None;
    }
    let (year, month, day): (i64, i64, i64) =
        (date[..4].parse().ok()?, date[5..7].parse().ok()?, date[8..].parse().ok()?);
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    // Counted from March, so that the leap day comes last
    let (y, m) = if month > 2 { (year, month - 3) } else { (year - 1, month + 9) };
    Some(y * 365 + y.div_euclid(4) - y.div_euclid(100) + y.div_euclid(400) + (m * 153 + 2) / 5 + day - 1 - 719_468)
}

fn today() -> i64 {
    day_number(&usage::today()).expect("a date from the clock")
}

/// The dates of the automatic backups in a folder, oldest first. They may come from another
/// computer that shares it.
fn dates(folder: &Path) -> std::io::Result<Vec<String>> {
    let mut dates: Vec<String> = fs::read_dir(folder)?
        .flatten()
        .filter_map(|file| {
            let name = file.file_name().into_string().ok()?;
            let date = name.strip_prefix(PREFIX)?.strip_suffix(EXTENSION)?;
            day_number(date).map(|_| date.to_owned())
        })
        .collect();
    dates.sort();
    Ok(dates)
}

/// A date in the future comes from a wrong clock, and must not hold backups up.
fn is_due(dates: &[String], today: i64) -> bool {
    !dates.iter().filter_map(|date| day_number(date)).any(|day| day <= today + 1 && today - day < EVERY_DAYS)
}

fn file_of(folder: &Path, date: &str) -> PathBuf {
    folder.join(format!("{PREFIX}{date}{EXTENSION}"))
}

/// Completes a backup already written beside its final name, then removes the oldest ones.
fn finish(folder: &Path, part: &Path, date: &str) -> std::io::Result<()> {
    fs::rename(part, file_of(folder, date))?;
    let dates = dates(folder)?;
    for old in dates.iter().rev().skip(KEEP).filter(|old| old.as_str() != date) {
        let _ = fs::remove_file(file_of(folder, old));
    }
    Ok(())
}

#[derive(Serialize)]
pub struct Status {
    folder: Option<PathBuf>,
    /// The folder can be read now. Not if, say, its drive is unplugged.
    found: bool,
    last: Option<String>,
    due: bool,
}

#[tauri::command]
pub fn backup_status(app: AppHandle) -> Status {
    let folder = app.state::<Arc<App>>().backups.lock().unwrap().folder.clone();
    let dates = folder.as_deref().and_then(|folder| dates(folder).ok());
    Status {
        found: dates.is_some(),
        due: dates.as_ref().is_some_and(|dates| is_due(dates, today())),
        last: dates.and_then(|mut dates| dates.pop()),
        folder,
    }
}

/// Asks for the folder. Unchanged when cancelled.
#[tauri::command]
pub async fn choose_backup_folder(window: WebviewWindow) -> Result<(), String> {
    let (send, receive) = mpsc::channel();
    window.dialog().file().set_parent(&window).pick_folder(move |path| {
        let _ = send.send(path);
    });
    let path = tauri::async_runtime::spawn_blocking(move || receive.recv().ok().flatten())
        .await
        .map_err(|e| e.to_string())?;
    if let Some(folder) = path.and_then(|path| path.into_path().ok()) {
        set_folder(window.app_handle(), Some(folder));
        // The first backup is due now
        native::sync(window.app_handle());
    }
    Ok(())
}

/// The backups already made stay.
#[tauri::command]
pub fn stop_backups(app: AppHandle) {
    set_folder(&app, None);
}

fn set_folder(app: &AppHandle, folder: Option<PathBuf>) {
    let state = app.state::<Arc<App>>();
    let mut backups = state.backups.lock().unwrap();
    *backups = Backups { folder, ..Default::default() };
    save(&state, &backups);
}

/// Takes the backup in parts, since one message can't be of any size. Nothing has the final name
/// until the last part is there.
#[tauri::command(async)]
pub fn write_backup(app: AppHandle, text: String, first: bool, last: bool) -> Result<(), String> {
    let state = app.state::<Arc<App>>();
    let mut backups = state.backups.lock().unwrap();
    let folder = backups.folder.clone().ok_or("no folder")?;
    let part = folder.join(format!("{PREFIX}unfinished"));
    let write = || -> std::io::Result<()> {
        let mut file =
            fs::OpenOptions::new().write(true).create(first).truncate(first).append(!first).open(&part)?;
        file.write_all(text.as_bytes())?;
        if last {
            file.sync_all()?;
            drop(file);
            finish(&folder, &part, &usage::today())?;
        }
        Ok(())
    };
    write().map_err(|e| e.to_string())?;
    if last {
        (backups.due_since, backups.told) = (None, false);
        save(&state, &backups);
    }
    Ok(())
}

/// Tells the user, once, when backups stay due: signed out, or the folder is gone.
pub fn check(app: &AppHandle) {
    let state = app.state::<Arc<App>>().inner().clone();
    let late = {
        let mut backups = state.backups.lock().unwrap();
        let Some(folder) = &backups.folder else { return };
        let today = today();
        if dates(folder).is_ok_and(|dates| !is_due(&dates, today)) {
            if backups.due_since.is_some() {
                (backups.due_since, backups.told) = (None, false);
                save(&state, &backups);
            }
            return;
        }
        let since = *backups.due_since.get_or_insert(today);
        let late = !backups.told && today - since >= PATIENCE_DAYS;
        backups.told |= late;
        save(&state, &backups);
        late
    };
    if late {
        let kannada = state.schedule.lock().unwrap().kannada;
        let [title, body] = if kannada {
            ["ತಾನಾಗಿಯೇ ಪ್ರತಿ ಉಳಿಸಲು ಆಗುತ್ತಿಲ್ಲ", "ಒಳಬಂದಿದ್ದೀರಾ, ಮತ್ತು ಆರಿಸಿದ ಕೋಶ ಇದೆಯೇ ಎಂದು ನೋಡಿ."]
        } else {
            ["Automatic backups are not working", "Check that you are signed in and that the backup folder is still there."]
        };
        native::notify(app, title, body, |app| native::open_path(app, "/"));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_days() {
        assert_eq!(day_number("1970-01-01"), Some(0));
        assert_eq!(day_number("2000-03-01"), Some(11017));
        assert_eq!(day_number("2026-12-25"), Some(20812));
        for wrong in ["", "2026-13-01", "2026-1-011", "2026-12-25x", "+026-12-25", "ಕನ್ನಡ1"] {
            assert_eq!(day_number(wrong), None, "{wrong}");
        }
    }

    #[test]
    fn due_after_a_week_whatever_the_clock_did() {
        let on = |date: &str| is_due(&[date.to_owned()], day_number("2026-12-25").unwrap());
        assert!(!on("2026-12-25") && !on("2026-12-19") && !on("2026-12-26"));
        assert!(on("2026-12-18") && on("2030-01-01"));
        assert!(is_due(&[], 0));
    }

    #[test]
    fn deletes_only_its_own_oldest_backups() {
        let folder = std::env::temp_dir().join(format!("backup-test-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let others = ["notes.json", "prajwal-reddy-automatic-backup-old.json", "personal-dashboard-backup-2020-01-01.json"];
        for name in others {
            fs::write(folder.join(name), "x").unwrap();
        }
        for day in 1..=6 {
            fs::write(file_of(&folder, &format!("2026-01-0{day}")), "x").unwrap();
        }
        let part = folder.join("part");
        fs::write(&part, "new").unwrap();
        finish(&folder, &part, "2026-01-09").unwrap();
        assert_eq!(dates(&folder).unwrap(), ["2026-01-03", "2026-01-04", "2026-01-05", "2026-01-06", "2026-01-09"]);
        assert_eq!(fs::read_to_string(file_of(&folder, "2026-01-09")).unwrap(), "new");
        assert!(others.iter().all(|name| folder.join(name).exists()) && !part.exists());
        fs::remove_dir_all(&folder).unwrap();
    }
}
