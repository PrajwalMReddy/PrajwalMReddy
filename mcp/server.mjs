#!/usr/bin/env node
/**
 * Local MCP server over stdio (npm run mcp). Offers exactly the same tools, resources and
 * prompts as the remote server at /api/mcp: both come from lib/mcp/catalog.js and work
 * through the site's own API handlers. Reads MONGODB_URI and JWT_SECRET from .env.
 */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
    CallToolRequestSchema,
    GetPromptRequestSchema,
    ListPromptsRequestSchema,
    ListResourcesRequestSchema,
    ListToolsRequestSchema,
    ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
require('dotenv').config({ path: path.join(root, '.env'), quiet: true });

const catalog = require('../lib/mcp/catalog.js');

const server = new Server(catalog.SERVER_INFO, {
    capabilities: { tools: {}, resources: {}, prompts: {} },
    instructions: catalog.INSTRUCTIONS,
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: catalog.toolDefinitions() }));
server.setRequestHandler(CallToolRequestSchema, async (request) =>
    catalog.callTool(request.params.name, request.params.arguments || {})
);
server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: catalog.resourceDefinitions() }));
server.setRequestHandler(ReadResourceRequestSchema, async (request) => catalog.readResource(request.params.uri));
server.setRequestHandler(ListPromptsRequestSchema, async () => ({ prompts: catalog.promptDefinitions() }));
server.setRequestHandler(GetPromptRequestSchema, async (request) =>
    catalog.getPrompt(request.params.name, request.params.arguments || {})
);

async function shutdown() {
    try {
        await global.__mongoState?.cachedClient?.close();
    } catch (_) {
        // closing anyway
    }
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await server.connect(new StdioServerTransport());
console.error('Website MCP server running on stdio');
