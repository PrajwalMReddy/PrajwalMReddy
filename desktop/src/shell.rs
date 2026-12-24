//! The site's own code (page, bundle, font stylesheet), kept on disk.
//!
//! Every launch starts from the saved copy, with no network wait, while `refresh` asks the site
//! whether anything changed. All files are saved together, so a page never runs with another
//! version's bundle.

use serde::{Deserialize, Serialize};
use std::{
    fs, io,
    path::{Path, PathBuf},
    sync::{Arc, RwLock},
    time::Duration,
};

pub const SITE: &str = "https://www.prajwalmreddy.com";

/// Google picks the font format by browser, so ask as the engine that will show the page.
const USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const MAX_FILE: u64 = 64 * 1024 * 1024;

#[derive(Clone, Serialize, Deserialize)]
struct Entry {
    url: String,
    etag: Option<String>,
    content_type: String,
    len: usize,
}

struct Asset {
    entry: Entry,
    body: Vec<u8>,
}

type Assets = Vec<Arc<Asset>>;

pub struct Shell {
    file: PathBuf,
    assets: RwLock<Assets>,
}

impl Shell {
    pub fn load(dir: &Path) -> Self {
        let file = dir.join("shell.bin");
        let assets = fs::read(&file).ok().and_then(|raw| unpack(&raw)).unwrap_or_default();
        Self { file, assets: RwLock::new(assets) }
    }

    /// The saved file for a URL, as (content type, body).
    pub fn with<T>(&self, url: &str, f: impl FnOnce(&str, &[u8]) -> T) -> Option<T> {
        let asset = find(&self.assets.read().unwrap(), url)?;
        Some(f(&asset.entry.content_type, &asset.body))
    }

    /// The address of the saved font stylesheet.
    #[cfg(target_os = "linux")]
    pub fn fonts_url(&self) -> Option<String> {
        self.assets.read().unwrap().get(2).map(|a| a.entry.url.clone())
    }

    #[cfg(target_os = "linux")]
    pub fn fonts<T>(&self, f: impl FnOnce(&str, &[u8]) -> T) -> Option<T> {
        self.with(&self.fonts_url()?, f)
    }

    /// Fetches what changed. True when an earlier copy was replaced by a different one.
    pub fn refresh(&self) -> Result<bool, Box<dyn std::error::Error>> {
        let agent = agent();
        let old = self.assets.read().unwrap().clone();

        let page_url = format!("{SITE}/");
        let bundle_url = format!("{SITE}/bundle.js");
        let page = fetch(&agent, &page_url, find(&old, &page_url))?;
        let bundle = fetch(&agent, &bundle_url, find(&old, &bundle_url))?;
        let html = std::str::from_utf8(&page.body)?;
        if !html.contains("id=\"root\"") || !html.contains("/bundle.js") {
            return Err("the page does not look like the site".into());
        }
        if !bundle.entry.content_type.contains("javascript") {
            return Err("the bundle is not a script".into());
        }

        let mut new = vec![page.clone(), bundle];
        if let Some(url) = font_stylesheet(html) {
            // Fonts are a nicety: without them the page asks Google itself.
            if let Ok(css) = fetch(&agent, &url, find(&old, &url)) {
                if css.entry.content_type.contains("css") {
                    new.push(css);
                }
            }
        }

        let same = |a: &Assets, b: &Assets| {
            a.len() == b.len()
                && a.iter().zip(b).all(|(x, y)| x.entry.url == y.entry.url && x.body == y.body)
        };
        if same(&old, &new) {
            return Ok(false);
        }
        write_atomic(&self.file, &pack(&new)?)?;
        let replaced = old.len() >= 2 && !same(&old[..2].to_vec(), &new[..2].to_vec());
        *self.assets.write().unwrap() = new;
        Ok(replaced)
    }
}

/// Windows' own TLS and certificates there; a built-in one on Linux, where the system's differs.
fn agent() -> ureq::Agent {
    let config = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(60)))
        .user_agent(USER_AGENT);
    #[cfg(windows)]
    let config = {
        use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
        config.tls_config(
            TlsConfig::builder()
                .provider(TlsProvider::NativeTls)
                .root_certs(RootCerts::PlatformVerifier)
                .build(),
        )
    };
    config.build().into()
}

