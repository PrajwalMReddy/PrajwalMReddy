const fs = require('fs');
const http = require('http');
const path = require('path');

function loadEnvironment() {
    const envPath = path.resolve(
        __dirname,
        '..',
        '.env'
    );

    if (!fs.existsSync(envPath)) {
        return;
    }

    for (const line of fs
        .readFileSync(envPath, 'utf8')
        .split(/\r?\n/)) {
        const match = line.match(
            /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/
        );

        if (
            !match ||
            process.env[match[1]] !== undefined
        ) {
            continue;
        }

        let value = match[2];

        if (
            (value.startsWith('"') &&
                value.endsWith('"')) ||
            (value.startsWith("'") &&
                value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }

        process.env[match[1]] = value;
    }
}

loadEnvironment();

// Clear lib/ and services/ from the require cache so edits apply without a restart.
// lib/db.js stays cached so the MongoDB connection is reused.
function loadRouter() {
    const libDir = path.resolve(__dirname, '..', 'lib').toLowerCase();
    const servicesDir = path.resolve(__dirname, '..', 'services').toLowerCase();
    const dbPath = path.resolve(__dirname, '..', 'lib', 'db.js').toLowerCase();
    Object.keys(require.cache).forEach((key) => {
        const resolvedKey = path.resolve(key).toLowerCase();
        if ((resolvedKey.startsWith(libDir) || resolvedKey.startsWith(servicesDir)) && resolvedKey !== dbPath) {
            delete require.cache[key];
        }
    });
    return require('../lib/router');
}

function addVercelResponseHelpers(res) {
    res.status = (code) => {
        if (!res.headersSent) {
            res.statusCode = code;
        }
        return res;
    };

    res.send = (data) => {
        if (!res.headersSent) {
            res.end(data);
        }
        return res;
    };

    res.json = (data) => {
        if (res.headersSent) {
            if (!res.writableEnded) {
                res.end(JSON.stringify(data));
            }
            return res;
        }
        if (!res.getHeader('Content-Type')) {
            res.setHeader(
                'Content-Type',
                'application/json; charset=utf-8'
            );
        }

        res.end(JSON.stringify(data));

        return res;
    };
}

// Same routes as production (lib/router.js), with the request body parsed as JSON like Vercel does
const server = http.createServer(async (req, res) => {
    addVercelResponseHelpers(res);
    const { dispatch, setSecurityHeaders } = loadRouter();
    setSecurityHeaders(res);

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    try {
        const chunks = [];
        for await (const chunk of req) {
            chunks.push(chunk);
        }
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const contentType = String(req.headers['content-type'] || '');
        if (!rawBody) {
            req.body = {};
        } else if (contentType.includes('application/x-www-form-urlencoded')) {
            req.body = Object.fromEntries(new URLSearchParams(rawBody));
        } else {
            try {
                req.body = JSON.parse(rawBody);
            } catch {
                return res.status(400).json({ error: 'Invalid JSON request body' });
            }
        }

        await dispatch(req, res, url.pathname, Object.fromEntries(url.searchParams));
    } catch (error) {
        console.error('Local API error:', error);
        if (!res.headersSent && !res.writableEnded) {
            res.status(500).json({ error: 'Internal server error' });
        } else if (!res.writableEnded) {
            res.end();
        }
    }
});

const port = Number(
    process.env.PORT || 3000
);

server.listen(port, () => {
    console.log(
        `Local API server listening on http://localhost:${port}`
    );
});

async function gracefulShutdown() {
    if (global.__mongoState && global.__mongoState.cachedClient) {
        try {
            await global.__mongoState.cachedClient.close();
        } catch (_) {}
    }
    process.exit(0);
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
