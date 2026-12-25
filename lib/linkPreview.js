/**
 * Title, description and picture of a web page, for links saved to the Library. An address that
 * leads to a PDF gives the PDF itself, for the Library to keep.
 *
 * The address comes from outside, so every connection (redirects included) is checked: only
 * http and https, and never a private or local network address. The check runs on the address
 * actually connected to, so a name that resolves somewhere else later can't get past it.
 */
const dns = require('dns');
const http = require('http');
const https = require('https');
const net = require('net');
const zlib = require('zlib');

const TIMEOUT_MS = 7000;
const PDF_TIMEOUT_MS = 45000; // below maxDuration in vercel.json
const MAX_BYTES = 1024 * 1024; // the tags we read are near the top of the page
const MAX_REDIRECTS = 5;

const blocked = new net.BlockList();
[
    ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
    ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
    ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
].forEach(([address, bits]) => blocked.addSubnet(address, bits, 'ipv4'));
const publicV6 = new net.BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
// Ranges inside 2000::/3 that wrap an IPv4 address or are reserved
const blockedV6 = new net.BlockList();
[['2001::', 23], ['2001:db8::', 32], ['2002::', 16]].forEach(([address, bits]) => blockedV6.addSubnet(address, bits, 'ipv6'));

function isPublicAddress(address) {
    const family = net.isIP(address);
    if (family === 4) return !blocked.check(address, 'ipv4');
    if (family === 6) return publicV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
    return false;
}

function publicLookup(hostname, options, callback) {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
        if (err) return callback(err);
        if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
            return callback(new Error('Address not allowed'));
        }
        return options.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family);
    });
}

function requestOnce(url, signal) {
    return new Promise((resolve, reject) => {
        const host = url.hostname.replace(/^\[|\]$/g, '');
        // An address written as numbers never goes through the lookup
        if (net.isIP(host) && !isPublicAddress(host)) {
            reject(new Error('Address not allowed'));
            return;
        }
        const req = (url.protocol === 'https:' ? https : http).get(url, {
            lookup: publicLookup,
            signal,
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)',
                Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.5',
                'Accept-Encoding': 'gzip, deflate, br',
                'Accept-Language': 'en,kn;q=0.8',
            },
        }, resolve);
        req.on('error', reject);
    });
}

function unpacked(res) {
    const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
    const unpack = { gzip: zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress }[encoding];
    if (!unpack) return res;
    const stream = res.pipe(unpack());
    res.on('error', (err) => stream.destroy(err));
    return stream;
}

async function readBody(res) {
    const stream = unpacked(res);
    const chunks = [];
    let size = 0;
    for await (const chunk of stream) {
        chunks.push(chunk);
        size += chunk.length;
        if (size >= MAX_BYTES) break;
    }
    res.destroy();
    return Buffer.concat(chunks).subarray(0, MAX_BYTES);
}

const isPdfPath = (url) => /\.pdf$/i.test(url.pathname);

function decodeName(text) {
    try {
        return decodeURIComponent(text);
    } catch {
        return text;
    }
}

/** The file name a server gives, or else the last part of the address. */
function fileNameOf(res, url) {
    const header = String(res.headers['content-disposition'] || '');
    const [, encoded] = header.match(/filename\*\s*=\s*utf-8'[^']*'([^;\s]+)/i) || [];
    const [, quoted, plain] = header.match(/filename\s*=\s*(?:"([^"]*)"|([^;\s]+))/i) || [];
    return decodeName(encoded || quoted || plain || url.pathname.split('/').filter(Boolean).pop() || url.hostname);
}

/** A PDF about to be downloaded, or null if this is something else. close() must be called. */
function pdfOf(res, url, stop) {
    const type = String(res.headers['content-type'] || '');
    const name = fileNameOf(res, url);
    const isUnnamed = !type || /octet-stream|binary|download/i.test(type);
    if (!/\bpdf\b/i.test(type) && !(isUnnamed && (isPdfPath(url) || /\.pdf$/i.test(name)))) return null;
    const timer = setTimeout(stop, PDF_TIMEOUT_MS);
    return {
        name,
        // What the server says; unknown while packed
        size: res.headers['content-encoding'] ? 0 : Number(res.headers['content-length']) || 0,
        stream: unpacked(res),
        close() {
            clearTimeout(timer);
            res.destroy();
        },
    };
}

async function fetchPage(address) {
    const abort = new AbortController();
    const stop = () => abort.abort(new Error('Took too long'));
    const timer = setTimeout(stop, TIMEOUT_MS);
    try {
        return await followAddress(new URL(address), abort.signal, stop);
    } finally {
        clearTimeout(timer);
    }
}

