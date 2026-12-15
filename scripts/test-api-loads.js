/**
 * Every server file can be read: a syntax error in one (an unescaped quote in a tool's
 * description) takes down every route that loads it, and Vercel only says
 * FUNCTION_INVOCATION_FAILED. Each .js file under api/ and lib/ is compiled without being run,
 * and the MCP server and its catalog are loaded for real.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');

const root = path.join(__dirname, '..');
const files = [];
const walk = (dir) => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.js')) files.push(full);
    });
};
['api', 'lib'].forEach((dir) => walk(path.join(root, dir)));

let failed = 0;
files.forEach((file) => {
    try {
        new vm.Script(Module.wrap(fs.readFileSync(file, 'utf8')), { filename: file });
    } catch (err) {
        failed += 1;
        console.log(`  FAIL ${path.relative(root, file)}: ${err.message}`);
    }
});

try {
    require('../lib/router');
    require('../lib/api-handlers/mcp');
    const catalog = require('../lib/mcp/catalog');
    if (typeof catalog.toolDefinitions !== 'function' || typeof catalog.callTool !== 'function') throw new Error('the catalog has no tools');
} catch (err) {
    failed += 1;
    console.log(`  FAIL MCP server loads: ${err.message}`);
}

console.log(`api loads: ${files.length} files, ${failed} failed`);
process.exit(failed ? 1 : 0);
