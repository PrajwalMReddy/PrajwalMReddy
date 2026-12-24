//! Which requests the app answers itself, and which always go to the site.

use tauri::Url;

/// The site's two addresses (src/utils/siteUrls.js). Both are the same deployment, so they share
/// the page and bundle, but each has its own sign-in.
pub const HOSTS: [&str; 2] = [PUBLIC, ADMIN];
pub const PUBLIC: &str = "www.prajwalmreddy.com";
pub const ADMIN: &str = "admin.prajwalmreddy.com";

/// The content every page loads at startup (loadAllContent in src/utils/ContentContext.js).
pub const CONTENT_TYPES: [&str; 6] =
    ["home", "about", "projects", "experiences", "photography", "quotes"];

#[derive(Debug, PartialEq)]
pub enum Route {
    /// A page of the site: they all share one index.html (the last rewrite in vercel.json).
    Page,
    /// The site's code.
    Bundle,
    /// The font stylesheet, saved under this exact URL.
    Fonts,
    /// Startup content of this type, as this host shows it.
    Content(&'static str, &'static str),
    Network,
}

pub fn is_site(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str().is_some_and(|host| host == "prajwalmreddy.com" || HOSTS.contains(&host))
}

pub fn route(method: &str, url: &str, is_document: bool) -> Route {
    if method != "GET" {
        return Route::Network;
    }
    if url.starts_with("https://fonts.googleapis.com/css2?") {
        return Route::Fonts;
    }
    let site = url.strip_prefix("https://").and_then(|rest| {
        HOSTS.iter().find_map(|host| Some((*host, rest.strip_prefix(host)?)))
    });
    let Some((host, path)) = site else { return Route::Network };
    if path == "/bundle.js" {
        return Route::Bundle;
    }
    if let Some(query) = path.strip_prefix("/api/cms/content?type=") {
        // Only the public pages add _t. The CMS editor asks without it and must always get the
        // live content, or saving there could undo newer edits.
        return match query.split_once("&_t=") {
            Some((kind, _)) => CONTENT_TYPES
                .iter()
                .find(|t| **t == kind)
                .map_or(Route::Network, |t| Route::Content(host, t)),
            None => Route::Network,
        };
    }
    let path = path.split(['?', '#']).next().unwrap_or("");
    let is_file = path.rsplit('/').next().is_some_and(|name| name.contains('.'));
    let is_server = path == "/api" || path.starts_with("/api/") || path.starts_with("/.well-known");
    // Old admin addresses: the server decides where they lead.
    let is_redirect = path == "/admin" || path.starts_with("/admin/");
    if is_document && path.starts_with('/') && !is_file && !is_server && !is_redirect {
        return Route::Page;
    }
    Route::Network
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::shell::SITE;

    fn at(path: &str, is_document: bool) -> Route {
        route("GET", &format!("{SITE}{path}"), is_document)
    }

    #[test]
    fn pages_come_from_the_saved_shell() {
        for path in ["/", "/projects", "/administration", "/blog?x=1.2"] {
            assert_eq!(at(path, true), Route::Page, "{path}");
        }
        for path in ["/", "/notes/plan-f5abcd", "/login"] {
            assert_eq!(route("GET", &format!("https://{ADMIN}{path}"), true), Route::Page, "{path}");
        }
        assert_eq!(route("GET", &format!("https://{ADMIN}/bundle.js"), false), Route::Bundle);
    }

    #[test]
    fn the_server_decides_on_redirects() {
        assert_eq!(at("/admin", true), Route::Network);
        assert_eq!(at("/admin/notes?a=1", true), Route::Network);
        assert_eq!(route("GET", &format!("https://{ADMIN}/admin/notes"), true), Route::Network);
    }

    #[test]
    fn server_routes_and_files_go_to_the_site() {
        for path in ["/api/oauth/authorize", "/.well-known/x", "/rss.xml", "/photography/a.jpg"] {
            assert_eq!(at(path, true), Route::Network, "{path}");
        }
        assert_eq!(at("/api/notes", false), Route::Network);
        assert_eq!(at("/about", false), Route::Network);
        assert_eq!(route("POST", &format!("{SITE}/about"), true), Route::Network);
        assert_eq!(route("GET", &format!("{SITE}.evil.com/bundle.js"), false), Route::Network);
        assert_eq!(route("GET", &format!("{SITE}.evil.com/"), true), Route::Network);
    }

    #[test]
    fn the_cms_editor_never_gets_saved_content() {
        let ask = |host: &str, query: &str| {
            route("GET", &format!("https://{host}/api/cms/content?type={query}"), false)
        };
        assert_eq!(ask(PUBLIC, "home&_t=17"), Route::Content(PUBLIC, "home"));
        assert_eq!(ask(ADMIN, "home&_t=17"), Route::Content(ADMIN, "home"));
        assert_eq!(ask(ADMIN, "home"), Route::Network);
        assert_eq!(ask(PUBLIC, "home"), Route::Network);
        assert_eq!(at("/api/cms/content?type=now&_t=17", false), Route::Network);
    }

    #[test]
    fn only_the_site_opens_in_the_app() {
        let site = |url: &str| is_site(&Url::parse(url).unwrap());
        assert!(site("https://www.prajwalmreddy.com/blog"));
        assert!(site("https://admin.prajwalmreddy.com/notes"));
        assert!(!site("http://www.prajwalmreddy.com/"));
        assert!(!site("https://www.prajwalmreddy.com.evil.com/"));
        assert!(!site("https://github.com/"));
    }
}