/// Saves one kind of public content, as a signed-out visitor sees it.
#[cfg(target_os = "linux")]
pub fn save_content(file: &Path, kind: &str) -> Result<(), Box<dyn std::error::Error>> {
    let asset = fetch(&agent(), &format!("{SITE}/api/cms/content?type={kind}"), None)?;
    serde_json::from_slice::<serde_json::Value>(&asset.body)?;
    if fs::read(file).ok().as_deref() != Some(&asset.body[..]) {
        write_atomic(file, &asset.body)?;
    }
    Ok(())
}

fn find(assets: &Assets, url: &str) -> Option<Arc<Asset>> {
    assets.iter().find(|a| a.entry.url == url).cloned()
}

fn fetch(
    agent: &ureq::Agent,
    url: &str,
    old: Option<Arc<Asset>>,
) -> Result<Arc<Asset>, Box<dyn std::error::Error>> {
    let mut request = agent.get(url);
    if let Some(etag) = old.as_ref().and_then(|a| a.entry.etag.as_ref()) {
        request = request.header("If-None-Match", etag);
    }
    let mut response = request.call()?;
    if let (304, Some(old)) = (response.status().as_u16(), old) {
        return Ok(old);
    }
    if response.status().as_u16() != 200 {
        return Err(format!("{url}: {}", response.status()).into());
    }
    let header = |name: &str| {
        response.headers().get(name).and_then(|v| v.to_str().ok()).map(str::to_owned)
    };
    let (etag, content_type) = (header("etag"), header("content-type").unwrap_or_default());
    let body = response.body_mut().with_config().limit(MAX_FILE).read_to_vec()?;
    let entry = Entry { url: url.to_owned(), etag, content_type, len: body.len() };
    Ok(Arc::new(Asset { entry, body }))
}

/// The Google Fonts stylesheet the page links to, which would otherwise hold up the first paint.
fn font_stylesheet(html: &str) -> Option<String> {
    let start = html.find("https://fonts.googleapis.com/css2?")?;
    let end = html[start..].find('"')?;
    Some(html[start..start + end].replace("&amp;", "&"))
}

/// File layout: length of the JSON index (u32), the index, then every body in order.
fn pack(assets: &Assets) -> serde_json::Result<Vec<u8>> {
    let index = serde_json::to_vec(&assets.iter().map(|a| &a.entry).collect::<Vec<_>>())?;
    let mut raw = (index.len() as u32).to_le_bytes().to_vec();
    raw.extend(index);
    assets.iter().for_each(|a| raw.extend(&a.body));
    Ok(raw)
}

fn unpack(raw: &[u8]) -> Option<Assets> {
    let (len, rest) = raw.split_first_chunk::<4>()?;
    let (index, mut bodies) = rest.split_at_checked(u32::from_le_bytes(*len) as usize)?;
    let mut assets = Vec::new();
    for entry in serde_json::from_slice::<Vec<Entry>>(index).ok()? {
        let (body, rest) = bodies.split_at_checked(entry.len)?;
        bodies = rest;
        assets.push(Arc::new(Asset { entry, body: body.to_vec() }));
    }
    bodies.is_empty().then_some(assets)
}

/// A crash half way leaves the previous file, never a broken one.
pub fn write_atomic(file: &Path, data: &[u8]) -> io::Result<()> {
    let part = file.with_extension("part");
    fs::write(&part, data)?;
    fs::rename(part, file)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn asset(url: &str, body: &[u8]) -> Arc<Asset> {
        let entry = Entry {
            url: url.into(),
            etag: None,
            content_type: "text/html".into(),
            len: body.len(),
        };
        Arc::new(Asset { entry, body: body.to_vec() })
    }

    #[test]
    fn packed_files_come_back_whole() {
        let raw = pack(&vec![asset("a", b"one"), asset("b", b""), asset("c", b"three")]).unwrap();
        let back = unpack(&raw).unwrap();
        assert_eq!(back.len(), 3);
        assert_eq!(find(&back, "c").unwrap().body, b"three");
    }

    #[test]
    fn damaged_files_are_ignored() {
        let raw = pack(&vec![asset("a", b"one")]).unwrap();
        for end in 0..raw.len() {
            assert!(unpack(&raw[..end]).is_none());
        }
        assert!(unpack(&[raw, vec![0]].concat()).is_none());
    }

    #[test]
    fn finds_the_font_stylesheet() {
        let html = r#"<link href="https://fonts.googleapis.com/css2?a=1&amp;b=2">"#;
        assert_eq!(
            font_stylesheet(html).as_deref(),
            Some("https://fonts.googleapis.com/css2?a=1&b=2")
        );
    }
}
