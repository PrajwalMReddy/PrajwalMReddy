//! Keeps the app itself up to date. New versions come from the GitHub releases of this repository
//! (npm run desktop:release), and only one signed with the owner's key is accepted.
//! The site's own changes need none of this: shell.rs brings those.

use crate::{App, native, remember_page};
use std::{
    sync::Arc,
    thread,
    time::Duration,
};
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

/// Well after launch, so that it never slows the start.
const FIRST_CHECK: Duration = Duration::from_secs(10);
const CHECK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);
/// After a failed check, which mostly means being offline.
const RETRY: Duration = Duration::from_secs(15 * 60);

/// A newer version, downloaded and with its signature checked.
pub struct Ready {
    update: Update,
    bytes: Vec<u8>,
}

pub fn start(app: &AppHandle) {
    // A build made while developing has nothing to update
    if cfg!(debug_assertions) {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        thread::sleep(FIRST_CHECK);
        loop {
            let checked = tauri::async_runtime::block_on(check(&app));
            thread::sleep(if checked.is_ok() { CHECK_EVERY } else { RETRY });
        }
    });
}

async fn check(app: &AppHandle) -> tauri_plugin_updater::Result<()> {
    let Some(update) = app.updater()?.check().await? else { return Ok(()) };
    let state = app.state::<Arc<App>>().inner().clone();
    let version = update.version.clone();
    if ready_version(&state).as_ref() == Some(&version) {
        return Ok(());
    }
    let bytes = update.download(|_, _| {}, || {}).await?;
    *state.update.lock().unwrap() = Some(Ready { update, bytes });

    native::refresh_tray(app);
    // Once for each version; after that the tray menu still offers it
    if state.saved.lock().unwrap().announced.as_ref() != Some(&version) {
        let [title, body] = message(&version, state.schedule.lock().unwrap().kannada);
        native::notify(app, &title, &body, |app| install(app, true));
        state.save(|saved| saved.announced = Some(version));
    }
    Ok(())
}

pub fn ready_version(state: &App) -> Option<String> {
    state.update.lock().unwrap().as_ref().map(|ready| ready.update.version.clone())
}

fn message(version: &str, kannada: bool) -> [String; 2] {
    let (title, body) = if kannada {
        let body = if cfg!(windows) {
            "ಈಗಲೇ ಹಾಕಿ ಮತ್ತೆ ತೆರೆಯಲು ಒತ್ತಿ. ಇಲ್ಲವಾದರೆ ಮುಚ್ಚಿದಾಗ ತಾನಾಗಿಯೇ ಹಾಕಲಾಗುತ್ತದೆ."
        } else {
            "ಹಾಕಿ ಮತ್ತೆ ತೆರೆಯಲು ಒತ್ತಿ. ಗುಪ್ತಪದವನ್ನು ಕೇಳಲಾಗುತ್ತದೆ."
        };
        (format!("ಆವೃತ್ತಿ {} ಸಿದ್ದವಾಗಿದೆ", native::kannada_digits(version)), body)
    } else {
        let body = if cfg!(windows) {
            "Click to restart into it now. Otherwise it is installed when you quit the app."
        } else {
            "Click to install it and restart. Your system will ask for your password."
        };
        (format!("Version {version} is ready"), body)
    };
    [title, body.to_owned()]
}

/// Installs the version that is ready. If that fails, or the password is not given on Linux,
/// the version stays on offer in the tray menu.
pub fn install(app: &AppHandle, restart: bool) {
    let state = app.state::<Arc<App>>().inner().clone();
    let Some(ready) = state.update.lock().unwrap().take() else { return };
    let app = app.clone();
    // Its own thread: on Linux this waits for the password
    thread::spawn(move || {
        remember_page(&app);
        state.save(|saved| saved.reopen = restart);
        // On Windows a successful start of the installer ends the app here
        let installed = ready.update.clone().restart_after_install(restart).install(&ready.bytes);
        match (installed, restart) {
            (Ok(()), true) => app.restart(),
            (_, false) => app.exit(0),
            (Err(_), true) => {
                state.save(|saved| saved.reopen = false);
                *state.update.lock().unwrap() = Some(ready);
            }
        }
    });
}

/// Windows installs without asking anything, so quitting is a good moment for it.
/// Linux would ask for the password, so there it stays the user's choice.
pub fn quit(app: &AppHandle) {
    if cfg!(windows) && ready_version(&app.state::<Arc<App>>()).is_some() {
        install(app, false);
    } else {
        app.exit(0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn announces_in_both_languages() {
        assert_eq!(message("1.2.0", false)[0], "Version 1.2.0 is ready");
        assert_eq!(message("1.20.3", true)[0], "ಆವೃತ್ತಿ ೧.೨೦.೩ ಸಿದ್ದವಾಗಿದೆ");
    }
}
