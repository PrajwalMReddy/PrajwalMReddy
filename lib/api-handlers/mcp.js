/**
 * Remote MCP server at /api/mcp (JSON-RPC 2.0 over HTTP POST; responses are plain JSON).
 * Tools, resources and prompts come from lib/mcp/catalog.js, shared with the local server.
 *
 *   POST /api/mcp                 JSON-RPC: initialize, ping, tools/*, resources/*, prompts/*
 *   GET  /api/mcp/sse             legacy SSE endpoint announcement (older clients)
 *   GET  /api/mcp, /info, /discovery, /.well-known/mcp   server description (no sign-in needed)
 *   GET  /api/mcp/tools|resources|prompts                 plain JSON lists (signed in)
 *
 * Sign-in: an OAuth access token from /api/mcp/token (how Claude connects), the MCP_SECRET_KEY /
 * MCP_API_KEY as a Bearer token or x-api-key header, or the admin session cookie.
 */

const { connectToDatabase } = require('../db');
const { isAuthenticated } = require('../auth');
const catalog = require('../mcp/catalog');
const { getDiscoveryMetadata, getProtectedResourceMetadata } = require('./oauth');

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

function getBaseUrl(req) {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers.host || 'www.prajwalmreddy.com';
    return `${proto}://${host}`;
}

function readToken(req) {
    const authHeader = String(req.headers.authorization || '').trim();
    if (authHeader.toLowerCase().startsWith('bearer ')) return authHeader.slice(7).trim();
    if (authHeader) return authHeader;
    if (req.headers['x-api-key']) return String(req.headers['x-api-key']).trim();
    // Older setups put the key in the URL; still accepted, but headers are preferred
    return String(req.query?.key || req.query?.apiKey || '').trim();
}

async function isAuthorized(req) {
    const token = readToken(req);
    if (token) {
        const keys = [process.env.MCP_SECRET_KEY, process.env.MCP_API_KEY].filter(Boolean);
        if (keys.includes(token)) return true;
        try {
            const db = await connectToDatabase();
            const doc = await db.collection('oauth_tokens').findOne({ access_token: token });
            if (doc && (!doc.expiresAt || new Date() < new Date(doc.expiresAt))) return true;
        } catch (err) {
            console.error('MCP token lookup failed:', err.message);
        }
    }
    return isAuthenticated(req);
}

function describeServer(baseUrl) {
    return {
        ...catalog.SERVER_INFO,
        status: 'online',
        description: catalog.INSTRUCTIONS,
        protocolVersions: SUPPORTED_PROTOCOL_VERSIONS,
        endpoints: {
            mcp: `${baseUrl}/api/mcp`,
            sse: `${baseUrl}/api/mcp/sse`,
            tools: `${baseUrl}/api/mcp/tools`,
            resources: `${baseUrl}/api/mcp/resources`,
            prompts: `${baseUrl}/api/mcp/prompts`,
            authorize: `${baseUrl}/api/mcp/authorize`,
            token: `${baseUrl}/api/mcp/token`,
            register: `${baseUrl}/api/mcp/register`,
        },
        tools: catalog.toolDefinitions().map((t) => t.name),
        resources: catalog.resourceDefinitions().map((r) => r.uri),
        prompts: catalog.promptDefinitions().map((p) => p.name),
    };
}

const rpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

async function handleRpc(message) {
    const { id, method, params = {} } = message || {};
    if (!message || message.jsonrpc !== '2.0' || typeof method !== 'string') {
        return rpcError(id, -32600, 'Invalid request');
    }

    // Notifications (no id) get no response
    if (id === undefined || id === null) return null;

    switch (method) {
        case 'initialize': {
            const requested = params.protocolVersion;
            return rpcResult(id, {
                protocolVersion: SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : SUPPORTED_PROTOCOL_VERSIONS[0],
                serverInfo: catalog.SERVER_INFO,
                capabilities: { tools: {}, resources: {}, prompts: {} },
                instructions: catalog.INSTRUCTIONS,
            });
        }
        case 'ping':
            return rpcResult(id, {});
        case 'tools/list':
            return rpcResult(id, { tools: catalog.toolDefinitions() });
        case 'tools/call':
            if (!params.name) return rpcError(id, -32602, 'Missing tool name');
            return rpcResult(id, await catalog.callTool(params.name, params.arguments || {}));
        case 'resources/list':
            return rpcResult(id, { resources: catalog.resourceDefinitions() });
        case 'resources/templates/list':
            return rpcResult(id, { resourceTemplates: [] });
        case 'resources/read':
            if (!params.uri) return rpcError(id, -32602, 'Missing uri');
            try {
                return rpcResult(id, await catalog.readResource(params.uri));
            } catch (err) {
                return rpcError(id, -32602, err.message);
            }
        case 'prompts/list':
            return rpcResult(id, { prompts: catalog.promptDefinitions() });
        case 'prompts/get':
            try {
                return rpcResult(id, await catalog.getPrompt(params.name, params.arguments || {}));
            } catch (err) {
                return rpcError(id, -32602, err.message);
            }
        default:
            return rpcError(id, -32601, `Method not found: ${method}`);
    }
}