async function followAddress(url, signal, stop) {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        if (!/^https?:$/.test(url.protocol)) throw new Error('Address not allowed');
        const res = await requestOnce(url, signal);
        res.on('error', () => {}); // a stream cut short on purpose
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.destroy();
            url = new URL(res.headers.location, url);
            continue;
        }
        if (res.statusCode !== 200) {
            res.destroy();
            throw new Error(`HTTP ${res.statusCode}`);
        }
        const type = String(res.headers['content-type'] || '');
        const pdf = pdfOf(res, url, stop);
        if (pdf) return { url, type, body: Buffer.alloc(0), pdf };
        if (!/html|json/i.test(type)) {
            res.destroy();
            return { url, type, body: Buffer.alloc(0) };
        }
        return { url, type, body: await readBody(res) };
    }
    throw new Error('Too many redirects');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', middot: '·', bull: '•', copy: '©' };
const decodeEntities = (text) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex, dec, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = parseInt(hex || dec, hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});
const clean = (text, max) => decodeEntities(String(text || '')).replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, max);

function decodeBody(body, type) {
    const head = body.subarray(0, 2048).toString('latin1');
    const charset = (type.match(/charset=["']?([\w-]+)/i) || head.match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
    try {
        return new TextDecoder(charset).decode(body);
    } catch {
        return body.toString('utf8');
    }
}

function readMeta(html) {
    const meta = {};
    for (const [tag] of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
        const attrs = {};
        for (const [, name, a, b, c] of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
            attrs[name.toLowerCase()] = a ?? b ?? c;
        }
        const key = String(attrs.property || attrs.name || '').toLowerCase();
        if (key && attrs.content && !(key in meta)) meta[key] = attrs.content;
    }
    return meta;
}

/** YouTube and Vimeo play inside the Library. Returns their player address, or null. */
function embedUrl(address) {
    const url = new URL(address);
    const host = url.hostname.replace(/^(www|m|music)\./, '');
    let id = null;
    if (host === 'youtu.be') id = url.pathname.slice(1);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        id = url.searchParams.get('v') || (url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/) || [])[1];
    }
    if (id && /^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    const vimeo = host === 'vimeo.com' && url.pathname.match(/^\/(\d+)/);
    return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
}

// Video sites answer this with the title, where their pages often answer with a consent screen
const oembedUrl = (address) => {
    const embed = embedUrl(address);
    if (!embed) return null;
    const service = embed.includes('vimeo') ? 'https://vimeo.com/api/oembed.json' : 'https://www.youtube.com/oembed';
    return `${service}?format=json&url=${encodeURIComponent(address)}`;
};

/**
 * { title, description, image, site }. Anything a page doesn't say is left empty; never throws.
 * For a PDF also pdf: { name, size, stream, close }, or pdf: null if it could not be reached.
 */
async function getLinkPreview(address) {
    const site = new URL(address).hostname.replace(/^www\./, '');
    const blank = { title: '', description: '', image: '', site };
    try {
        const oembed = oembedUrl(address);
        if (oembed) {
            const data = JSON.parse((await fetchPage(oembed)).body.toString('utf8'));
            return {
                title: clean(data.title, 300),
                description: clean(data.author_name, 500),
                image: /^https:\/\//.test(data.thumbnail_url) ? data.thumbnail_url : '',
                site: clean(data.provider_name, 100) || site,
            };
        }
        const { url, type, body, pdf } = await fetchPage(address);
        if (pdf) return { ...blank, pdf };
        if (!body.length) return blank;
        const html = decodeBody(body, type);
        const meta = readMeta(html);
        let image = '';
        try {
            const found = new URL(decodeEntities(meta['og:image'] || meta['twitter:image'] || ''), url);
            if (found.protocol === 'https:') image = found.href.slice(0, 2000);
        } catch { /* no usable picture */ }
        return {
            title: clean(meta['og:title'] || meta['twitter:title'] || (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1], 300),
            description: clean(meta['og:description'] || meta.description || meta['twitter:description'], 500),
            image,
            site: clean(meta['og:site_name'], 100) || site,
        };
    } catch (error) {
        console.warn('Link preview unavailable:', error.message);
        return isPdfPath(new URL(address)) ? { ...blank, pdf: null } : blank;
    }
}

module.exports = { getLinkPreview, embedUrl, isPublicAddress, readMeta };
