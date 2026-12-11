const crypto = require('crypto');
const { ObjectId } = require('mongodb');
const { connectToDatabase } = require('../db');
const { isAuthenticated, verifyPassword } = require('../auth');

const CLIENTS_COLL = 'oauth_clients';
const CODES_COLL = 'oauth_codes';
const TOKENS_COLL = 'oauth_tokens';

// Base URL resolver
function getBaseUrl(req) {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['host'] || 'www.prajwalmreddy.com';
    return `${proto}://${host}`;
}

// PKCE S256 verification
function verifyCodeChallenge(verifier, challenge, method) {
    if (!challenge) return true;
    if (method === 'plain') return verifier === challenge;
    
    // Default: S256 (SHA256 Base64URL)
    const hash = crypto.createHash('sha256').update(verifier).digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return hash === challenge;
}

// -------------------------------------------------------------
// 1. OAuth Discovery Endpoints (RFC 8414 & RFC 9728)
// -------------------------------------------------------------
function getDiscoveryMetadata(baseUrl) {
    return {
        issuer: baseUrl,
        authorization_endpoint: `${baseUrl}/api/mcp/authorize`,
        token_endpoint: `${baseUrl}/api/mcp/token`,
        registration_endpoint: `${baseUrl}/api/mcp/register`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256', 'plain'],
        token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
        scopes_supported: ['mcp:all', 'mcp:read', 'mcp:write']
    };
}

function getProtectedResourceMetadata(baseUrl) {
    return {
        resource: `${baseUrl}/api/mcp`,
        authorization_servers: [baseUrl],
        scopes_supported: ['mcp:all', 'mcp:read', 'mcp:write'],
        bearer_methods_supported: ['header']
    };
}

// -------------------------------------------------------------
// 2. Dynamic Client Registration (RFC 7591)
// -------------------------------------------------------------
async function handleRegister(req, res, db) {
    const body = req.body || {};
    const clientName = body.client_name || 'MCP Client';
    const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : (body.redirect_uri ? [body.redirect_uri] : []);

    const clientId = `mcp_${crypto.randomBytes(16).toString('hex')}`;
    const clientSecret = `sec_${crypto.randomBytes(24).toString('hex')}`;

    const clientDoc = {
        client_id: clientId,
        client_secret: clientSecret,
        client_name: clientName,
        redirect_uris: redirectUris,
        grant_types: body.grant_types || ['authorization_code', 'refresh_token'],
        response_types: body.response_types || ['code'],
        token_endpoint_auth_method: body.token_endpoint_auth_method || 'none',
        createdAt: new Date()
    };

    await db.collection(CLIENTS_COLL).insertOne(clientDoc);

    return res.status(201).json({
        client_id: clientId,
        client_secret: clientSecret,
        client_name: clientName,
        redirect_uris: redirectUris,
        grant_types: clientDoc.grant_types,
        response_types: clientDoc.response_types,
        token_endpoint_auth_method: clientDoc.token_endpoint_auth_method
    });
}