module.exports = async function mcpHandler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key, Mcp-Session-Id, Mcp-Protocol-Version');
    if (req.method === 'OPTIONS') return res.status(204).end();

    const baseUrl = getBaseUrl(req);
    const pathname = req.routePath || new URL(req.url, baseUrl).pathname.replace(/\/+$/, '');
    res.setHeader('Link', `<${baseUrl}/.well-known/oauth-authorization-server>; rel="oauth-authorization-server", <${baseUrl}/.well-known/oauth-protected-resource>; rel="oauth-protected-resource"`);

    // Sign-in discovery, for clients that look for it under the MCP path
    if (pathname.endsWith('/oauth-authorization-server')) return res.status(200).json(getDiscoveryMetadata(baseUrl));
    if (pathname.endsWith('/oauth-protected-resource')) return res.status(200).json(getProtectedResourceMetadata(baseUrl));

    const isRpc = req.method === 'POST' && pathname === '/api/mcp';
    const isPublicInfo = req.method === 'GET' && ['/.well-known/mcp', '/.well-known/mcp.json', '/api/mcp/discovery', '/api/mcp/info'].includes(pathname);
    if (isPublicInfo) return res.status(200).json(describeServer(baseUrl));

    if (!(await isAuthorized(req))) {
        res.setHeader('WWW-Authenticate', `Bearer resource_metadata="${baseUrl}/.well-known/oauth-protected-resource"`);
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Sign in through OAuth (see /.well-known/oauth-authorization-server) or send an API key as a Bearer token.',
        });
    }

    try {
        if (isRpc) {
            const body = req.body;
            if (Array.isArray(body)) {
                const replies = (await Promise.all(body.map(handleRpc))).filter(Boolean);
                return replies.length ? res.status(200).json(replies) : res.status(202).end();
            }
            const reply = await handleRpc(body);
            return reply ? res.status(200).json(reply) : res.status(202).end();
        }

        if (req.method === 'GET') {
            if (pathname === '/api/mcp/tools') {
                const tools = catalog.toolDefinitions();
                return res.status(200).json({ count: tools.length, tools });
            }
            if (pathname === '/api/mcp/resources') {
                if (req.query.uri) return res.status(200).json(await catalog.readResource(req.query.uri));
                const resources = catalog.resourceDefinitions();
                return res.status(200).json({ count: resources.length, resources });
            }
            if (pathname === '/api/mcp/prompts') {
                const prompts = catalog.promptDefinitions();
                return res.status(200).json({ count: prompts.length, prompts });
            }

            const wantsSse = pathname === '/api/mcp/sse' || String(req.headers.accept || '').includes('text/event-stream');
            if (wantsSse) {
                // Responses come back on the POST itself, so this only tells older clients where to post
                res.writeHead(200, {
                    'Content-Type': 'text/event-stream',
                    'Cache-Control': 'no-cache, no-transform',
                    Connection: 'keep-alive',
                    'X-Accel-Buffering': 'no',
                });
                res.write(`event: endpoint\ndata: ${baseUrl}/api/mcp\n\n`);
                const keepAlive = setInterval(() => {
                    if (!res.writableEnded) res.write(': keep-alive\n\n');
                }, 15000);
                req.on('close', () => clearInterval(keepAlive));
                return undefined;
            }

            if (pathname === '/api/mcp') return res.status(200).json(describeServer(baseUrl));
        }

        if (req.method === 'DELETE' && pathname === '/api/mcp') {
            // No server-side sessions to end
            return res.status(200).json({ ok: true });
        }

        return res.status(pathname === '/api/mcp' ? 405 : 404).json({ error: pathname === '/api/mcp' ? 'Method not allowed' : 'Not found', path: pathname });
    } catch (err) {
        console.error('MCP error:', err);
        return res.status(500).json(rpcError(req.body?.id, -32603, err.message || 'Internal error'));
    }
};
