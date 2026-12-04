/**
 * Calls the site's own API handlers in-process, signed in as the admin, so MCP tools read and
 * write data through exactly the same rules as the website (validation, numbering, linked
 * follow-up tasks...). Nothing goes over the network.
 *
 *   const api = createInternalApi();
 *   const todos = await api.get('/api/todos');
 *   await api.put(`/api/notes/${id}`, { title: 'New title' });
 *
 * Throws ApiError (with .status and .data) when the handler answers 4xx/5xx.
 */

const { COOKIE_NAME, createToken } = require('./auth');

class ApiError extends Error {
    constructor(message, status, data) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.data = data;
    }
}

// The parts of a Vercel/Node response that the handlers use
class CapturedResponse {
    constructor() {
        this.statusCode = 200;
        this.headers = {};
        this.body = undefined;
        this.headersSent = false;
        this.writableEnded = false;
    }

    setHeader(name, value) {
        this.headers[String(name).toLowerCase()] = value;
        return this;
    }

    getHeader(name) {
        return this.headers[String(name).toLowerCase()];
    }

    status(code) {
        this.statusCode = code;
        return this;
    }

    json(data) {
        this.body = data;
        this.headersSent = true;
        this.writableEnded = true;
        return this;
    }

    send(data) {
        if (typeof data === 'string') {
            try {
                this.body = JSON.parse(data);
            } catch {
                this.body = data;
            }
        } else {
            this.body = data;
        }
        this.headersSent = true;
        this.writableEnded = true;
        return this;
    }

    end(data) {
        return this.send(data);
    }

    writeHead(code, headers = {}) {
        this.statusCode = code;
        Object.entries(headers).forEach(([k, v]) => this.setHeader(k, v));
        return this;
    }
}

function createInternalApi() {
    const cookie = `${COOKIE_NAME}=${createToken()}`;

    async function request(method, path, body) {
        const { dispatch } = require('./router');
        const url = new URL(path, 'http://internal');
        const req = {
            method,
            url: url.pathname + url.search,
            headers: { cookie, host: 'internal', 'content-type': 'application/json' },
            socket: { remoteAddress: '127.0.0.1' },
            body: body === undefined ? {} : body,
            on() {},
        };
        const res = new CapturedResponse();
        await dispatch(req, res, url.pathname, Object.fromEntries(url.searchParams));

        if (res.statusCode >= 400) {
            const message = (res.body && (res.body.error || res.body.message)) || `Request failed (${res.statusCode})`;
            throw new ApiError(message, res.statusCode, res.body);
        }
        return res.body;
    }

    return {
        get: (path) => request('GET', path),
        post: (path, body) => request('POST', path, body),
        put: (path, body) => request('PUT', path, body),
        delete: (path) => request('DELETE', path),
    };
}

module.exports = { createInternalApi, ApiError };
