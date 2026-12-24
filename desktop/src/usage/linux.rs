//! What is in front on Linux, on X11 desktops. Wayland keeps this from apps, and there is no
//! address bar to read here, so a browser counts as one app.

use super::{Front, IDLE_AFTER};
use std::time::Duration;
use x11rb::{
    connection::Connection,
    protocol::{
        screensaver::ConnectionExt as _,
        xproto::{Atom, AtomEnum, ConnectionExt as _, Window},
    },
    rust_connection::RustConnection,
};

pub fn supported() -> bool {
    std::env::var_os("DISPLAY").is_some() && std::env::var_os("WAYLAND_DISPLAY").is_none()
}

pub struct Watcher {
    display: Option<Display>,
}

struct Display {
    connection: RustConnection,
    root: Window,
    active: Atom,
    state: Atom,
    full_screen: Atom,
}

impl Watcher {
    pub fn new() -> Self {
        Self { display: Display::open() }
    }

    pub fn look(&mut self) -> Option<Front> {
        self.display.as_ref()?.look()
    }
}

impl Display {
    fn open() -> Option<Self> {
        let (connection, screen) = x11rb::connect(None).ok()?;
        let root = connection.setup().roots.get(screen)?.root;
        let atom = |name: &str| Some(connection.intern_atom(false, name.as_bytes()).ok()?.reply().ok()?.atom);
        let (active, state) = (atom("_NET_ACTIVE_WINDOW")?, atom("_NET_WM_STATE")?);
        let full_screen = atom("_NET_WM_STATE_FULLSCREEN")?;
        Some(Self { connection, root, active, state, full_screen })
    }

    fn look(&self) -> Option<Front> {
        let property = |window, name: Atom, kind: AtomEnum| {
            self.connection.get_property(false, window, name, kind, 0, 256).ok()?.reply().ok()
        };
        let window = property(self.root, self.active, AtomEnum::WINDOW)?.value32()?.next()?;
        if window == 0 {
            return None;
        }
        let idle = self.connection.screensaver_query_info(self.root).ok()?.reply().ok()?.ms_since_user_input;
        if Duration::from_millis(idle.into()) >= IDLE_AFTER {
            // Probably a film
            let state = property(window, self.state, AtomEnum::ATOM)?;
            if !state.value32()?.any(|atom| atom == self.full_screen) {
                return None;
            }
        }
        // Two names, each ending in a zero: the window's own, and the app's
        let class = property(window, AtomEnum::WM_CLASS.into(), AtomEnum::STRING)?.value;
        let name = String::from_utf8_lossy(class.split(|b| *b == 0).nth(1)?).trim().to_owned();
        (!name.is_empty()).then(|| Front { app: name.to_lowercase(), name, site: None })
    }
}

/// The day (YYYY-MM-DD) and hour on this computer's clock.
pub fn local_time() -> (String, u32) {
    // SAFETY: both structs live through the call, which fills in the second
    let now = unsafe {
        let seconds = libc::time(std::ptr::null_mut());
        let mut now: libc::tm = std::mem::zeroed();
        libc::localtime_r(&seconds, &mut now);
        now
    };
    (format!("{:04}-{:02}-{:02}", now.tm_year + 1900, now.tm_mon + 1, now.tm_mday), now.tm_hour as u32)
}

pub fn computer_name() -> String {
    std::fs::read_to_string("/etc/hostname").unwrap_or_default().trim().to_owned()
}
