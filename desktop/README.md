# Desktop app

A small Windows and Linux app of [prajwalmreddy.com](https://www.prajwalmreddy.com), written in Rust with
[Tauri](https://tauri.app). It uses the system's own web engine (WebView2 or WebKitGTK), so it doesn't carry a browser.

```
npm run desktop:build             # Windows installer, in desktop/release/
npm run desktop:build -- --linux  # .deb and .rpm, built in Docker
npm run desktop:test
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
| Everything else: sign-in, admin data, the CMS editor, images | Always the site. Notes, tasks and budget are never saved to disk by the app. |

**Deploying the site updates the app.** Rebuild it only when something in `desktop/` changes.

### Differences on Linux

WebKitGTK can't answer https requests, so only the first page of each window comes from disk
(`src/webview/linux.rs`). Reloading, or moving between www and admin, loads from the site as in a browser. Saved
content is what a signed-out visitor sees, and only for the public address.

## Desktop functions

| Function | How |
|---|---|
| Tray | Closing the main window keeps the app running; Quit is in the tray menu. Without a tray, starting the app again brings the window back. |
| Quick capture | Ctrl+Shift+Space, or the tray menu, opens a small box for a note or task. Where the app can't take the shortcut (Wayland, or another program has it), set one in the system that runs `prajwal-reddy --capture`. |
| Notifications | Reminders at 9:00 on their day and when their warning starts, and note countdowns as they end. Only while the app is running. |
| Save dialogs | Files the site makes (backups, PDFs, recordings) ask where to go. |

The capture box is a page of the site (`src/components/admin/DesktopCapture.js`), kept loaded in a hidden window. It
also works out what to notify about, with the site's own rules (`src/utils/desktopSchedule.js`), when it loads, every
5 minutes and after another window loses focus. The app (`src/native.rs`) keeps that list on disk and does the timing.

Only `admin.prajwalmreddy.com` may call the app, and only the commands in `tauri.conf.json`. The site asks
`hasDesktop()` (`src/utils/desktop.js`) before using one, because an installed app can be older than the site: when
you add a command, add its name to `__DESKTOP__` in `main.rs`.

## Kept in step with the site

- `routes.rs` follows the two addresses in `src/utils/siteUrls.js`, the redirects and rewrites in `vercel.json`, and the requests in `loadAllContent`
  (`src/utils/ContentContext.js`). A new address has to be added there, or it opens in the browser.
- The CMS editor must keep requesting content **without** `_t=`. That is how the app knows to give it live content.
- The window colours in `main.rs` are the page backgrounds from `public/index.html`.

The app's files are in `%LOCALAPPDATA%\com.prajwalmreddy.desktop`, or `~/.local/share/com.prajwalmreddy.desktop` on Linux. Deleting that folder resets it and signs out.
