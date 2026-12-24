//! What differs by system: how the engine is given the saved files, and opening the browser.

#[cfg(target_os = "linux")]
mod linux;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "linux")]
pub use linux::*;
#[cfg(windows)]
pub use windows::*;

/// Asks the site for its content again and shows it in place. Checking the session first means a
/// lost connection leaves the saved content on screen instead of an empty page.
const REFRESH_CONTENT: &str = "fetch('/api/auth/session').then((r) => { \
    if (r.ok) window.dispatchEvent(new Event('cms-content-updated')); }).catch(() => {})";

/// The site's colour mode, or null while the page is empty.
const IS_DARK: &str =
    "document.getElementById('root') && document.body.classList.contains('dark-mode')";
