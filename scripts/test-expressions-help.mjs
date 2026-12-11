/**
 * The expressions reference dialog (src/components/admin/notes/NoteExpressionsHelp.js) is built
 * from the language's own lists. This checks its words keep up: every built-in sits in exactly
 * one section and every built-in and widget output has a description in every language.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (rel) => import(pathToFileURL(join(root, rel)).href);

const { BUILTINS } = await load('src/components/admin/notes/noteExpressions.js');
const { WIDGET_OUTPUTS } = await load('src/components/admin/notes/noteLinks.js');
const { adminNoteExpressions } = await load('src/locales/admin/noteExpressions.js');

// The dialog is JSX, so read its section table as text rather than importing it.
const source = readFileSync(join(root, 'src/components/admin/notes/NoteExpressionsHelp.js'), 'utf8');
const groupsText = source.match(/export const BUILTIN_GROUPS = \{([\s\S]*?)\};/)[1];
const grouped = [...groupsText.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);

let failed = 0;
const check = (name, ok) => {
    if (!ok) {
        failed += 1;
        console.log(`  FAIL ${name}`);
    }
};

// Function names are snake_case: lower-case words joined by underscores (add_days, starts_with).
Object.keys(BUILTINS).forEach((name) => check(`${name} is snake_case`, /^[a-z]+(_[a-z]+)*$/.test(name)));
Object.keys(BUILTINS).forEach((name) => check(`${name} is in exactly one section`, grouped.filter((g) => g === name).length === 1));
grouped.forEach((name) => check(`section entry ${name} is a built-in`, Boolean(BUILTINS[name])));

const outputKeys = [
    ...Object.entries(WIDGET_OUTPUTS).flatMap(([widget, list]) => Object.keys(list).map((name) => `${widget}_${name}`)),
    'table_column',
    'table_cell',
];
Object.entries(adminNoteExpressions).forEach(([lang, strings]) => {
    const help = strings.notesSection.expressionsHelp;
    Object.keys(BUILTINS).forEach((name) => check(`${lang}: built-in ${name} has a description`, Boolean(help.builtins[name])));
    outputKeys.forEach((key) => check(`${lang}: output ${key} has a description`, Boolean(help.outputs[key])));
    Object.keys(help.builtins).forEach((name) => check(`${lang}: ${name} is still a built-in`, Boolean(BUILTINS[name])));
    Object.keys(help.outputs).forEach((key) => check(`${lang}: ${key} is still an output`, outputKeys.includes(key)));
});

console.log(`expressions reference: ${failed ? `${failed} failed` : 'all words present'}`);
process.exit(failed ? 1 : 0);