// -------------------------------------------------------------
// 3. Authorization Endpoint (/api/mcp/authorize & /api/mcp/oauth/authorize)
// -------------------------------------------------------------
async function handleAuthorize(req, res, db) {
    const query = req.query || {};
    const body = req.body || {};

    const clientId = query.client_id || body.client_id;
    const redirectUri = query.redirect_uri || body.redirect_uri;
    const state = query.state || body.state || '';
    const codeChallenge = query.code_challenge || body.code_challenge || '';
    const codeChallengeMethod = query.code_challenge_method || body.code_challenge_method || 'S256';
    const scope = query.scope || body.scope || 'mcp:all';

    let clientName = 'AI Connector / MCP Client';
    if (clientId) {
        try {
            const registeredClient = await db.collection(CLIENTS_COLL).findOne({ client_id: clientId });
            if (registeredClient?.client_name) {
                clientName = registeredClient.client_name;
            }
        } catch (_) {}
    }

    if (!redirectUri && req.method !== 'POST') {
        return res.status(400).send('Missing redirect_uri in authorization request.');
    }

    // Process approval submission
    if (req.method === 'POST') {
        const userSecretKey = (body.secret_key || query.secret_key || '').trim();
        const validSecretKey = process.env.MCP_SECRET_KEY;

        let isAuthed = isAuthenticated(req);
        if (!isAuthed && userSecretKey) {
            if (validSecretKey && userSecretKey === validSecretKey) {
                isAuthed = true;
            } else {
                try {
                    isAuthed = await verifyPassword(userSecretKey);
                } catch (_) {
                    isAuthed = false;
                }
            }
        }

        if (!isAuthed) {
            return res.status(401).json({
                error: 'Invalid password or MCP Secret Key. Please check your credentials.'
            });
        }

        if (!redirectUri) {
            return res.status(400).json({ error: 'Missing redirect_uri in authorization request.' });
        }

        const code = `code_${crypto.randomBytes(20).toString('hex')}`;
        const codeDoc = {
            code,
            client_id: clientId,
            client_name: clientName,
            redirect_uri: redirectUri,
            code_challenge: codeChallenge,
            code_challenge_method: codeChallengeMethod,
            scope,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
        };

        await db.collection(CODES_COLL).insertOne(codeDoc);

        const redirectUrl = new URL(redirectUri);
        redirectUrl.searchParams.set('code', code);
        if (state) redirectUrl.searchParams.set('state', state);

        const acceptsJson = req.headers['accept']?.includes('application/json') || req.headers['content-type']?.includes('application/json');
        if (acceptsJson) {
            return res.status(200).json({
                success: true,
                redirect_url: redirectUrl.toString()
            });
        }

        res.writeHead(302, { Location: redirectUrl.toString() });
        return res.end();
    }

    // Client names come from open client registration and the rest from the query string,
    // so everything put into the page is escaped for HTML or for an inline <script>.
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

    // Render Full-Fledged UI with Dark/Light Mode & English/Kannada Locales
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Authorize MCP Client | Prajwal Reddy</title>
    <link rel="icon" href="/hurricane.ico" type="image/x-icon">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Kannada:wght@400;500;600;700&family=Anek+Latin:wght@400;500;600;700&display=swap">
    <style>
        /* Same palette and tokens as the site (src/site.css --g-*, src/admin-theme.css --ui-*),
           laid out like the admin sign-in card. */
        body {
            --g-bg: #FAFAF6;
            --g-surface: #F0EEE7;
            --g-raised: #FFFFFF;
            --g-ink: #1C2A2A;
            --g-ink-rgb: 28, 42, 42;
            --g-mute: #55625F;
            --g-line: #E3DFD4;
            --g-link: #2D6A2B;
            --g-accent: #8C2A1E;
            --g-accent-hover: #74221A;
            --g-danger: #B42318;
            --ui-surface: var(--g-raised);
            --ui-surface-muted: color-mix(in srgb, var(--g-raised) 55%, var(--g-bg));
            --ui-border: var(--g-line);
            --ui-border-input: color-mix(in srgb, var(--g-line) 85%, var(--g-ink));
            --ui-text: var(--g-ink);
            --ui-text-muted: var(--g-mute);
            --ui-placeholder: color-mix(in srgb, var(--g-mute) 60%, var(--g-bg));
            --ui-accent: var(--g-accent);
            --ui-accent-hover: var(--g-accent-hover);
            --ui-accent-text: var(--g-link);
            --ui-success: #2F6B2A;
            --ui-danger: var(--g-danger);
            --ui-danger-soft: color-mix(in srgb, var(--ui-danger) 10%, transparent);
            --ui-danger-border: color-mix(in srgb, var(--ui-danger) 40%, transparent);
            --ui-input-bg: color-mix(in srgb, var(--g-raised) 60%, #FFFFFF);
            --ui-focus-ring: 0 0 0 3px color-mix(in srgb, var(--g-link) 18%, transparent);
            --ui-shadow: 0 1px 2px rgba(var(--g-ink-rgb), 0.04), 0 1px 3px rgba(var(--g-ink-rgb), 0.03);
            --ui-btn-shadow: 0 2px 8px color-mix(in srgb, var(--g-accent) 25%, transparent);
            --ui-radius-lg: 12px;
            --ui-font: 'Anek Latin', 'Anek Kannada', 'Noto Sans Kannada', -apple-system, BlinkMacSystemFont, "Segoe UI", "Nirmala UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            color-scheme: light;
        }
        body.dark-mode {
            --g-bg: #11201F;
            --g-surface: #162927;
            --g-raised: #1B3133;
            --g-ink: #E4ECE7;
            --g-ink-rgb: 228, 236, 231;
            --g-mute: #9AB2AD;
            --g-line: #26403F;
            --g-link: #E0B04E;
            --g-accent: #3F6E48;
            --g-accent-hover: #4C8056;
            --g-danger: #F87171;
            --ui-surface: color-mix(in srgb, var(--g-surface) 60%, var(--g-raised));
            --ui-surface-muted: var(--g-surface);
            --ui-border: rgba(var(--g-ink-rgb), 0.09);
            --ui-border-input: rgba(var(--g-ink-rgb), 0.24);
            --ui-placeholder: color-mix(in srgb, var(--g-mute) 65%, var(--g-bg));
            --ui-success: #8DB07A;
            --ui-danger-soft: color-mix(in srgb, var(--ui-danger) 14%, transparent);
            --ui-input-bg: var(--g-bg);
            --ui-focus-ring: 0 0 0 3px color-mix(in srgb, var(--g-link) 28%, transparent);
            --ui-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
            --ui-btn-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
            color-scheme: dark;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: var(--ui-font);
            background-color: var(--g-bg);
            color: var(--ui-text);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 1.5rem 1rem;
            line-height: 1.5;
        }
        .auth-card {
            background: var(--ui-surface);
            border: 1px solid var(--ui-border);
            border-radius: var(--ui-radius-lg);
            padding: 2.5rem 2.25rem;
            width: 100%;
            max-width: 440px;
            box-shadow: var(--ui-shadow);
        }
        .auth-header h1 {
            font-size: 1.6rem;
            font-weight: 700;
            color: var(--ui-text);
            letter-spacing: -0.01em;
            line-height: 1.2;
            margin-bottom: 0.5rem;
        }
        .auth-subtitle {
            font-size: 0.95rem;
            color: var(--ui-text-muted);
            margin-bottom: 1.5rem;
            line-height: 1.45;
        }
        .client-highlight {
            color: var(--ui-text);
            font-weight: 600;
        }
        .permissions-card {
            background: var(--ui-surface-muted);
            border: 1px solid var(--ui-border);
            border-radius: var(--ui-radius-lg);
            padding: 1rem 1.15rem;
            margin-bottom: 1.5rem;
        }
        .permissions-heading {
            font-size: 0.78rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: var(--ui-text-muted);
            margin-bottom: 0.75rem;
        }
        .permissions-list {
            list-style: none;
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
        }
        .permission-item {
            display: flex;
            align-items: center;
            gap: 0.6rem;
            font-size: 0.95rem;
            color: var(--ui-text);
        }
        .permission-item .check {
            color: var(--ui-success);
            font-weight: 700;
        }
        .input-group {
            margin-bottom: 1.4rem;
        }
        .input-group label {
            display: block;
            font-size: 0.82rem;
            font-weight: 600;
            color: var(--ui-accent-text);
            margin-bottom: 0.45rem;
        }
        .input-wrap {
            position: relative;
        }
        .input-wrap input {
            width: 100%;
            min-height: 42px;
            padding: 0.6rem 2.8rem 0.6rem 0.95rem;
            background: var(--ui-input-bg);
            color: var(--ui-text);
            border: 1.5px solid var(--ui-border-input);
            border-radius: var(--ui-radius-lg);
            font-size: 0.95rem;
            font-family: inherit;
            transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .input-wrap input::placeholder {
            color: var(--ui-placeholder);
        }
        .input-wrap input:focus {
            outline: none;
            border-color: var(--ui-accent-text);
            box-shadow: var(--ui-focus-ring);
        }
        .toggle-pw-btn {
            position: absolute;
            right: 0.6rem;
            top: 50%;
            transform: translateY(-50%);
            background: none;
            border: none;
            border-radius: 6px;
            color: var(--ui-text-muted);
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0.3rem;
        }
        .toggle-pw-btn:hover {
            color: var(--ui-text);
        }
        .error-alert {
            background-color: var(--ui-danger-soft);
            border: 1px solid var(--ui-danger-border);
            color: var(--ui-danger);
            padding: 0.65rem 0.9rem;
            border-radius: 8px;
            font-size: 0.9rem;
            margin-bottom: 1.2rem;
            display: none;
            line-height: 1.4;
        }
        .btn-approve {
            width: 100%;
            min-height: 42px;
            padding: 0.7rem;
            background: var(--ui-accent);
            color: #FFFFFF;
            border: none;
            border-radius: 20px;
            font-size: 0.95rem;
            font-weight: 600;
            font-family: inherit;
            cursor: pointer;
            box-shadow: var(--ui-btn-shadow);
            transition: background-color 0.2s ease, transform 0.2s ease;
        }
        .btn-approve:hover:not(:disabled) {
            background: var(--ui-accent-hover);
            transform: translateY(-1px);
        }
        .btn-approve:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }
        .card-footer {
            margin-top: 1.25rem;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            font-size: 0.85rem;
            color: var(--ui-text-muted);
        }
        .card-footer a {
            color: var(--ui-accent-text);
            text-decoration: none;
            font-weight: 600;
        }
        .card-footer a:hover {
            text-decoration: underline;
        }
        :where(a, button, input):focus-visible {
            outline: 2px solid var(--ui-accent-text);
            outline-offset: 2px;
        }
        .input-wrap input:focus-visible {
            outline: none;
        }
        @media (prefers-reduced-motion: reduce) {
            * { transition-duration: 0.01ms !important; }
        }
    </style>
</head>
<body>
    <div class="auth-card">
        <div class="auth-header">
            <h1 id="ui-title">Authorize MCP Client</h1>
        </div>

        <p class="auth-subtitle" id="ui-subtitle">
            <span class="client-highlight" id="ui-client-name">${escapeHtml(clientName)}</span> is requesting secure connection to your personal website MCP server.
        </p>

        <div class="permissions-card">
            <div class="permissions-heading" id="ui-perms-title">Granted Capabilities</div>
            <ul class="permissions-list">
                <li class="permission-item"><span class="check">✓</span> <span id="perm-notes">Notes &amp; Knowledge Base</span></li>
                <li class="permission-item"><span class="check">✓</span> <span id="perm-todos">Tasks &amp; To-Do Management</span></li>
                <li class="permission-item"><span class="check">✓</span> <span id="perm-budget">Financial Ledger &amp; Budget Stats</span></li>
                <li class="permission-item"><span class="check">✓</span> <span id="perm-crm">Networking Contacts &amp; CRM</span></li>
                <li class="permission-item"><span class="check">✓</span> <span id="perm-cms">Portfolio CMS &amp; Content</span></li>
            </ul>
        </div>

        <div id="error-box" class="error-alert"></div>

        <form id="auth-form">
            <div class="input-group">
                <label for="admin-password" id="ui-label-auth">Password or MCP Secret Key</label>
                <div class="input-wrap">
                    <input
                        id="admin-password"
                        type="password"
                        name="secret_key"
                        placeholder="Enter admin password or secret key"
                        autocomplete="current-password"
                        required
                        autofocus
                    />
                    <button type="button" class="toggle-pw-btn" id="toggle-pw" aria-label="Toggle password visibility">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                </div>
            </div>

            <button type="submit" id="submit-btn" class="btn-approve">
                <span id="ui-btn-text">Approve &amp; Connect</span>
            </button>
        </form>

        <div class="card-footer">
            <span id="ui-secure-text">Protected by OAuth 2.0 PKCE.</span>
            <a href="/" id="ui-cancel-link">Return to Website</a>
        </div>
    </div>

    <script>
        const i18n = {
            en: {
                title: 'Authorize MCP Client',
                subtitle: 'is requesting secure connection to your personal website MCP server.',
                permsTitle: 'Granted Capabilities',
                notes: 'Notes & Knowledge Base',
                todos: 'Tasks & To-Do Management',
                budget: 'Financial Ledger & Budget Stats',
                crm: 'Networking Contacts & CRM',
                cms: 'Portfolio CMS & Content',
                labelAuth: 'Password or MCP Secret Key',
                placeholder: 'Enter admin password or secret key',
                btnText: 'Approve & Connect',
                connecting: 'Connecting...',
                approved: 'Approved! Redirecting...',
                secureText: 'Protected by OAuth 2.0 PKCE.',
                cancelLink: 'Return to Website',
                wrongKey: 'Wrong password or MCP secret key.',
                errorFallback: 'Authorization failed. Please check your credentials.'
            },
            kn: {
                title: 'MCP ಜೋಡಣೆಗೆ ಒಪ್ಪಿಗೆ ನೀಡಿ',
                subtitle: 'ನಿಮ್ಮ ಜಾಲತಾಣದ MCP ಪರಿಚಾರಕದೊಂದಿಗೆ ಜೋಡಣೆಗೊಳ್ಳಲು ಕೇಳುತ್ತಿದೆ.',
                permsTitle: 'ಸಿಗುವ ಅನುಮತಿಗಳು',
                notes: 'ಟಿಪ್ಪಣಿಗಳು ಮತ್ತು ತಿಳಿವಿನ ಕಣಜ',
                todos: 'ಕೆಲಸಗಳು ಮತ್ತು ಸಣ್ಣ ಕೆಲಸಗಳು',
                budget: 'ಹಣದ ಲೆಕ್ಕ ಮತ್ತು ಮುಂಗಡಪತ್ರದ ಅಂಕಿಅಂಶಗಳು',
                crm: 'ನಂಟುಗಳು ಮತ್ತು ಹಿಂದಿನ ಮಾತುಕತೆಗಳು',
                cms: 'ಜಾಲತಾಣದ ಒಳವಿಶಯ',
                labelAuth: 'ಗುಪ್ತಪದ ಅಥವಾ MCP ಗುಟ್ಟಿನ ಕೀಲಿ',
                placeholder: 'ಆಡಳಿತದ ಗುಪ್ತಪದ ಅಥವಾ ಗುಟ್ಟಿನ ಕೀಲಿಯನ್ನು ನಮೂದಿಸಿ',
                btnText: 'ಒಪ್ಪಿ ಜೋಡಿಸಿ',
                connecting: 'ಜೋಡಿಸಲಾಗುತ್ತಿದೆ...',
                approved: 'ಒಪ್ಪಿಗೆ ಸಿಕ್ಕಿತು! ಹಿಂದಕ್ಕೆ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...',
                secureText: 'OAuth 2.0 PKCE ಇದನ್ನು ಕಾಪಾಡುತ್ತದೆ.',
                cancelLink: 'ಜಾಲತಾಣಕ್ಕೆ ಮರಳಿ',
                wrongKey: 'ಗುಪ್ತಪದ ಅಥವಾ ಗುಟ್ಟಿನ ಕೀಲಿ ತಪ್ಪಾಗಿದೆ.',
                errorFallback: 'ಒಪ್ಪಿಗೆ ನೀಡಲು ಆಗಲಿಲ್ಲ. ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.'
            }
        };

        // Inherit language setting from existing site localStorage
        const savedLang = localStorage.getItem('language') || localStorage.getItem('site_lang') || 'en';
        const currentLang = (savedLang === 'kn') ? 'kn' : 'en';

        function updateLocale() {
            const t = i18n[currentLang];
            document.documentElement.lang = currentLang;
            document.getElementById('ui-title').textContent = t.title;
            const subtitle = document.getElementById('ui-subtitle');
            const clientEl = document.createElement('span');
            clientEl.className = 'client-highlight';
            clientEl.textContent = ${scriptJson(clientName)};
            subtitle.replaceChildren(clientEl, ' ' + t.subtitle);
            document.getElementById('ui-perms-title').textContent = t.permsTitle;
            document.getElementById('perm-notes').textContent = t.notes;
            document.getElementById('perm-todos').textContent = t.todos;
            document.getElementById('perm-budget').textContent = t.budget;
            document.getElementById('perm-crm').textContent = t.crm;
            document.getElementById('perm-cms').textContent = t.cms;
            document.getElementById('ui-label-auth').textContent = t.labelAuth;
            document.getElementById('admin-password').placeholder = t.placeholder;
            document.getElementById('ui-btn-text').textContent = t.btnText;
            document.getElementById('ui-secure-text').textContent = t.secureText;
            document.getElementById('ui-cancel-link').textContent = t.cancelLink;
        }

        // Inherit theme setting from existing site localStorage or system preferences
        const storedDarkMode = localStorage.getItem('darkMode');
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        const isDarkMode = (storedDarkMode !== null) ? (storedDarkMode === 'true') : (localStorage.getItem('theme') === 'dark' || prefersDark);
        
        if (isDarkMode) {
            document.body.classList.add('dark-mode');
        } else {
            document.body.classList.remove('dark-mode');
        }

        updateLocale();

        // Password visibility toggle
        const togglePw = document.getElementById('toggle-pw');
        const pwInput = document.getElementById('admin-password');
        const eyeIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
        const eyeOffIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

        togglePw.addEventListener('click', () => {
            const isPw = pwInput.type === 'password';
            pwInput.type = isPw ? 'text' : 'password';
            togglePw.innerHTML = isPw ? eyeOffIcon : eyeIcon;
        });

        // Form submission
        const form = document.getElementById('auth-form');
        const errorBox = document.getElementById('error-box');
        const submitBtn = document.getElementById('submit-btn');

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            errorBox.style.display = 'none';
            submitBtn.disabled = true;
            document.getElementById('ui-btn-text').textContent = i18n[currentLang].connecting;

            const payload = {
                client_id: ${scriptJson(clientId || '')},
                redirect_uri: ${scriptJson(redirectUri || '')},
                state: ${scriptJson(state || '')},
                code_challenge: ${scriptJson(codeChallenge || '')},
                code_challenge_method: ${scriptJson(codeChallengeMethod || '')},
                scope: ${scriptJson(scope || '')},
                approved: 'true',
                secret_key: pwInput.value
            };

            try {
                const res = await fetch('/api/mcp/authorize', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const data = await res.json();
                if (res.ok && data.redirect_url) {
                    document.getElementById('ui-btn-text').textContent = i18n[currentLang].approved;
                    window.location.href = data.redirect_url;
                } else {
                    // The server's messages are English only, so show this page's own text in the reader's language.
                    errorBox.textContent = res.status === 401 ? i18n[currentLang].wrongKey : i18n[currentLang].errorFallback;
                    errorBox.style.display = 'block';
                    submitBtn.disabled = false;
                    document.getElementById('ui-btn-text').textContent = i18n[currentLang].btnText;
                }
            } catch (err) {
                errorBox.textContent = i18n[currentLang].errorFallback;
                errorBox.style.display = 'block';
                submitBtn.disabled = false;
                document.getElementById('ui-btn-text').textContent = i18n[currentLang].btnText;
            }
        });
    </script>
</body>
</html>`);
}

// -------------------------------------------------------------
// 4. Token Endpoint (/api/mcp/token & /api/mcp/oauth/token)
// -------------------------------------------------------------
async function handleToken(req, res, db) {
    const body = req.body || {};
    const grantType = body.grant_type || 'authorization_code';

    if (grantType === 'authorization_code') {
        const { code, redirect_uri, code_verifier } = body;

        if (!code) {
            return res.status(400).json({ error: 'invalid_request', error_description: 'Missing code' });
        }

        const codeDoc = await db.collection(CODES_COLL).findOne({ code });
        if (!codeDoc) {
            return res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid or expired authorization code' });
        }

        // Validate expiry
        if (new Date() > new Date(codeDoc.expiresAt)) {
            await db.collection(CODES_COLL).deleteOne({ _id: codeDoc._id });
            return res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code has expired' });
        }

        // Validate PKCE if challenge was set
        if (codeDoc.code_challenge && code_verifier) {
            const isValid = verifyCodeChallenge(code_verifier, codeDoc.code_challenge, codeDoc.code_challenge_method);
            if (!isValid) {
                return res.status(400).json({ error: 'invalid_grant', error_description: 'PKCE verification failed' });
            }
        }

        // Delete used auth code (single use)
        await db.collection(CODES_COLL).deleteOne({ _id: codeDoc._id });

        // Issue Access Token & Refresh Token
        const accessToken = `mcp_oauth_${crypto.randomBytes(32).toString('hex')}`;
        const refreshToken = `mcp_ref_${crypto.randomBytes(32).toString('hex')}`;
        const expiresIn = 31536000; // 1 year

        const tokenDoc = {
            access_token: accessToken,
            refresh_token: refreshToken,
            client_id: codeDoc.client_id,
            client_name: codeDoc.client_name || 'MCP Client',
            scope: codeDoc.scope || 'mcp:all',
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + expiresIn * 1000)
        };

        await db.collection(TOKENS_COLL).insertOne(tokenDoc);

        return res.status(200).json({
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: expiresIn,
            refresh_token: refreshToken,
            scope: codeDoc.scope || 'mcp:all'
        });
    }

    if (grantType === 'refresh_token') {
        const { refresh_token } = body;
        const tokenDoc = await db.collection(TOKENS_COLL).findOne({ refresh_token });
        if (!tokenDoc) {
            return res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid refresh token' });
        }

        const newAccessToken = `mcp_oauth_${crypto.randomBytes(32).toString('hex')}`;
        const expiresIn = 31536000;

        await db.collection(TOKENS_COLL).updateOne(
            { _id: tokenDoc._id },
            { $set: { access_token: newAccessToken, updatedAt: new Date() } }
        );

        return res.status(200).json({
            access_token: newAccessToken,
            token_type: 'Bearer',
            expires_in: expiresIn,
            scope: tokenDoc.scope || 'mcp:all'
        });
    }

    return res.status(400).json({ error: 'unsupported_grant_type', error_description: `Grant type ${grantType} is not supported` });
}

// -------------------------------------------------------------
// 5. Admin Token Management (/api/mcp/tokens)
// -------------------------------------------------------------
async function handleTokensManagement(req, res, db) {
    if (!isAuthenticated(req)) {
        const authHeader = req.headers['authorization'] || '';
        const apiKey = req.headers['x-api-key'] || '';
        const validKey = process.env.MCP_SECRET_KEY;
        const provided = authHeader.replace(/^Bearer\s+/i, '').trim() || String(apiKey).trim();

        if (!validKey || !provided || provided !== validKey) {
            return res.status(401).json({ error: 'Unauthorized: Admin authentication required.' });
        }
    }

    if (req.method === 'GET') {
        const tokens = await db.collection(TOKENS_COLL).find({}).sort({ createdAt: -1 }).toArray();
        const clients = await db.collection(CLIENTS_COLL).find({}).sort({ createdAt: -1 }).toArray();

        const safeTokens = tokens.map(t => ({
            id: t._id.toString(),
            client_id: t.client_id,
            client_name: t.client_name || 'MCP Client',
            scope: t.scope,
            token_prefix: t.access_token ? `${t.access_token.slice(0, 14)}...` : '',
            createdAt: t.createdAt,
            expiresAt: t.expiresAt
        }));

        return res.status(200).json({
            tokens: safeTokens,
            clients: clients.map(c => ({
                id: c._id.toString(),
                client_id: c.client_id,
                client_name: c.client_name,
                redirect_uris: c.redirect_uris,
                createdAt: c.createdAt
            }))
        });
    }

    if (req.method === 'POST' || req.method === 'DELETE') {
        const tokenId = req.body?.tokenId || req.query?.id;
        if (!tokenId) {
            return res.status(400).json({ error: 'tokenId is required.' });
        }

        try {
            const query = ObjectId.isValid(tokenId) ? { _id: new ObjectId(tokenId) } : { access_token: tokenId };
            const delRes = await db.collection(TOKENS_COLL).deleteOne(query);
            return res.status(200).json({ success: true, deletedCount: delRes.deletedCount });
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}

// -------------------------------------------------------------
// Main OAuth Handler
// -------------------------------------------------------------
module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const pathname = req.routePath || new URL(req.url, 'http://localhost').pathname;
    const baseUrl = getBaseUrl(req);

    // 1. Discovery Endpoints (also the RFC 9728 forms with the resource path appended)
    if (pathname.includes('/oauth-authorization-server')) {
        return res.status(200).json(getDiscoveryMetadata(baseUrl));
    }

    if (pathname.includes('/oauth-protected-resource')) {
        return res.status(200).json(getProtectedResourceMetadata(baseUrl));
    }

    const db = await connectToDatabase();

    // 2. Admin Token Management
    if (pathname === '/api/mcp/tokens' || pathname === '/api/mcp/tokens/revoke') {
        return await handleTokensManagement(req, res, db);
    }

    // 3. Dynamic Client Registration
    if (pathname.endsWith('/register') && req.method === 'POST') {
        return await handleRegister(req, res, db);
    }

    // 4. Authorization Endpoint
    if (pathname.endsWith('/authorize')) {
        return await handleAuthorize(req, res, db);
    }

    // 5. Token Endpoint
    if (pathname.endsWith('/token') && req.method === 'POST') {
        return await handleToken(req, res, db);
    }

    return res.status(404).json({ error: 'Not Found', path: pathname });
};

module.exports.getDiscoveryMetadata = getDiscoveryMetadata;
module.exports.getProtectedResourceMetadata = getProtectedResourceMetadata;
