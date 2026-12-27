# Desktop app

A small Windows and Linux app of [prajwalmreddy.com](https://www.prajwalmreddy.com), written in Rust with
[Tauri](https://tauri.app). It uses the system's own web engine (WebView2 or WebKitGTK), so it doesn't carry a browser.

```
npm run desktop:build             # Windows installer, in desktop/release/desktop-v<version>/
npm run desktop:build -- --linux  # .deb and .rpm, built in Docker
npm run desktop:test
npm run desktop:release           # both, signed and ready to publish as an update
```

Building for Windows needs Rust and the Visual Studio C++ build tools; building for Linux needs only Docker.
The Linux packages are for 64-bit Intel/AMD systems with WebKitGTK 4.1 (Ubuntu 22.04 and later, current Fedora).

## How it works

The window shows the real site at its real addresses (www and admin), so sign-in and the API work as they do in a browser.
The app answers some requests itself to start quickly:

| Request | Where it comes from |
|---|---|
| Pages, `bundle.js`, the font stylesheet | The copy on disk (`src/shell.rs`). Each launch checks for a newer one in the background, and reloads into it if nothing has been touched yet. |
| The content public pages load at startup | What the last visit showed, then refreshed in place through the site's `cms-content-updated` event. |
| Everything else: sign-in, admin data, the CMS editor, images | The site. The pages keep a copy of the admin lists for use without internet (see below). |

**Deploying the site updates the app.** Rebuild it only when something in `desktop/` changes.

### Differences on Linux

WebKitGTK can't answer https requests, so only the first page of each window comes from disk
(`src/webview/linux.rs`). Reloading, or moving between www and admin, loads from the site as in a browser. Saved
content is what a signed-out visitor sees, and only for the public address.

## Desktop functions

| Function | How |
|---|---|
| Tray | Closing the main window keeps the app running; Quit is in the tray menu. On a Linux desktop without a tray, closing the last window ends the app. |
| Start at sign-in | Starts with `--hidden`, showing only the tray icon (`src/startup.rs`). Without a tray its window opens minimized. |
| Quick capture | Ctrl+Shift+Space, or the tray menu, opens a small box for a note, task or reminder. It grows to fit the options shown. Where the app can't take the shortcut (Wayland, or another program has it), set one in the system that runs `prajwal-reddy --capture`. |
| Save what you see | Ctrl+Alt+Shift+S saves the selected text to a note, or else the page open in the browser to the Library (`src/save.rs`). Windows only; nothing is read from private windows. Firefox reports selected text only some seconds after screen time recording, or this shortcut, first looked at it; until then the page is saved. |
| Automatic backups | Weekly, into a folder chosen in the backup settings of the dashboard (`src/backups.rs`). |
| Notifications | Reminders at 9:00 on their day and when their warning starts, and note countdowns as they end. Only while the app is running. |
| Screen time | Records which app or website is in front (`src/usage.rs`), for `/screen-time` on the admin site. |
| Updates | Checks this repository's GitHub releases 10 seconds after launch and every 6 hours (`src/updates.rs`). |
| Save dialogs | Files the site makes (backups, PDFs, recordings) ask where to go. |

The capture box is a page of the site (`src/components/admin/DesktopCapture.js`), kept loaded in a hidden window. It
also works out what to notify about, with the site's own rules (`src/utils/desktopSchedule.js`), when it loads, every
5 minutes and after another window loses focus. The app (`src/native.rs`) keeps that list on disk and does the timing.

Only `admin.prajwalmreddy.com` may call the app, and only the commands in `tauri.conf.json`. The site asks
`hasDesktop()` (`src/utils/desktop.js`) before using one, because an installed app can be older than the site: when
you add a command, add its name to `__DESKTOP__` in `main.rs`.

### Start at sign-in

There is no setting for it in the app; the system's own settings can turn it off, and that holds. Windows keeps that
choice apart from the `Run` registry value the app writes at each launch. On Linux the packages install
`/etc/xdg/autostart/prajwal-reddy.desktop`, which a file of the same name in `~/.config/autostart` overrides.

### Automatic backups

The app says when a backup is due and writes it; the capture page makes it, with the usual sign-in
(`src/utils/desktopBackup.js`). The folder belongs to the computer. One is due when the folder has no automatic backup
from the last 7 days, so computers that share a synced folder don't repeat each other's. The last 5 are kept, and only
files named `prajwal-reddy-automatic-backup-<date>.json` are ever deleted. After 3 days without success the app says so.

### Without internet

This lives in the site, not in the app: `src/utils/offline.js` sits under the admin pages' requests when `window.__DESKTOP__` is there. It keeps what the server sends in the app's own browser storage, holds changes until they can be uploaded, and shows them meanwhile. `src/utils/offlineData.js` describes each kind of item: a new field or list in the API handlers must be added there too. New items get their id in the app, which the server accepts through `lib/sentId.js`, so sending one again never saves it twice. Signing out removes what is kept, except changes that are still waiting. Not covered: website content (CMS), uploading or opening Library files, and settings.

### Screen time

Every 5 seconds the app notes what is in front, unless nobody has touched the computer for 2 minutes and no video keeps
the display on. It adds the time up by day and hour in `usage.json`; the site uploads whole days with the usual sign-in
(`src/utils/screenTimeApi.js`), after which the app forgets them. It never keeps window titles or full addresses.

Websites are read from the address bar of Chrome, Edge, Firefox and related browsers, on Windows only. Private windows
count only as the browser; they are recognised by the browser's own words for them, in English. On Linux it needs X11.
To check a browser by hand, open it and run the ignored test in `src/usage/windows.rs` with its window handle in `WINDOW`.

## Releasing an update

1. Raise `version` in `Cargo.toml`.
2. Run `npm run desktop:release`. It builds and signs everything into `release/desktop-v<version>/`.
3. Publish the four files there as a GitHub release, at the address it prints. Installed apps find it by themselves.

The app reads `latest.json` from the repository's **latest** release, so any other release made here must not be marked
as the latest one.

The signing key is `~/.tauri/prajwal-reddy-desktop.key` and has no password. A copy is in `desktop/signing-key/`, which git
ignores. Keep both safe: installed apps accept only updates signed with it, so without it they can never be updated again. Never commit it.

## Kept in step with the site

- `routes.rs` follows the two addresses in `src/utils/siteUrls.js`, the redirects and rewrites in `vercel.json`, and the requests in `loadAllContent`
  (`src/utils/ContentContext.js`). A new address has to be added there, or it opens in the browser.
- The CMS editor must keep requesting content **without** `_t=`. That is how the app knows to give it live content.
- The window colours in `main.rs` are the page backgrounds from `public/index.html`.

The app's files are in `%LOCALAPPDATA%\com.prajwalmreddy.desktop`, or `~/.local/share/com.prajwalmreddy.desktop` on Linux. Deleting that folder resets it and signs out.
