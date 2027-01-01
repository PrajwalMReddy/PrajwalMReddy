/**
 * Tests for FireScript, the linked-field language (src/components/admin/notes/fireScript.js,
 * noteLinks.js), and for its reference, doc/firescript.md:
 *  - every ```expr example in the doc runs and gives the result written next to it;
 *  - the doc's output, input, built-in and error tables match the code;
 *  - the parser, interpreter and note-wide resolution behave (precedence, scoping, lambdas,
 *    types, limits, loops).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (rel) => import(pathToFileURL(join(root, rel)).href);

const expr = await load('src/components/admin/notes/fireScript.js');
const links = await load('src/components/admin/notes/noteLinks.js');
const { habitDays, withHabitDay } = await load('src/components/admin/notes/noteHabits.js');
const { evaluate, formatValue, typeOfExpression, BUILTINS, BUILTIN_ALIASES, ERROR_CODES, STEP_LIMIT } = expr;
const { evaluateInNote, resolveNoteLinks, WIDGET_OUTPUTS, LINKABLE_INPUTS, COLOR_INPUT, TABLE_COLUMN_OUTPUT, TABLE_CELL_INPUT, TABLE_HEADER_INPUT, TABLE_CELL_OUTPUT, toStoredExpression, toDisplayExpression } = links;

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
    if (ok) {
        passed += 1;
    } else {
        failed += 1;
        console.log(`  FAIL ${name}${detail ? `\n       ${detail}` : ''}`);
    }
};

/* ---------- the sample note the doc's examples run against ---------- */

const NOW = new Date(2026, 11, 11, 12, 0).getTime();
const sample = [
    { id: 'chapters', type: 'todo', label: 'Chapters', todos: ['1', '2', '3', '4', '5'].map((n, i) => ({ id: n, text: `Chapter ${n}`, checked: i < 3 })) },
    {
        id: 'study',
        type: 'habit',
        label: 'Study',
        habitMonth: '2026-12',
        habitDays: {
            ...Object.fromEntries(['01', '02', '03', '08', '09', '10', '11'].map((d) => [`2026-12-${d}`, { done: true }])),
            '2026-12-05': { note: 'ill' },
        },
    },
    { id: 'exam', type: 'countdown', label: 'Exam', dateTime: '2026-12-25T09:00' },
    { id: 'pages', type: 'counter', label: 'Pages', counterValue: 120 },
    { id: 'shopping', type: 'list', label: 'Shopping', text: 'Milk\nEggs\n\nBread' },
    { id: 'week', type: 'heading', label: 'Week', text: 'Week 50' },
    { id: 'essay', type: 'progress', label: 'Essay', value: 40 },
    { id: 'hours', type: 'table', label: 'Hours', rows: [['Day', 'Hours', 'Pages'], ['Mon', '2', '10'], ['Tue', '3.5', '25'], ['Wed', '1', '0'], ['Thu', '4', '30']] },
    { id: 'focus', type: 'rating', label: 'Focus', rating: 4 },
    { id: 'stage', type: 'status', label: 'Stage', status: 'Blocked' },
    { id: 'lunch', type: 'picker', label: 'Lunch', pickerOptions: 'Soup\nSalad\nCurry', pickerChoice: 'Curry' },
    { id: 'due', type: 'date', label: 'Due', date: '2027-01-15' },
    {
        id: 'plan',
        type: 'timeline',
        label: 'Plan',
        timelineEvents: [
            { id: 'm1', date: '2026-12-01', title: 'Outline', status: 'completed' },
            { id: 'm2', date: '2026-12-20', title: 'Draft', status: 'in-progress' },
            { id: 'm3', date: '2027-01-10', title: 'Final', status: 'pending' },
        ],
    },
    { id: 'words', type: 'flashcards', label: 'Words', cards: [{ front: 'a', back: 'b' }, { front: 'c', back: 'd' }, { front: 'e', back: 'f' }] },
];

// Works an expression out in the sample note, the way a link would.
const run = (source) => evaluateInNote(sample, source, { now: NOW });

/* ---------- 1. every example in the doc ---------- */

const doc = readFileSync(join(root, 'doc/firescript.md'), 'utf8');
// A ```definitions block holds a note's definitions; the ```expr blocks after it, up to the next
// heading, run with them.
const exampleBlocks = [];
let docDefinitions = '';
// Sections start at a heading; a # inside a code block is a FireScript comment, not one.
let inFence = false;
const sections = [''];
doc.split('\n').forEach((line) => {
    if (line.startsWith('```')) inFence = !inFence;
    if (!inFence && line.startsWith('#')) sections.push('');
    sections[sections.length - 1] += `${line}\n`;
});
sections.forEach((part) => {
    docDefinitions = '';
    [...part.matchAll(/```(expr|definitions)\r?\n([\s\S]*?)```/g)].forEach(([, kind, body]) => {
        if (kind === 'definitions') docDefinitions = body;
        else exampleBlocks.push({ body, definitions: docDefinitions });
    });
});
let exampleCount = 0;
let definitionsExampleCount = 0;
exampleBlocks.forEach(({ body: block, definitions }) =>
    block
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .forEach((line) => {
            const [source, expected] = line.split('→').map((part) => part.trim());
            exampleCount += 1;
            if (definitions) definitionsExampleCount += 1;
            const { value, error } = definitions ? evaluateInNote(sample, source, { now: NOW, definitions }) : run(source);
            if (links.upgradeExpression(sample, source) !== source) check(`doc example uses no removed output: ${source}`, false);
            if (!definitions && !expected.startsWith('error') && typeOfExpression(source, { typeOfRef: links.outputTypeIn(sample) }).error) check(`doc example fits the struct outputs, not only the old tuples: ${source}`, false);
            if (expected.startsWith('error:')) {
                const code = expected.slice('error:'.length).trim();
                check(`doc example: ${source}`, error && error.code === code, `expected error ${code}, got ${error ? `error ${error.code}` : formatValue(value)}`);
            } else {
                const got = error ? `error ${error.code}` : formatValue(value);
                check(`doc example: ${source}`, got === expected, `expected ${expected}, got ${got}`);
            }
        })
);
check('doc has examples', exampleCount > 60, `found ${exampleCount}`);
check('doc has examples with definitions', definitionsExampleCount >= 8, `found ${definitionsExampleCount}`);
[...doc.matchAll(/```definitions\r?\n([\s\S]*?)```/g)].forEach(([, body]) => {
    const { errors } = links.checkNoteDefinitions(sample, body);
    check('doc definitions have no errors', !errors.length, JSON.stringify(errors));
});

/* ---------- 2. the doc's tables match the code ---------- */

const tableAfter = (marker) => {
    const at = doc.indexOf(marker);
    if (at === -1) return [];
    return doc
        .slice(at)
        .split('\n')
        .slice(1)
        .filter((line, i, all) => line.startsWith('|') && all.slice(0, i).every((l) => l.startsWith('|')))
        .slice(2)
        // Cells split at | but not at \| (a | written inside a cell).
        .map((line) => line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim().replace(/\\\|/g, '|').replace(/^`|`$/g, '')));
};
const WIDGET_NAMES = {
    Checklist: 'todo',
    Text: 'text',
    Heading: 'heading',
    Quote: 'quote',
    Callout: 'callout',
    'Code block': 'code',
    List: 'list',
    'Habit tracker': 'habit',
    'Time log': 'time_log',
    Toggle: 'toggle',
    Countdown: 'countdown',
    Counter: 'counter',
    'Progress bar': 'progress',
    Table: 'table',
    Chart: 'chart',
    Status: 'status',
    Rating: 'rating',
    Picker: 'picker',
    Flashcards: 'flashcards',
    Date: 'date',
    Timeline: 'timeline',
    'World clock': 'world_clock',
    'Voice memo': 'voice',
    Equation: 'equation',
    Map: 'map',
    Link: 'link',
    Image: 'image',
    Sketch: 'sketch',
    'Every widget with a colour': '*',
};

const outputsInDoc = tableAfter('<!-- outputs-table').map(([widget, output, type, description]) => ({ widget: WIDGET_NAMES[widget], output, type, description }));
const { outputType, fieldType } = links;
// noteUtils.js imports without file extensions, so its list is read as text.
const CODE_LANGUAGES = JSON.parse(readFileSync(join(root, 'src/components/admin/notes/noteUtils.js'), 'utf8').match(/export const CODE_LANGUAGES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
const outputsInCode = [
    ...Object.entries(WIDGET_OUTPUTS).flatMap(([widget, outputs]) =>
        Object.entries(outputs).map(([output, spec]) => ({ widget, output, type: outputType(spec), description: spec.description }))
    ),
    { widget: 'table', output: '*column header*', type: outputType(TABLE_COLUMN_OUTPUT), description: TABLE_COLUMN_OUTPUT.description },
    { widget: 'table', output: '*cell address*', type: outputType(TABLE_CELL_OUTPUT), description: TABLE_CELL_OUTPUT.description },
    { widget: '*', output: 'color', type: outputType(links.COLOR_OUTPUT), description: links.COLOR_OUTPUT.description },
];
const key = (row) => `${row.widget}.${row.output}:${row.type}:${row.description}`;
check('doc outputs table matches WIDGET_OUTPUTS', JSON.stringify(outputsInDoc.map(key).sort()) === JSON.stringify(outputsInCode.map(key).sort()),
    `doc: ${outputsInDoc.map(key).join(' / ')}\n       code: ${outputsInCode.map(key).join(' / ')}`);

const inputsInDoc = tableAfter('<!-- inputs-table').map(([widget, input, accepts, notes]) => `${WIDGET_NAMES[widget]}.${input}:${accepts}:${notes}`);
const inputsInCode = [
    ...Object.entries(LINKABLE_INPUTS).flatMap(([widget, inputs]) => Object.entries(inputs).map(([input, spec]) => `${widget}.${input}:${fieldType(spec)}:${spec.description}`)),
    `*.color:${fieldType(COLOR_INPUT)}:${COLOR_INPUT.description}`,
    `table.*cell address*:${fieldType(TABLE_CELL_INPUT)}:${TABLE_CELL_INPUT.description}`,
    `table.*header cell*:${fieldType(TABLE_HEADER_INPUT)}:${TABLE_HEADER_INPUT.description}`,
];
check('doc inputs table matches LINKABLE_INPUTS', JSON.stringify(inputsInDoc.sort()) === JSON.stringify(inputsInCode.sort()),
    `doc: ${inputsInDoc.join(' / ')}\n       code: ${inputsInCode.join(' / ')}`);

Object.entries(BUILTINS).filter(([name]) => !name.startsWith('%')).forEach(([name, spec]) => {
    check(`doc documents ${name}`, doc.includes(`#### \`${name}\``) && spec.signature.split('\n').every((form) => doc.includes(`\`${form}\``)), 'needs a "#### `name`" section with its signature');
    const { value, error } = evaluate(spec.example, { now: NOW });
    // A built-in that draws anew (random, …) shows one possible result: its example need only give a value of that type.
    const fits = spec.draws ? expr.typeOf(value) === expr.typeOf(evaluate(spec.result, { now: NOW }).value) : formatValue(value) === spec.result;
    check(`${name}'s own example`, !error && fits, `${spec.example} gave ${error ? error.code : formatValue(value)}, says ${spec.result}`);
});
Object.keys(BUILTIN_ALIASES).forEach((alias) => check(`doc mentions alias ${alias}`, doc.includes(`\`${alias}\``)));

const errorsInDoc = tableAfter('<!-- errors-table').map(([code]) => code);
check('doc errors table lists every error code', JSON.stringify([...errorsInDoc].sort()) === JSON.stringify([...ERROR_CODES].sort()), `doc: ${errorsInDoc}\n       code: ${ERROR_CODES}`);
check('doc states the step limit', doc.includes(STEP_LIMIT.toLocaleString('en-US')));

/* ---------- 3. the language ---------- */

const is = (source, expected) => {
    const { value, error } = evaluate(source);
    check(source, !error && formatValue(value) === expected, `expected ${expected}, got ${error ? `error ${error.code}` : formatValue(value)}`);
};
const fails = (source, code, where) => {
    const { error } = evaluate(source);
    check(`${source} fails with ${code}`, error && error.code === code, `got ${error ? error.code : 'a value'}`);
    if (where && error) check(`${source} points at ${where}`, source.slice(error.start, error.end) === where, `points at "${source.slice(error.start, error.end)}"`);
};

// precedence and associativity
is('2 + 3 * 4 - 1', '13');
is('2 * 3 + 4 * 5', '26');
is('20 / 2 / 5', '2');
is('17 % 5', '2');
is('-1 % 7', '6');
is('7 % -3', '-2');
is('-7 // 2', '-4');
is('7 // 2', '3');
is('7.5 // 2', '3');
fails('7 // 0', 'divideByZero');
is('2 + 10 % 4 * 3', '8');
is('20 % 7 % 4', '2');
is('5.5 % 2', '1.5');
fails('3 % 0', 'divideByZero', '3 % 0');
is('reduce (%) 100 [7, 4]', '2');
fails('17 mod 5', 'unknownName', 'mod');
is('1 + 2 < 4 && 3 > 2 || false', 'true');
is('!true && false', 'false');
is('-(2 + 3)', '-5');
// let scoping
is('let x = 1 in let y = x + 1 in x + y', '3');
is('let x = 2 in (let x = 10 in x) + x', '12');
fails('(let x = 1 in x) + x', 'unknownName', 'x');
// lambdas and higher-order functions
is('map (fun x -> x * x) [1, 2, 3]', '[1, 4, 9]');
is('filter (fun x -> x > 5) (map (fun x -> x * 3) [1, 2, 3, 4])', '[6, 9, 12]');
is('reduce (fun acc xs -> acc + length xs) 0 [[1, 2], [3]]', '3');
is('let n = 10 in map (fun x -> x + n) [1, 2]', '[11, 12]');
is('map (fun x -> abs x) [1, -2]', '[1, 2]');
is('map (fun xs -> map (fun y -> y * 2) xs) [[1, 2], [3]]', '[[2, 4], [6]]');
is('reduce (fun a b -> a + b) 7 []', '7');
fails('filter (fun x -> x) [1, 2]', 'typeMismatch');
// if
is('if true then 1 else 2', '1');
is('if false then 1 else if true then 2 else 3', '2');
is('if 1 == 1 then 1 else 1 / 0', '1');
fails('if 1 then 2 else 3', 'typeMismatch', '1');
// types
fails('1 + "a"', 'typeMismatch', '"a"');
is('"a" < "b"', 'true');
fails('sum [1, "x"]', 'typeMismatch');
fails('length 5', 'typeMismatch');
// functions are values
fails('fun x -> x', 'typeMismatch', 'fun x -> x');
is('let f x = x + 1 in f 1', '2');
fails('let f x = x x in f f', 'typeMismatch');
fails('[fun x -> x, 1]', 'typeMismatch');
is('(if true then fun x -> x else fun y -> y) 3', '3');
is('(fun x -> x) 1', '1');
fails('map (fun x -> x x) [1]', 'typeMismatch');
is('map abs [1, -2]', '[1, 2]');
is('let s = sum in s [1]', '1');
fails('let total = 3 in total [1]', 'notCallable', 'total');
fails('map 5 [1]', 'typeMismatch');
fails('sum [1] (fun x -> x)', 'wrongArgs');
is('reduce (fun a b -> a + b) 0 [1, 2, 3]', '6');
is('reduce (fun a b -> max a b) 0 [1, 2, 3]', '3');
fails('[abs] < [abs]', 'typeMismatch');
fails('string abs', 'typeMismatch', 'string abs');
fails('random abs', 'typeMismatch');
// let f(x) = …, partial application and currying
is('let f a b = a - b in [f 5 2, f 5 2]', '[3, 3]');
is('let f a = fun b -> a - b in f 5 2', '3');
is('let k () = 7 in k ()', '7');
is('let over = (fun f -> map f [1, 2]) in over (fun x -> x * 5)', '[5, 10]');
is('let add a b = a + b in reduce (fun total f -> f total) 0 (map add [1, 2, 3])', '6');
fails('let f a = a in f 1 2', 'wrongArgs');
fails('map (fun a b -> a) [1]', 'typeMismatch');
fails('let f a b = a in f 1', 'typeMismatch');
// syntax: fun, let f x =, application by juxtaposition, [a; b]
is('let double x = x * 2 in double 21', '42');
is('(fun x y -> x - y) 10 3', '7');
is('map (fun x -> x * 10) [1, 2, 3]', '[10, 20, 30]');
is('let add a b = a + b in [add 1 2, add 1 2]', '[3, 3]');
is('let rec fact n = if n <= 1 then 1 else n * fact (n - 1) in fact 5', '120');
is('let k () = 7 in [k (), k ()]', '[7, 7]');
is('(fun () -> 4) ()', '4');
is('let f x y z = x + y + z in f 1 2 3', '6');
is('let compose f g = fun x -> f (g x) in compose sqrt abs (-16)', '4');
is('round 3.14159 2', '3.14');
is('length "abc" + 1', '4');
is('-abs (-3)', '-3');
is('upper "a" == "A"', 'true');
is('1 != 2', 'true');
is('sum [1, 2] * 2', '6');
is('[[1, 2], [3]][1][0]', '3');
is('let a = 2 in let b = 3 in a * b', '6');
is('true && !false || false', 'true');
is('7 % 3', '1');
is('-1 % 7', '6');
is('"Week " + string 3', '"Week 3"');
fails('"a" + 1', 'typeMismatch', '1');
is('[1, 2]', '[1, 2]');
is('abs (-2)', '2');
// == and != compare any two values of one type, functions included
is('1 == 1', 'true');
is('[1, 2] != [1, 3]', 'true');
is('abs == abs', 'true');
is('abs != sqrt', 'true');
is('round 2 == round 2', 'true');
is('let f x = x in f == f', 'true');
is('(fun x -> x) == (fun x -> x)', 'false');
is('(+) == (+)', 'true');
is('(+) == (+) && (-) == (-) && ( * ) == ( * ) && (/) == (/)', 'true');
is('(+) 1 == (+) 1', 'true');
is('(+) 1 == (+) 2', 'false');
is('(+) == (-)', 'false');
is('2 + 3 == 2 + 3 && 5 - 1.5 == 5 - 1.5 && -2 == -2', 'true');
fails('1 == "a"', 'typeMismatch', '"a"');
fails('abs < abs', 'typeMismatch');
// no other syntax: the forms of other languages are syntax errors
fails('x => x', 'syntax');
fails('map([1], abs)', 'typeMismatch');
fails('[1; 2]', 'syntax', ';');
fails('if(true, 1, 2)', 'syntax');
fails('let a = 1, b = 2 in a', 'syntax', ',');
fails('let f(a, b) = a in f 1 2', 'typeMismatch');
is('let and = 3 in and + 1', '4');
fails('let a = 1 and b = 2 in a', 'syntax');
fails('1 = 1', 'syntax', '=');
fails('1 <> 2', 'syntax');
fails('"a" ^ "b"', 'syntax', '^');
fails('[1] @ [2]', 'syntax', '@');
fails('2 +. 3', 'syntax');
fails('-. 2', 'syntax');
is('"a" + "b"', '"ab"');
// ! is not
is('!true', 'false');
is('!(2 > 3)', 'true');
is('!false && false', 'false');
is('!!true', 'true');
fails('!1', 'typeMismatch');
fails('not true', 'unknownName', 'not');
// case is a convention, never an error; a built-in's name is never a formula's own
is('let days_left = 3 in days_left * 2', '6');
is('let _tmp = 1 in _tmp', '1');
is('let Total = 1 in Total', '1');
is('let daysLeft = 1 in daysLeft', '1');
is('(fun X -> X) 2', '2');
fails('Abs 1', 'unknownName', 'Abs');
fails('let sum = 3 in sum', 'builtinName', 'sum');
fails('map (fun day -> day) [1]', 'builtinName', 'day');
fails('let f count = count in f 1', 'builtinName', 'count');
fails('match [1] with | [length] -> length', 'builtinName', 'length');
fails("let x' = 1 in x'", 'syntax');
check('every built-in name is snake_case (or hidden, with %)', Object.keys(expr.BUILTINS).every((name) => /^%?[a-z_][a-z0-9_]*$/.test(name)));
check('a widget output keeps its own spelling', evaluate('{Hours}.B3', { resolveRef: () => 4, typeOfRef: () => ({ type: 'number' }) }).value === 4);
is('[1] + [2, 3]', '[1, 2, 3]');
fails('1 :: [2]', 'syntax');
is('[1, 2] + [3]', '[1, 2, 3]');
fails('1 + "a"', 'typeMismatch');
fails('[1] + "a"', 'typeMismatch');
is('-2 ** 2', '-4');
is('(-2) ** 2', '4');
is('2 ** -1', '0.5');
is('2 ** 3 ** 2', '512');
is('(//) 7 2', '3');
is('(+) "a" "b"', '"ab"');
fails('2 × 3', 'syntax', '×');
is('let k () x = x + 1 in k () 1', '2');
is('()', '()');
fails('k () 1', 'unknownName', 'k');
// a [ touching a value is a position; after a space it starts a list given as an argument
is('let first xs = xs[0] in first [5, 6]', '5');
fails('let xs = [1] in xs [0]', 'notCallable', 'xs');
// static types: checked before anything runs, at the place they disagree
const typeIs = (source, expected) => {
    const { type, error } = typeOfExpression(source);
    check(`type of ${source}`, type === expected, `expected ${expected}, got ${error ? `error ${error.code}` : type}`);
};
typeIs('1 + 2', 'number');
typeIs('map', "('a -> 'b) -> 'a list -> 'b list");
typeIs('fun x -> x', "'a -> 'a");
typeIs('fun f g -> fun x -> f (g x)', "('a -> 'b) -> ('c -> 'a) -> 'c -> 'b");
typeIs('slice', "'a -> number -> 'a where 'a : Sequence");
typeIs('fun xs i -> xs[i]', "'a -> number -> 'a elem where 'a : Sequence");
typeIs('fun i -> [true][i]', 'number -> bool');
typeIs('fun i -> "Week"[i]', 'number -> string');
typeIs('(fun f -> map f [1, 2])', "(number -> 'a) -> 'a list");
typeIs('today', 'unit -> date');
typeIs('let rec len xs = if xs == [] then 0 else 1 + len (slice xs 1) in len', "'a list -> number");
typeIs('fun x -> x < x', "'a -> bool");
typeIs('let id x = x in [id 1, length (id "ab")]', 'number list');
fails('if false then 1 + "x" else 2', 'typeMismatch', '"x"');
fails('fun f -> f 1 + f "a"', 'typeMismatch', '"a"');
fails('[1, 2, "three"]', 'typeMismatch', '"three"');
fails('if true then 1 else "one"', 'typeMismatch', '"one"');
fails('length 5', 'typeMismatch', '5');
fails('fun x -> x x', 'typeMismatch');
fails('date 2026 12', 'wrongArgs');
fails('round 1 2 3', 'wrongArgs');
fails('5 1', 'notCallable', '5');
const lengthError = evaluate('length 5').error;
check('a static type error names both types', lengthError.static && lengthError.expected === 'Sequence' && lengthError.found === 'number');
const sumError = evaluate('sum ["a"]').error;
check('a static error names the whole types', sumError.expected === 'number list' && sumError.found === 'string list');
// a reference has its output's type, so a mismatch is found before anything is read
let refRead = false;
const refTyped = evaluate('{A}.items + 1', { resolveRef: () => { refRead = true; return ['x']; }, typeOfRef: () => ({ type: 'list', item: 'text' }) });
check('a typed reference is checked before it is read', refTyped.error?.code === 'typeMismatch' && !refRead);
check('an untyped reference takes the type it is used at', evaluate('{A}.v + 1', { resolveRef: () => 2 }).value === 3);
// let is not recursive; let rec is
fails('let f n = f n in 1', 'unknownName', 'f');
is('let rec f n = if n == 0 then 0 else 1 + f (n - 1) in f 200', '200');
fails('let rec x = 1 in x', 'syntax', '1');
fails('let rec f n = f (n + 1) in f 0', 'stepLimit');
fails('let rec f n = if n == 0 then 0 else 1 + f (n - 1) in f 100000', 'stepLimit');
fails('true && 1', 'typeMismatch', '1');
// syntax, with the place
fails('1 +', 'syntax');
fails('(1 + 2', 'syntax');
fails('1 2', 'notCallable', '1');
fails('fun -> 1', 'syntax', '->');
fails('let f x in 1', 'syntax', 'in');
fails('map [1] fun x -> x', 'syntax', 'fun');
fails('"open', 'syntax');
is('3 # 4', '3');
fails('nope 1', 'unknownName', 'nope');
// limits
const big = `[${Array.from({ length: 1000 }, (_, i) => i).join(', ')}]`;
fails(`map (fun x -> sum (map (fun y -> y + x) ${big})) (range 1 1000)`, 'stepLimit');
fails(`${'('.repeat(150)}1${')'.repeat(150)}`, 'stepLimit');
fails(`${'-'.repeat(150)}1`, 'stepLimit');
is(`sum ${big}`, '499500');
// newer built-ins
fails('any 5 [1]', 'typeMismatch');
is('let f = all in f (fun x -> x > 0) [1, 2]', 'true');
is('all (fun x -> x > 1) []', 'true');
fails('any (fun x -> x) [1, 2]', 'typeMismatch');
fails('range 1 2000', 'stepLimit');
fails('contains 5 1', 'typeMismatch');
fails('contains "abc" 1', 'typeMismatch');
is('contains [[1, 2]] [1, 2]', 'true');
is('sort []', '[]');
fails('pow 10 400', 'unknownName');
is('number 7', '7');
fails('number ""', 'invalidValue');
fails('upper 1', 'typeMismatch');
// dates and append
fails('today () + 1', 'typeMismatch');
fails('date "2026-02-30"', 'invalidValue');
fails('date 2026 13 1', 'invalidValue');
fails('date "soon"', 'invalidValue');
fails('date 2026 12', 'wrongArgs');
fails('year 2026', 'typeMismatch');
fails('today () < 5', 'typeMismatch');
fails('date "2026-03-29 12:00"', 'invalidValue');
fails('date "2026-3-9"', 'invalidValue');
is('date "2026-03-30" > date "2026-03-29"', 'true');
is('days_between (date "2026-03-28") (date "2026-03-30")', '2');
is('days_between (date "2026-12-25") (date "2026-12-26")', '1');
fails('now ()', 'unknownName');
fails('hour (today ())', 'unknownName');
is('add_months (date "2026-03-31") (-13)', 'date "2025-02-28"');
is('add_days (date "2026-12-31") 1', 'date "2027-01-01"');
is('date (date "2026-01-02")', 'date "2026-01-02"');
is('sort [date "2027-01-01", date "2026-01-01"]', '[date "2026-01-01", date "2027-01-01"]');
is('contains [date "2026-01-01"] (date "2026-01-01")', 'true');
fails('append [1] 2', 'unknownName');
fails('concat "a" "b"', 'unknownName');
fails('last [1]', 'unknownName');
// text built-ins
is('split ""', '[]');
is('split "ab" ""', '["a", "b"]');
is('replace "aaa" "" "x"', '"aaa"');
is('slice [1, 2, 3] (-2)', '[2, 3]');
is('slice "abc" 5', '""');
fails('slice 5 1', 'typeMismatch');
fails('replace "a" 1 "b"', 'typeMismatch');
is('repeat "x" (-2)', '""');
is('capitalize ""', '""');
is('find "" ""', '0');

/* ---------- 4. links across a note ---------- */

const results = (blocks) => resolveNoteLinks(blocks, { now: NOW }).results;
const loop = results([
    { id: 'a', type: 'counter', label: 'A', links: { value: '{B}.value + 1' } },
    { id: 'b', type: 'counter', label: 'B', links: { value: '{C}.percent' } },
    { id: 'c', type: 'progress', label: 'C', links: { percent: '{A}.value' } },
    { id: 'd', type: 'counter', label: 'D', links: { value: '{A}.value' } },
]);
check('a three-widget loop marks every widget in it', ['a', 'b', 'c'].every((id) => Object.values(loop[id])[0].error?.code === 'circular'));
check('a widget reading a loop shows the loop too', loop.d.value.error?.code === 'circular');
const self = results([{ id: 's', type: 'progress', label: 'S', value: 10, links: { percent: '{S}.percent + 1' } }]);
check('a field reading itself is a loop', self.s.percent.error?.code === 'circular');
const own = results([{ id: 'p', type: 'progress', label: 'P', value: 80, links: { color: 'if {P}.percent > 50 then Color.GREEN else Color.RED' } }]);
check('colour may read its own widget\'s value', own.p.color.value?.name === 'GREEN');

const chain = resolveNoteLinks(
    [
        ...sample,
        { id: 'x', type: 'progress', label: 'X', value: 0, links: { percent: '{Chapters}.percent' } },
        { id: 'y', type: 'counter', label: 'Y', links: { value: '{X}.percent / 10' } },
    ],
    { now: NOW }
);
check('links read other links\' computed values', chain.results.y.value.value === 6);
check('computed values reach the blocks', chain.blocks.find((b) => b.id === 'x').value === 60);
check('the stored blocks are not changed', sample.every((b) => !('links' in b)));

const kinds = results([
    ...sample,
    { id: 's1', type: 'status', label: 'S1', links: { state: '"done"' } },
    { id: 's2', type: 'status', label: 'S2', links: { state: '"Finished"' } },
    { id: 'k1', type: 'counter', label: 'K1', links: { color: '"purple"' } },
    { id: 'ch', type: 'chart', label: 'Ch', links: { values: '[1, "a"]' } },
    { id: 'n1', type: 'counter', label: 'N1', links: { value: '"7"' } },
    { id: 'm1', type: 'counter', label: 'M1', links: { value: '{#gone}.value' } },
    { id: 'e1', type: 'counter', label: 'E1', links: { value: '{Exam}.weeks' } },
    { id: 'z1', type: 'counter', label: 'Z1', links: { value: '{Empty}.days' } },
    { id: 'empty', type: 'countdown', label: 'Empty', dateTime: '' },
]);
check('status accepts an option in any case', kinds.s1.state.value === 'done');
check('status rejects other text', kinds.s2.state.error?.code === 'invalidValue');
check('colour rejects text that is not a colour', kinds.k1.color.error?.code === 'typeMismatch');
check('chart values must all be numbers', kinds.ch.values.error?.code === 'typeMismatch');
check('a number field rejects text', kinds.n1.value.error?.code === 'typeMismatch');
check('a deleted source is "Source missing"', kinds.m1.value.error?.code === 'sourceMissing');
check('an unknown output', kinds.e1.value.error?.code === 'unknownOutput');
check('a countdown without a date has no value', kinds.z1.value.error?.code === 'noValue');

const more = resolveNoteLinks(
    [
        ...sample,
        { id: 'r1', type: 'rating', label: 'R1', rating: 1, links: { stars: '{Chapters}.done + 0.6' } },
        { id: 'r2', type: 'rating', label: 'R2', links: { stars: '9' } },
        { id: 'c2', type: 'counter', label: 'C2', links: { value: '{R1}.stars * 10' } },
        { id: 's3', type: 'status', label: 'S3', links: { state: 'if {Chapters}.left == 0 then "Done" else "In progress"' } },
        { id: 'k2', type: 'counter', label: 'K2', links: { color: 'if {S3}.state == "In progress" then Color.AMBER else Color.GREEN' } },
        { id: 'p2', type: 'picker', label: 'P2', pickerOptions: 'x' },
        { id: 'c3', type: 'counter', label: 'C3', links: { value: 'length {P2}.choice' } },
    ],
    { now: NOW }
);
check('rating stars keep one decimal place', more.blocks.find((b) => b.id === 'r1').rating === 3.6);
check('rating stars are kept to 5', more.blocks.find((b) => b.id === 'r2').rating === 5);
check('a rating\'s output gives its linked value', more.results.c2.value.value === 36);
check('a status\'s output gives its linked value', more.results.k2.color.value?.name === 'AMBER');
check('a picker with nothing picked has no choice', more.results.c3.value.error?.code === 'noValue');

const dated = resolveNoteLinks(
    [
        ...sample,
        { id: 'd1', type: 'date', label: 'D1', date: '2026-01-01', links: { date: 'add_days {Exam}.date 1' } },
        { id: 'cd', type: 'countdown', label: 'CD', dateTime: '', links: { date: 'date "2026-12-21"' } },
        { id: 'k3', type: 'counter', label: 'K3', links: { value: '{CD}.days' } },
        { id: 'k4', type: 'counter', label: 'K4', links: { value: 'today ()' } },
    ],
    { now: NOW }
);
check('a linked date is stored as its day', dated.blocks.find((b) => b.id === 'd1').date === '2026-12-26');
check('a linked countdown date gets midnight', dated.blocks.find((b) => b.id === 'cd').dateTime === '2026-12-21T00:00');
check('a countdown\'s days follow its linked date', dated.results.k3.value.value === 9);
check('a number field rejects a date', dated.results.k4.value.error?.code === 'typeMismatch');

const dup = [
    { id: 'd1', type: 'counter', label: 'Same' },
    { id: 'd2', type: 'counter', label: 'Same' },
    { id: 'd3', type: 'counter', label: 'Score', links: { value: '{Same}.value' } },
];
check('an ambiguous title is not guessed', results(dup).d3.value.error?.code === 'sourceMissing');
check('links are stored by id', toStoredExpression(sample, '{chapters}.done + {Exam}.days') === '{#chapters}.done + {#exam}.days');
check('links show by title', toDisplayExpression(sample, '{#chapters}.done') === '{Chapters}.done');
check('ambiguous titles show by id', toDisplayExpression(dup, '{#d1}.value') === '{#d1}.value');
check('braces in text are left alone', toStoredExpression(sample, 'concat("{Chapters}", {Chapters}.done)') === 'concat("{Chapters}", {#chapters}.done)');

const renamed = sample.map((b) => (b.id === 'chapters' ? { ...b, label: 'Reading list' } : b));
const kept = resolveNoteLinks([...renamed, { id: 'r', type: 'counter', label: 'R', links: { value: '{#chapters}.done' } }], { now: NOW }).results;
check('renaming a source keeps the link', kept.r.value.value === 3);

/* ---------- 5. table cells ---------- */

const grid = (links) => [{ id: 't', type: 'table', label: 'T', rows: [['Item', 'Hours', 'Rate'], ['A', '2', '10'], ['B', '3', ''], ['C', '<b>x</b>', '']], links }];
const cells = (links) => resolveNoteLinks(grid(links), { now: NOW });
const one = cells({ C3: 'number {T}.B3 * 10', C4: 'upper "<i>"' });
check('a linked cell gets its value', one.results.t.C3?.value === 30 && one.blocks[0].rows[2][2] === '30');
check('a text value is written into the cell escaped', one.blocks[0].rows[3][2] === '&lt;I&gt;');
check('stored rows are not changed', grid({}).every((b) => b.rows[2][2] === ''));
const col = resolveNoteLinks([...grid({ C3: '5' }), { id: 'k', type: 'counter', label: 'K', links: { value: 'sum (numbers {T}.Rate)' } }], { now: NOW });
check('a column includes its linked cells', col.results.k.value.value === 15);
const loopCell = cells({ C3: 'length {T}.Rate' });
check('a cell reading its own column is a loop', loopCell.results.t.C3.error?.code === 'circular');
const otherCol = cells({ C3: 'sum (numbers {T}.Hours)' });
check('a cell may read another column', otherCol.results.t.C3.value === 5);
check('a column is a list of text, numbers too', JSON.stringify(evaluateInNote(grid({}), '{T}.Hours', { now: NOW }).value) === '["2","3","x"]');
check('a cell is text, numbers too', evaluateInNote(grid({}), '{T}.B2', { now: NOW }).value === '2');
check('numbers reads a column, leaving out text', JSON.stringify(evaluateInNote(grid({}), 'numbers {T}.Hours', { now: NOW }).value) === '[2,3]');
check('numbers reads units and symbols', JSON.stringify(evaluateInNote([], 'numbers ["1,200", "$40", "75%", "3.5 h", "about 3", "yes"]', { now: NOW }).value) === '[1200,40,75,3.5]');
check('a text column is a list of text', JSON.stringify(evaluateInNote(grid({}), '{T}.Item', { now: NOW }).value) === '["A","B","C"]');
check('a column skips empty cells', JSON.stringify(evaluateInNote(grid({}), '{T}.Rate', { now: NOW }).value) === '["10"]');
check('number functions refuse a mixed column', evaluateInNote(grid({}), 'sum {T}.Hours', { now: NOW }).error?.code === 'typeMismatch');
const header = cells({ A1: '"Thing"' });
check('a header takes text for its heading', header.results.t.A1?.value === 'Thing' && header.blocks[0].rows[0][0] === 'Thing');
const numHeader = cells({ B1: '2026' });
check('a header takes a number for its heading', numHeader.blocks[0].rows[0][1] === '2026');
const renamedCol = resolveNoteLinks([...grid({ C1: '"Price"' }), { id: 'k', type: 'counter', label: 'K', links: { value: 'sum (numbers {T}.Price)' } }], { now: NOW });
check('a column is read by its linked heading', renamedCol.results.k.value.value === 10);
const filled = cells({ C1: '["7", "y"]' });
check('a header list fills the column under it', JSON.stringify(filled.blocks[0].rows.map((r) => r[2])) === '["Rate","7","y",""]');
const keepOwn = cells({ C1: '[7, 8, 9]', C3: '100' });
check('a body cell with its own link keeps it', JSON.stringify(keepOwn.blocks[0].rows.map((r) => r[2])) === '["Rate","7","100","9"]');
const longList = cells({ C1: 'range 1 11' });
check('items past the last row are not shown', longList.blocks[0].rows.length === 4 && longList.blocks[0].rows[3][2] === '3');
const fillRead = resolveNoteLinks([...grid({ C1: '[1, 2, 3]' }), { id: 'k', type: 'counter', label: 'K', links: { value: 'sum (numbers {T}.Rate) + number {T}.C3' } }], { now: NOW });
check('a filled column and its cells read the fill', fillRead.results.k.value.value === 8);
check('a header list may read another column', cells({ C1: 'map (fun h -> h * 10) (numbers {T}.Hours)' }).blocks[0].rows[2][2] === '30');
check('a header list reading its own column is a loop', cells({ C1: '{T}.Rate' }).results.t.C1.error?.code === 'circular');
check('a header refuses a date', cells({ A1: 'today ()' }).results.t.A1.error?.code === 'typeMismatch');
check('a header list refuses lists of lists', cells({ A1: '[[1]]' }).results.t.A1.error?.code === 'typeMismatch');
const listCell = cells({ C2: '[1, 2]' });
check('a cell takes a number or text only', listCell.results.t.C2.error?.code === 'typeMismatch');
check('outside the table is not a cell', evaluateInNote(grid({}), '{T}.Z1', { now: NOW }).error?.code === 'unknownOutput');
check('an empty cell has no value', evaluateInNote(grid({}), '{T}.C3', { now: NOW }).error?.code === 'noValue');
check('a header named like an address is the column', evaluateInNote([{ id: 'h', type: 'table', label: 'H', rows: [['B2', 'x'], ['4', '5']] }], '{H}.B2', { now: NOW }).value?.[0] === '4');

/* ---------- 6. charts, time widgets, links and images ---------- */

const chartNote = (links, extra = {}) => [{ id: 'c', type: 'chart', label: 'C', chartValues: '10, 30, x, 20', chartLabels: 'Jan, Feb, Bad, Mar', ...extra, links }];
const inChart = (expr, extra) => evaluateInNote(chartNote(undefined, extra), expr, { now: NOW });
check('chart labels go with the values drawn', JSON.stringify(inChart('{C}.labels').value) === '["Jan","Feb","Mar"]');
check('chart total sums the values drawn', inChart('{C}.total').value === 60);
check('chart target has no value until set', inChart('{C}.target').error?.code === 'noValue');
check('chart target reads the stored target', inChart('{C}.target', { chartTarget: '25' }).value === 25);
const linkedChart = resolveNoteLinks(chartNote({ labels: '["A, B", string 2, "C"]', target: '{C}.total / 3' }), { now: NOW });
check('chart labels take text, commas become spaces', linkedChart.blocks[0].chartLabels === 'A  B, 2, C');
check('a chart target can follow its own values', linkedChart.blocks[0].chartTarget === '20');
check('chart labels refuse a list of lists', resolveNoteLinks(chartNote({ labels: '[[1]]' }), { now: NOW }).results.c.labels.error?.code === 'typeMismatch');

const soon = new Date(NOW + 90 * 60 * 1000 + 30 * 1000);
const pad2 = (n) => String(n).padStart(2, '0');
const local = `${soon.getFullYear()}-${pad2(soon.getMonth() + 1)}-${pad2(soon.getDate())}T${pad2(soon.getHours())}:${pad2(soon.getMinutes())}`;
const cd = [{ id: 'd', type: 'countdown', label: 'D', dateTime: local }];
const left = (out) => evaluateInNote(cd, `{D}.${out}`, { now: NOW }).value;
check('countdown minutes left', left('minutes') === Math.floor((new Date(local).getTime() - NOW) / 60000));
check('countdown seconds left', left('seconds') === Math.floor((new Date(local).getTime() - NOW) / 1000));
check('countdown seconds have no value without a date', evaluateInNote([{ id: 'd', type: 'countdown', label: 'D' }], '{D}.seconds', { now: NOW }).error?.code === 'noValue');

const voice = (duration) => [{ id: 'v', type: 'voice', label: 'V', duration }];
check('voice seconds', evaluateInNote(voice(89.6), '{V}.seconds', { now: NOW }).value === 90);
check('voice minutes', evaluateInNote(voice(90), '{V}.minutes', { now: NOW }).value === 1.5);
check('voice has no length before recording', evaluateInNote(voice(0), '{V}.minutes', { now: NOW }).error?.code === 'noValue');

const clocks = [{ id: 'w', type: 'world_clock', label: 'W', clocks: [{ zone: 'UTC' }, { zone: 'Asia/Kolkata' }, { zone: 'Not/AZone' }] }];
const utc = new Date(NOW);
check('world clock times, one per readable clock', JSON.stringify(evaluateInNote(clocks, 'map (fun (_, _, hour, _, _) -> hour) {W}.times', { now: NOW }).value) === JSON.stringify([utc.getUTCHours(), (utc.getUTCHours() + (utc.getUTCMinutes() + 30 >= 60 ? 6 : 5)) % 24]));
check('world clock minutes', evaluateInNote(clocks, 'map (fun (_, _, _, minute, _) -> minute) {W}.times', { now: NOW }).value[1] === (utc.getUTCMinutes() + 30) % 60);

const web = resolveNoteLinks(
    [
        { id: 'p', type: 'picker', label: 'P', pickerOptions: 'docs\nblog', pickerChoice: 'docs' },
        { id: 'l', type: 'link', label: 'L', url: 'old.example', links: { url: 'f"https://example.com/{ {P}.choice }"', text: 'upper {P}.choice' } },
        { id: 'i', type: 'image', label: 'I', links: { url: 'f"{ {L}.url }.png"', caption: 'f"A { {P}.choice }"' } },
    ],
    { now: NOW }
);
check('a link\'s address from an expression', web.blocks[1].url === 'https://example.com/docs');
check('a link\'s text from an expression', web.blocks[1].label === 'DOCS');
check('an image\'s address can read a linked link', web.blocks[2].url === 'https://example.com/docs.png' && web.blocks[2].alt === 'A docs');
check('a link\'s address must be text', resolveNoteLinks([{ id: 'l', type: 'link', label: 'L', links: { url: '5' } }], { now: NOW }).results.l.url.error?.code === 'typeMismatch');

/* ---------- text and list widgets ---------- */

const words = resolveNoteLinks(
    [
        { id: 'src', type: 'todo', label: 'Src', todos: [{ id: 'a', text: 'Alpha', checked: true }, { id: 'b', text: 'Beta', checked: false }, { id: 'c', text: '  ', checked: true }] },
        { id: 'txt', type: 'text', text: '<p><b>Bold</b> &amp; plain</p><p>Second line</p>', links: {} },
        { id: 'h', type: 'heading', label: 'H', links: { text: 'f"Left: { join {Src}.left_items ", " }"' } },
        { id: 'q', type: 'quote', label: 'Q', links: { text: '"a < b\nnext"' } },
        { id: 'k', type: 'code', label: 'K', links: { text: '"x <b>"' } },
        { id: 'li', type: 'list', label: 'Li', links: { items: '{Src}.items + [string 3, "two\nlines", ""]' } },
        { id: 'to', type: 'todo', label: 'To', todos: [{ id: 'x', text: 'beta', checked: true }, { id: 'y', text: 'Gamma', checked: true }], links: { items: '["Alpha", "Beta"]' } },
        { id: 'pk', type: 'picker', label: 'Pk', pickerChoice: 'Beta', links: { options: '{Src}.items' } },
    ],
    { now: NOW }
);
const wb = Object.fromEntries(words.blocks.map((b) => [b.id, b]));
check('a checklist gives its items, done and left', JSON.stringify(evaluateInNote(words.blocks, '[{Src}.items, {Src}.done_items, {Src}.left_items]', { now: NOW }).value) === '[["Alpha","Beta"],["Alpha"],["Beta"]]');
check('a text widget gives plain text with line breaks', evaluateInNote(words.blocks, '{#txt}.text', { now: NOW }).value === 'Bold & plain\nSecond line');
check('a linked text widget gives its text back', evaluateInNote(words.blocks, '{Q}.text', { now: NOW }).value === 'a < b\nnext');
check('a heading takes text', wb.h.text === 'Left: Beta');
check('a quote\'s linked text is escaped, line breaks kept', wb.q.text === '<p>a &lt; b<br>next</p>');
check('a code block\'s linked text is kept as written', wb.k.text === 'x <b>');
check('a list takes text, one item per line', wb.li.text === 'Alpha\nBeta\n3\ntwo lines');
check('a linked checklist keeps ticks by text', JSON.stringify(wb.to.todos.map((t) => [t.text, t.checked])) === '[["Alpha",false],["Beta",true]]');
check('a linked checklist\'s counts and items read its linked items', JSON.stringify(evaluateInNote(words.blocks, 'let (done, total) = {To}.progress in [string done, string total]', { now: NOW }).value) === '["1","2"]' && JSON.stringify(evaluateInNote(words.blocks, '{To}.left_items', { now: NOW }).value) === '["Alpha"]');
check('a picker takes its options; the choice stays', wb.pk.pickerOptions === 'Alpha\nBeta' && wb.pk.pickerChoice === 'Beta');
check('list items must be text or numbers', results([{ id: 'l', type: 'list', label: 'L', links: { items: '[[1]]' } }]).l.items.error?.code === 'typeMismatch');
check('a heading wants text, not a number', results([{ id: 'h', type: 'heading', label: 'H', links: { text: '5' } }]).h.text.error?.code === 'typeMismatch');

/* ---------- positions and random values ---------- */

const ev = (source) => evaluate(source, { now: NOW });
check('a position past the end has no value', ev('[1][1]').error?.code === 'noValue' && ev('[1][-2]').error?.code === 'noValue');
check('a position must be a number', ev('[1, 2]["0"]').error?.code === 'typeMismatch');
const sl = (e) => JSON.stringify(ev(e).value);
check('a slice takes from up to not including to', sl('slice [1, 2, 3, 4, 5] 1 3') === '[2,3]');
check('a slice may leave out either end', sl('slice [1, 2, 3] 0 2') === '[1,2]' && sl('slice [1, 2, 3] 1') === '[2,3]' && sl('[1, 2, 3]') === '[1,2,3]');
check('a slice counts negatives from the end', sl('slice [1, 2, 3, 4] (-3) (-1)') === '[2,3]');
check('a slice out of range is cut to the ends', sl('slice [1, 2] 5') === '[]' && sl('slice [1, 2] (-9) 9') === '[1,2]' && sl('slice (reverse [1, 2]) 9') === '[]');
check('a slice of text is text', ev('slice "Chapter 4" (-1)').value === '4');
check('a slice needs numbers', ev('slice [1, 2] "a"').error?.code === 'typeMismatch');
check('empty brackets are a syntax error', ev('[1, 2][]').error?.code === 'syntax');
check('a slice of a slice', ev('(slice (slice (range 1 11) 2 8) 3)[1]').value === 7);
check('a position must be whole', ev('[1, 2][0.5]').error?.code === 'invalidValue');
check('text positions take s[i]', ev('"abc"[2]').value === 'c' && ev('let s = "Week" in s[0] + s[3]').value === 'Wk' && ev('"abc".[2]').error?.code === 'syntax');
check('a position reads a string or a list, nothing else', ev('5[0]').error?.code === 'typeMismatch' && ev('let at xs = xs[0] in at "ab" + at ["c"]').value === 'ac');
check('list items are separated by commas', JSON.stringify(ev('[1, 2, 3,]').value) === '[1,2,3]' && ev('[1; 2]').error?.code === 'syntax');
check('a list of tuples keeps their brackets', formatValue(ev('[(1, "a"), (2, "b")]').value) === '[(1, "a"), (2, "b")]');
check('# starts a comment to the end of the line', ev('1 + 2  # three').value === 3 && ev('# total\n1 +\n2 # sum').value === 3 && ev('"#1" + "x"').value === '#1x' && ev('{#k}.value # by id').error?.code !== 'syntax');
check('(*) is the multiply operator', ev('reduce (*) 1 [2, 3, 4]').value === 24 && ev('(**) 2 3').value === 8);
check('old names are gone', ['fold_left', 'exists', 'for_all'].every((name) => ev(`${name} (fun x -> x) []`).error?.code === 'unknownName'));
check('a [ touching a value reads a position', ev('let xs = [4, 5] in xs[1]').value === 5 && ev('[[1, 2], [3]][1][0]').value === 3 && ev('(range 1 5)[2]').value === 3);
check('a [ after a space is a list argument', ev('length [4, 5]').value === 2 && ev('let f xs = xs[0] in f [9]').value === 9 && ev('let xs = [1] in xs [0]').error?.code === 'notCallable');
check('xs.(i) is not a position', ev('[1, 2].(0)').error?.code === 'syntax');
check('empty position brackets are a syntax error', ev('let xs = [1] in xs[]').error?.code === 'syntax');
check('positions bind tighter than minus', ev('-[1, 2][1]').value === -2);
check('random_seed is between 0 and 1 for any seed', ['random_seed 1', 'random_seed "a"', 'random_seed [1, 2]', 'random_seed (date "2026-12-25")'].every((source) => ev(source).value >= 0 && ev(source).value < 1));
check('random_seed gives the same number for the same seed', ev('random_seed (today ()) == random_seed (date "2026-12-11")').value === true);
check('a date seed differs from its text', ev('random_seed (today ()) != random_seed "2026-12-11"').value === true);
const rolls = ev('map (fun i -> random_int_seed 1 6 i) (range 1 600)').value;
check('random_int_seed stays in range and reaches both ends', rolls.every((n) => Number.isInteger(n) && n >= 1 && n <= 6) && rolls.includes(1) && rolls.includes(6));
check('random_int_seed takes decimal bounds, brought in', ev('random_int_seed 1.5 2.5 1').value === 2 && ev('map (fun i -> random_int_seed 0.5 3.9 i) (range 1 200)').value.every((n) => n >= 1 && n <= 3));
check('random_int_seed with no whole number in range is invalid', ev('random_int_seed 3 1 1').error?.code === 'invalidValue' && ev('random_int_seed 1.2 1.8 1').error?.code === 'invalidValue');
check('date() drops decimals', ev('date 2026 12 25.7 == date 2026 12 25').value === true);
check('a progress bar keeps one decimal place', resolveNoteLinks([{ id: 'p', type: 'progress', label: 'P', links: { percent: '39.24' } }], { now: NOW }).blocks[0].value === 39.2);
check('a rating keeps one decimal place', resolveNoteLinks([{ id: 'r', type: 'rating', label: 'R', links: { stars: '3.46' } }], { now: NOW }).blocks[0].rating === 3.5);
check('a counter keeps two decimal places', resolveNoteLinks([{ id: 'c', type: 'counter', label: 'C', links: { value: '10 / 3' } }], { now: NOW }).blocks[0].counterValue === 3.33);
check('random_int_seed with min = max gives it', ev('random_int_seed 4 4 "x"').value === 4);
check('shuffle keeps every item', JSON.stringify([...ev('shuffle_seed (range 1 20) "s"').value].sort((a, b) => a - b)) === JSON.stringify(ev('range 1 20').value));
check('different seeds shuffle differently', JSON.stringify(ev('shuffle_seed (range 1 10) 1').value) !== JSON.stringify(ev('shuffle_seed (range 1 10) 2').value));
check('pick of an empty list has no value', ev('pick_seed [] 1').error?.code === 'noValue');
check('random draws between 0 and 1, anew at each call', (() => { const draws = ev('map (fun _ -> random ()) (range 50)').value; return draws.every((n) => n >= 0 && n < 1) && new Set(draws).size > 1; })());
check('random keeps its draws while the page is open', ev('map (fun _ -> random ()) (range 5)').value.join() === ev('map (fun _ -> random ()) (range 5)').value.join());
check('two fields with one formula draw apart', evaluate('random ()', { randomKey: 'a:x' }).value !== evaluate('random ()', { randomKey: 'b:x' }).value);
check('random_int draws in range and reaches both ends', (() => { const r = ev('map (fun _ -> random_int 1 6) (range 1 600)').value; return r.every((n) => Number.isInteger(n) && n >= 1 && n <= 6) && r.includes(1) && r.includes(6); })());
check('random_int with no whole number in range is invalid', ev('random_int 1.2 1.8').error?.code === 'invalidValue');
check('pick draws an item of the list', ['a', 'b', 'c'].includes(ev('pick ["a", "b", "c"]').value) && ev('pick []').error?.code === 'noValue');
check('shuffle keeps every item and draws anew', JSON.stringify([...ev('shuffle (range 1 20)').value].sort((a, b) => a - b)) === JSON.stringify(ev('range 1 20').value) && new Set(ev('map (fun _ -> shuffle (range 1 20)) (range 10)').value.map((order) => JSON.stringify(order))).size > 1);
check('random without a seed takes unit', ev('random 42').error && ev('random_int 1 6 42').error);
check('a saved seeded call is rewritten to its _seed form', links.upgradeExpression([], 'random 42 + random () + random_int 1 6 {Roll}.value + random_int 1 6') === 'random_seed 42 + random () + random_int_seed 1 6 {Roll}.value + random_int 1 6' && links.upgradeExpression([], '[pick xs 3, shuffle xs 3, pick xs]') === '[pick_seed xs 3, shuffle_seed xs 3, pick xs]');
const defsWith = (text) => links.checkNoteDefinitions(sample, text);
const inNote = (definitions, source) => evaluateInNote(sample, source, { now: NOW, definitions });
check('two overloads of one type clash', defsWith('let f (x : number) = 1\nlet f (y : number) = 2').errors[0]?.error.code === 'ambiguous');
check('overloads by count and by type', inNote('let f (x : number) = 1\nlet f (x : string) = 2\nlet f a b = 3', '[f 0, f "a", f 0 0]').value.join() === '1,2,3');
check('a value and a function can\'t share a name', defsWith('let f = 1\nlet f x = x').errors[0]?.error.code === 'syntax');
check('a recursive overload calls itself and the others', inNote('let g (s : string) = length s\nlet rec g (n : number) = if n <= 0 then 0 else 1 + g (n - 1)', '[g 3, g "ab"]').value.join() === '3,2');
check('a definition can\'t take a built-in\'s name', defsWith('let length (x : number) = 9').errors[0]?.error.code === 'builtinName' && defsWith('struct date = (d : number)').errors[0]?.error.code === 'builtinName' && defsWith('type Scalar = number').errors.length === 0);
check('a local name hides an overload set', inNote('let f (x : number) = 1\nlet f (x : string) = 2', 'let f = 5 in f + 1').value === 6);
check('case is a convention: any case is a name', defsWith('enum priority { low, High }').errors.length === 0 && inNote('enum HttpCode { OK, not_found }', 'HttpCode.not_found.ordinal').value === 1 && inNote('type id = number | string\nlet show (x : id) = x', 'show 1').value === 1);
check('an enum\'s constants are each named once', defsWith('enum E { A, A }').errors[0]?.error.code === 'syntax');
check('match and with are words of the language', ev('let match = 1 in match').error?.code === 'syntax');
check('a match case may name a list\'s rest only last', ev('match [1] with | [*r, x] -> x').error?.code === 'syntax');
check('a struct with a union field takes either in each struct', inNote('type Id = number | string\nstruct k = (key : Id)', '[(k (key = 1)).key == 1, (k (key = "a")).key == "a"]').value.join() === 'true,true');
check('range needs whole numbers and a step', ev('range 1 5 0').error?.code === 'invalidValue' && ev('range 2.5').error?.code === 'invalidValue' && ev('range 1001').error?.code === 'stepLimit');
check('count of "" is one more than the length, as in Python', ev('count "abc" ""').value === 4);
check('a colour link\'s string is read as the colour enum', links.upgradeExpression([], 'if x then "green" else "Red"', 'color') === 'if x then Color.GREEN else Color.RED' && links.upgradeExpression([], '"green"') === '"green"');
check('a saved colour string still colours the widget', results([{ id: 'c', type: 'counter', label: 'C', links: { color: '"green"' } }]).c.color.value?.name === 'GREEN');
check('removed built-ins are rewritten', links.upgradeExpression([], 'append xs 1 2') === '(xs + [1, 2])' && links.upgradeExpression([], 'concat "a" n') === 'f"{ "a" }{ n }"' && links.upgradeExpression([], 'last xs') === '(fun xs -> xs[-1]) xs' && links.upgradeExpression([], 'pow 2 3') === '(fun a b -> a ** b) 2 3');
check('a rewritten concat works out the same', inNote('', 'concat "Week " 3 " of " [1, 2]').value === 'Week 3 of 1, 2' && inNote('', 'append (append [1] 2) 3').value.join() === '1,2,3');
check('a saved formula\'s own name that is a built-in\'s is renamed', links.upgradeExpression([], 'map (fun day -> day.date) xs') === 'map (fun the_day -> the_day.date) xs' && links.upgradeExpression([], 'let count = 2 in count + length [1]') === 'let the_count = 2 in the_count + length [1]');
check('a definition uses only the types above it', (() => {
    const { errors, names } = expr.readDefinitions('struct trip = (when : Season)\nenum Season { DRY, WET }');
    return errors.length === 1 && errors[0].error.code === 'unknownName' && names.length === 1 && names[0].name === 'Season';
})());
check('a type written on a let keeps its name', ['let half : number -> number = fun n -> n / 2 in half 8', 'let (a, b) : number * string = (1, "x") in b', 'let f x : date list = [x] in f'].every((text) => links.upgradeExpression([], text) === text));
check('a renamed name keeps fields, labels and types', links.upgradeExpression([], 'let f (date = d) = d in fun day -> (date = day.date)') === 'let f (date = d) = d in fun the_day -> (date = the_day.date)' && links.upgradeExpression([], 'type Id = number | string\nstruct p = (d : date)') === 'type Id = number | string\nstruct p = (d : date)');
check('a renamed name works', inNote('', links.upgradeExpression([], 'let sum = 3 in sum + 1')).value === 4);
check('an editor checks a formula as typed, so a built-in\'s name is an error there', links.resolveNoteLinks([{ id: 'c', type: 'counter', label: 'C', links: { value: 'let sum = 3 in sum' } }], { asTyped: 'c:value' }).results.c.value.error?.code === 'builtinName' && links.checkNoteDefinitions([], 'let count = 1').errors[0]?.error.code === 'builtinName');
check('join without a separator writes the items together', ev('join ["a", "b"]').value === 'ab');
check('a name a match case binds is not rewritten', links.upgradeExpression([], 'match xs with | [first, *last] -> first') === 'match xs with | [first, *last] -> first');
check('a saved seeded call keeps working', evaluateInNote(sample, 'random_int 1 6 42', { now: NOW }).value === 2 && evaluateInNote(sample, 'pick ["Soup", "Salad", "Curry"] 42', { now: NOW }).value === 'Soup');
check('text is rewritten to string, but not an output or a field', links.upgradeExpression([], 'text 3 + {T}.text + (text = "a").text') === 'string 3 + {T}.text + (text = "a").text' && evaluateInNote(sample, '"Week " + text 3', { now: NOW }).value === 'Week 3');

// tuples
is('(1, "a")', '(1, "a")');
is('(1, 2, 3)', '(1, 2, 3)');
is('((1, 2), "x")', '((1, 2), "x")');
fails('fst (1, "a")', 'unknownName', 'fst');
fails('snd (1, "a")', 'unknownName', 'snd');
fails('first [1]', 'unknownName', 'first');
is('let (a, b) = (2, "ok") in f"{b}: {a}"', '"ok: 2"');
is('let (a, (b, _)) = (10, (20, 30)) in a + b', '30');
is('let (id, n) = (fun x -> x, 5) in f"{id "n="}{id n}"', '"n=5"');
is('let add_pair (a, b) = a + b in add_pair (3, 4)', '7');
is('map (fun (k, v) -> k * v) [(2, 3), (4, 5)]', '[6, 20]');
is('(1, "b") < (2, "a")', 'true');
is('(1, "a") == (1, "a")', 'true');
is('(1, abs) == (1, abs)', 'true');
is('(1, fun x -> x) == (1, fun x -> x)', 'false');
is('string (1, "a")', '"(1, a)"');
typeIs('(1, "a")', 'number * string');
typeIs('[(1, "a")]', '(number * string) list');
typeIs('((1, 2), "a")', '(number * number) * string');
typeIs('fun (a, b) -> a - b', 'number * number -> number');
typeIs('fun a b -> a + b', "'a -> 'a -> 'a where 'a : number | string | list");
typeIs('fun s -> s + "!"', 'string -> string');
fails('(1, 2) == (1, 2, 3)', 'typeMismatch');
fails('(1, abs)', 'typeMismatch');
fails('let (x, x) = (1, 2) in x', 'syntax', 'x');
fails('fun (x, x) -> x', 'syntax', 'x');
fails('(1, 2,)', 'syntax');
fails('1, 2', 'syntax', ',');
check('tuples in different seeds produce distinct randoms', ev('random_seed (today (), 1)').value !== ev('random_seed ("2026-12-11", 1)').value);
check('flashcards pairs gives (front, back) structs', formatValue(run('{Words}.pairs').value) === '[Card (front = "a", back = "b"), Card (front = "c", back = "d"), Card (front = "e", back = "f")]');
check('flashcards pairs has a struct list type', links.typeInNote(sample, '{Words}.pairs').type === 'Card list');
check('flashcards pairs skips blank cards', formatValue(evaluateInNote([{ id: 'w', type: 'flashcards', label: 'W', cards: [{ front: 'q', back: '' }, { front: '  ', back: '' }] }], '{W}.pairs').value) === '[Card (front = "q", back = "")]');

// habits: one map of days, the old two maps still read, and the whole habit linkable
const habitOf = (fields) => [{ id: 'h', type: 'habit', label: 'H', habitMonth: '2026-12', ...fields }];
check('habit history gives (date, done, note) structs, earliest first, notes trimmed',
    formatValue(evaluateInNote(habitOf({ habitDays: { '2026-12-12': { note: ' 45 min ' }, '2026-12-02': { done: true, note: '30 min' }, '2026-12-05': { note: '   ' }, '2026-12-03': { done: true } } }), '{H}.history').value)
        === '[HabitDay (date = date "2026-12-02", done = true, note = "30 min"), HabitDay (date = date "2026-12-03", done = true, note = ""), HabitDay (date = date "2026-12-12", done = false, note = "45 min")]');
check('habit history has a struct list type', links.typeInNote(habitOf({}), '{H}.history').type === 'HabitDay list');
check('a habit saved in the old shape still reads', formatValue(evaluateInNote(habitOf({ habitCompletions: { '2026-12-01': true, '2026-12-02': false }, habitNotes: { '2026-12-02': 'rest' } }), '{H}.history').value)
    === '[HabitDay (date = date "2026-12-01", done = true, note = ""), HabitDay (date = date "2026-12-02", done = false, note = "rest")]');
check('the old shape counts days', evaluateInNote(habitOf({ habitCompletions: { '2026-12-01': true, '2026-12-02': true } }), '{H}.days').value === 2);
check('habitDays wins over the old maps', habitDays({ habitCompletions: { '2026-12-01': true }, habitDays: { '2026-12-01': { note: 'x' } } })['2026-12-01'].done === undefined);
const ticked = withHabitDay({ habitCompletions: { '2026-12-01': true }, habitNotes: { '2026-12-01': 'a' } }, '2026-12-02', { done: true });
check('changing a day writes the new shape', JSON.stringify(ticked.habitDays) === '{"2026-12-01":{"done":true,"note":"a"},"2026-12-02":{"done":true}}' && ticked.habitCompletions === undefined && ticked.habitNotes === undefined);
check('a day unticked with no note is dropped', Object.keys(withHabitDay({ habitDays: { '2026-12-01': { done: true } } }, '2026-12-01', { done: false }).habitDays).length === 0);
const linkedHabit = resolveNoteLinks([
    ...sample,
    { id: 'lh', type: 'habit', label: 'LH', habitMonth: '2026-12', habitDays: { '2026-12-01': { done: true, note: 'old' } }, links: { history: 'map (fun d -> (date = d, done = true, note = "")) {Study}.dates + [HabitDay (date = date "2026-12-04", done = false, note = "rest")]' } },
    { id: 'lt', type: 'habit', label: 'LT', habitMonth: '2026-12', links: { history: '[(date "2026-12-04", false, "rest")]' } },
    { id: 'lc', type: 'counter', label: 'LC', links: { value: '{LH}.days' } },
    { id: 'bad', type: 'habit', label: 'Bad', links: { history: '[(date = date "2026-12-04", done = 1)]' } },
    { id: 'bad3', type: 'habit', label: 'Bad3', links: { history: '[(date = date "2026-12-04")]' } },
    { id: 'bad2', type: 'habit', label: 'Bad2', links: { history: '{Study}.dates' } },
], { now: NOW });
const lh = linkedHabit.blocks.find((b) => b.id === 'lh');
check('a linked habit takes its whole set of days', Object.keys(lh.habitDays).length === 8 && lh.habitDays['2026-12-04'].note === 'rest' && !lh.habitDays['2026-12-04'].done && !lh.habitDays['2026-12-01'].note);
check('a linked habit keeps its month', lh.habitMonth === '2026-12');
check('a habit linked with the triples it took before structs still reads them', linkedHabit.blocks.find((b) => b.id === 'lt').habitDays['2026-12-04']?.note === 'rest', JSON.stringify(linkedHabit.results.lt));
check('a linked habit\'s outputs give its linked days', linkedHabit.results.lc.value.value === 7);
const forgotUnit = resolveNoteLinks([{ id: 'fh', type: 'habit', label: 'FH', links: { history: '[(date = today, done = true)]' } }], { now: NOW }).results.fh.history.error;
check('a function in a habit link names the type the field takes', forgotUnit?.code === 'typeMismatch' && forgotUnit.expected === 'HabitDay list' && forgotUnit.found === '(date : unit -> date, done : bool) list', JSON.stringify(forgotUnit));
const fnInCounter = resolveNoteLinks([{ id: 'fc', type: 'counter', label: 'FC', links: { value: 'today' } }], { now: NOW }).results.fc.value.error;
check('a function in a number field still expects a number', fnInCounter?.expected === 'number' && fnInCounter.found === 'unit -> date', JSON.stringify(fnInCounter));
check('fields name their types as FireScript writes them', [['habit', 'history', 'HabitDay list'], ['time_log', 'sessions', 'Session list'], ['todo', 'items', 'Scalar list'], ['counter', 'value', 'number'], ['text', 'text', 'string'], ['date', 'date', 'date'], ['status', 'state', 'string']]
    .every(([widget, input, type]) => fieldType(LINKABLE_INPUTS[widget][input]) === type));
check('outputs name their types as FireScript writes them', outputType(WIDGET_OUTPUTS.habit.history) === 'HabitDay list' && outputType(WIDGET_OUTPUTS.todo.progress) === 'Progress' && outputType(WIDGET_OUTPUTS.list.items) === 'string list' && outputType(TABLE_COLUMN_OUTPUT) === 'string list');
check('a habit link must be (date, done, note) structs', ['bad', 'bad2', 'bad3'].every((id) => linkedHabit.results[id].history.error?.code === 'typeMismatch'), JSON.stringify(linkedHabit.results.bad3));


// time log and toggle widgets
const at = (day, h, m = 0) => { const [y, mo, d] = day.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
const logBlock = {
    id: 'tl', type: 'time_log', label: 'Log',
    timeLog: { startedAt: NOW - 10 * 60000, sessions: [{ start: at('2026-12-10', 9), ms: 30 * 60000, note: ' ch 1 ' }, { start: at('2026-12-11', 8), ms: 20 * 60000, note: '' }, { start: at('2026-12-01', 8), ms: 15 * 60000, note: 'old' }] },
};
const logRun = (src) => evaluateInNote([logBlock], src, { now: NOW });
check('time log running and elapsed', logRun('{Log}.running').value === true && logRun('{Log}.elapsed').value === 600);
check('time log today counts the running session', logRun('{Log}.today').value === 30, JSON.stringify(logRun('{Log}.today')));
check('time log week covers the last 7 days', logRun('{Log}.week').value === 60 && logRun('{Log}.total').value === 75);
check('time log sessions are (date, minutes, note) structs, earliest first', formatValue(logRun('{Log}.sessions').value) === '[Session (date = date "2026-12-01", minutes = 15, note = "old"), Session (date = date "2026-12-10", minutes = 30, note = "ch 1"), Session (date = date "2026-12-11", minutes = 20, note = "")]', formatValue(logRun('{Log}.sessions').value));
check('time log days add up each day', formatValue(logRun('{Log}.days').value) === '[LoggedDay (date = date "2026-12-01", minutes = 15), LoggedDay (date = date "2026-12-10", minutes = 30), LoggedDay (date = date "2026-12-11", minutes = 30)]', formatValue(logRun('{Log}.days').value));
check('time log types', links.typeInNote([logBlock], '{Log}.sessions').type === 'Session list' && links.typeInNote([logBlock], '{Log}.days').type === 'LoggedDay list');
const { startTimeLog, stopTimeLog, timeLogSessions: sessionsOf } = await load('src/components/admin/notes/noteTimeLog.js');
const started = { ...logBlock, ...startTimeLog({ timeLog: { sessions: [] } }, 1000) };
const stopped = { ...started, ...stopTimeLog(started, 1000 + 25 * 60000) };
check('start then stop keeps one session', stopped.timeLog.startedAt === null && sessionsOf(stopped).length === 1 && sessionsOf(stopped)[0].ms === 25 * 60000);
check('a session under a second is dropped', sessionsOf({ ...started, ...stopTimeLog(started, 1500) }).length === 0);
const linkedLog = resolveNoteLinks([logBlock, { id: 'll', type: 'time_log', label: 'LL', timeLog: { startedAt: 5, sessions: [] }, links: { sessions: 'filter (fun (d, m, n) -> m >= 20) {Log}.sessions + [(date "2026-12-12", 0, "none")]' } }, { id: 'lk', type: 'counter', label: 'LK', links: { value: '{LL}.total' } }], { now: NOW });
const ll = linkedLog.blocks.find((b) => b.id === 'll');
check('a linked time log takes its whole set of sessions, stopped', ll.timeLog.startedAt === null && sessionsOf(ll).length === 2 && linkedLog.results.lk.value.value === 50, JSON.stringify(linkedLog.results.lk));
check('a time log link must be (date, number, string) triples', resolveNoteLinks([{ id: 'b', type: 'time_log', links: { sessions: '[(date "2026-12-01", "25", "")]' } }], { now: NOW }).results.b.sessions.error?.code === 'typeMismatch');
check('a habit can follow a time log', formatValue(resolveNoteLinks([logBlock, { id: 'h2', type: 'habit', label: 'H2', habitMonth: '2026-12', links: { history: 'map (fun (d, m) -> (d, true, "")) (filter (fun (d, m) -> m >= 25) {Log}.days)' } }, { id: 'h2c', type: 'counter', label: 'C', links: { value: '{H2}.total' } }], { now: NOW }).results.h2c.value.value) === '2');
const toggles = resolveNoteLinks([{ id: 'tg', type: 'toggle', label: 'Holiday', toggleOn: true }, { id: 'tg2', type: 'toggle', label: 'T2', links: { on: '!{Holiday}.on' } }, { id: 'tc', type: 'counter', label: 'TC', links: { value: 'if {T2}.on then 1 else 2' } }, { id: 'tb', type: 'toggle', label: 'TB', links: { on: '1' } }], { now: NOW });
check('toggle on is a bool and can be linked', toggles.blocks.find((b) => b.id === 'tg2').toggleOn === false && toggles.results.tc.value.value === 2);
check('a toggle link must be a bool', toggles.results.tb.on.error?.code === 'typeMismatch' && toggles.results.tb.on.error.expected === 'bool', JSON.stringify(toggles.results.tb.on.error));


// outputs that give tuples, and outputs that read more of a widget's data
const rich = [
    { id: 'q', type: 'quote', label: 'Q', text: '<p>Hi</p>', author: ' Ada ' },
    { id: 'c', type: 'callout', label: 'C', text: 'x', calloutType: 'tip' },
    { id: 'c2', type: 'callout', label: 'C2', text: 'x', calloutType: 'odd' },
    { id: 'k', type: 'code', label: 'K', text: 'x', language: 'python' },
    { id: 'e', type: 'equation', label: 'E', text: ' x^2 ' },
    { id: 't', type: 'todo', label: 'T', todos: [{ text: 'a', checked: true }, { text: 'b', checked: false }, { text: ' ', checked: false }] },
    { id: 'h', type: 'habit', label: 'H', habitMonth: '2026-12', habitDays: Object.fromEntries(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-10', '2026-12-11'].map((d) => [d, { done: true }])) },
    { id: 'cd', type: 'countdown', label: 'CD', dateTime: '2026-12-13T15:30' },
    { id: 'cp', type: 'countdown', label: 'CP', dateTime: '2026-12-01T00:00' },
    { id: 'w', type: 'world_clock', label: 'W', clocks: [{ zone: 'Asia/Kolkata', label: '' }, { zone: 'America/New_York', label: 'Home' }] },
    { id: 'm', type: 'map', label: 'M', pins: [{ label: 'Cafe', lat: 12.97, lng: 77.59 }, { lat: 1, lng: 2 }, { lat: 'x', lng: 2 }] },
    { id: 'n', type: 'counter', label: 'N', counterValue: 3, counterStep: 0.5 },
    { id: 'ch', type: 'chart', label: 'CH', chartValues: '1, 2', chartLabels: 'Mon', chartXAxis: ' Day ' },
    { id: 'tl', type: 'timeline', label: 'TL', timelineEvents: [{ date: '2026-12-01', title: 'Outline', desc: ' First pass ', status: 'completed' }, { date: '', title: 'x' }, { date: '2026-12-20', title: '', status: 'in-progress' }] },
    { id: 'f', type: 'flashcards', label: 'F', cardIndex: 1, cards: [{ front: 'a', back: 'b' }, { front: 'c', back: 'd' }] },
    { id: 'v', type: 'voice', label: 'V', duration: 12, recordedAt: '2026-12-03T10:00:00.000Z' },
];
const shows = (source, expected, type) => {
    const { value, error } = evaluateInNote(rich, source, { now: NOW });
    const got = error ? `error ${error.code}` : formatValue(value);
    const typed = links.typeInNote(rich, source).type;
    check(`${source} gives ${expected} : ${type}`, got === expected && typed === type, `got ${got} : ${typed}`);
};
shows('{Q}.author', '"Ada"', 'string');
shows('{C}.kind', '"tip"', 'string');
shows('{C2}.kind', '"info"', 'string');
shows('{K}.language', '"python"', 'string');
shows('{E}.text', '"x^2"', 'string');
shows('{T}.entries', '[Task (text = "a", done = true), Task (text = "b", done = false)]', 'Task list');
shows('{T}.progress', 'Progress (done = 1, total = 2, percent = 50)', 'Progress');
shows('{T}.progress.done / {T}.progress.total', '0.5', 'number');
shows('let (done = d, total = t) = {T}.progress in d / t', '0.5', 'number');
fails('let p = (a = 1) in (p with a = 2)', 'syntax');
is('let width = 2 in width * 3', '6');
fails('let with = 2 in with', 'syntax');
shows('let (done, total) = {T}.progress in done / total', '0.5', 'number');
shows('map (fun e -> e.text) (filter (fun e -> !e.done) {T}.entries)', '["b"]', 'string list');
shows('any (fun entry -> entry.done && entry.date == today ()) {H}.history', 'true', 'bool');
shows('{H}.best_streak', '4', 'number');
shows('{CD}.left', 'TimeLeft (days = 2, hours = 3, minutes = 30, seconds = 0)', 'TimeLeft');
shows('{CP}.left', 'TimeLeft (days = 0, hours = 0, minutes = 0, seconds = 0)', 'TimeLeft');
shows('{CD}.passed', 'false', 'bool');
shows('{CP}.passed', 'true', 'bool');
// The clocks' times follow from NOW in UTC, so this holds in any time zone the tests run in.
{
    const at = (offsetMinutes) => {
        const d = new Date(NOW + offsetMinutes * 60000);
        return { hour: d.getUTCHours(), minute: d.getUTCMinutes(), date: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}` };
    };
    const kolkata = at(330);
    const newYork = at(-300);
    shows('{W}.times', `[ClockTime (label = "", city = "Kolkata", hour = ${kolkata.hour}, minute = ${kolkata.minute}, date = date "${kolkata.date}"), ClockTime (label = "Home", city = "New York", hour = ${newYork.hour}, minute = ${newYork.minute}, date = date "${newYork.date}")]`, 'ClockTime list');
}
shows('let clock = {W}.times[1] in f"{clock.label} in {clock.city}"', '"Home in New York"', 'string');
shows('{M}.pins', '[Pin (label = "Cafe", latitude = 12.97, longitude = 77.59, url = "https://www.openstreetmap.org/?mlat=12.97&mlon=77.59#map=15/12.97/77.59"), Pin (label = "", latitude = 1, longitude = 2, url = "https://www.openstreetmap.org/?mlat=1&mlon=2#map=15/1/2")]', 'Pin list');
shows('{N}.step', '0.5', 'number');
shows('{CH}.points', '[Point (label = "Mon", value = 1), Point (label = "", value = 2)]', 'Point list');
shows('{TL}.milestones', '[Milestone (date = date "2026-12-01", title = "Outline", description = "First pass", status = "Done"), Milestone (date = date "2026-12-20", title = "", description = "", status = "In progress")]', 'Milestone list');
shows('{CD}.time', 'TimeOfDay (hour = 15, minute = 30)', 'TimeOfDay');
shows('{H}.month', 'date "2026-12-01"', 'date');
shows('{CH}.axes', 'Axes (x = "Day", y = "")', 'Axes');
shows('{F}.current', 'Card (front = "c", back = "d")', 'Card');
shows('[Card (front = "a", back = "b"), (front = "c", back = "d")]', '[Card (front = "a", back = "b"), Card (front = "c", back = "d")]', 'Card list');
shows('[(front = "c", back = "d"), Card (front = "a", back = "b")]', '[Card (front = "c", back = "d"), Card (front = "a", back = "b")]', 'Card list');
shows('let c = (front = "c", back = "d") in [c, {F}.current]', '[Card (front = "c", back = "d"), Card (front = "c", back = "d")]', 'Card list');
shows('if true then (front = "a", back = "b") else Card (front = "c", back = "d")', 'Card (front = "a", back = "b")', 'Card');
shows('let f (c : Card) = c in f (front = "x", back = "y")', 'Card (front = "x", back = "y")', 'Card');
shows('(front = "c", back = "d")', '(front = "c", back = "d")', '(front : string, back : string)');
shows('filter (fun c -> c.front != "") {F}.pairs + [(front = "x", back = "y")]', '[Card (front = "a", back = "b"), Card (front = "c", back = "d"), Card (front = "x", back = "y")]', 'Card list');
shows('[(label = "a", value = 1)] + {CH}.points', '[Point (label = "a", value = 1), Point (label = "Mon", value = 1), Point (label = "", value = 2)]', 'Point list');
shows('{V}.recorded', 'date "2026-12-03"', 'date');
shows('{CD}.left.days * 24 + {CD}.left.hours', '51', 'number');
shows('let (d, h, _, _) = {CD}.left in d * 24 + h', '51', 'number');
const noDate = evaluateInNote([{ id: 'z', type: 'countdown', label: 'Z', dateTime: '' }], '{Z}.left', { now: NOW });
check('a countdown without a date has no time left', noDate.error?.code === 'noValue');

// removed outputs: saved formulas that name them are rewritten to the tuple outputs
const retired = [
    { id: 't', type: 'todo', label: 'T', todos: [{ text: 'a', checked: true }, { text: 'b', checked: false }] },
    { id: 'w', type: 'world_clock', label: 'W', clocks: [{ zone: 'UTC' }] },
    { id: 'ch', type: 'chart', label: 'CH', chartValues: '1, 2', chartLabels: 'Mon, Tue' },
    { id: 'tl', type: 'timeline', label: 'TL', timelineEvents: [{ date: '2026-12-01', title: 'A' }] },
    { id: 'h', type: 'habit', label: 'H', habitDays: { '2026-12-01': { done: true } } },
];
check('a removed output is rewritten to its replacement', links.upgradeExpression(retired, '{T}.done / {#t}.total') === '({T}.progress.done) / ({#t}.progress.total)');
check('outputs still offered are left alone', links.upgradeExpression(retired, '{H}.streak + {H}.days + {T}.progress.done') === '{H}.streak + {H}.days + {T}.progress.done');
check('references inside text are left alone', links.upgradeExpression(retired, '"{T}.done"') === '"{T}.done"');
check('removed outputs are not offered', ['done', 'total'].every((o) => !WIDGET_OUTPUTS.todo[o]) && !WIDGET_OUTPUTS.world_clock.hours && !WIDGET_OUTPUTS.chart.values && !WIDGET_OUTPUTS.timeline.dates);
const oldLinks = resolveNoteLinks([...retired,
    { id: 'c1', type: 'counter', label: 'C1', links: { value: '{T}.done * 10 + {T}.total' } },
    { id: 'c2', type: 'counter', label: 'C2', links: { value: 'length {W}.hours + {W}.minutes[0] * 0' } },
    { id: 'c3', type: 'counter', label: 'C3', links: { value: 'sum {CH}.values + length {CH}.labels' } },
    { id: 'c4', type: 'counter', label: 'C4', links: { value: 'length {TL}.dates' } },
], { now: NOW }).results;
check('a saved formula naming removed outputs still works', oldLinks.c1.value.value === 12 && oldLinks.c2.value.value === 1 && oldLinks.c3.value.value === 5 && oldLinks.c4.value.value === 1, JSON.stringify(oldLinks));

check('toggle state gives the state\'s name', evaluateInNote([{ id: 'n', type: 'toggle', label: 'Mode', toggleOn: true, toggleOnLabel: ' Away ', toggleOffLabel: 'Home' }], '{Mode}.state').value === 'Away' && evaluateInNote([{ id: 'n', type: 'toggle', label: 'Mode' }], '{Mode}.state').value === 'Off');
// removed built-ins: saved formulas that call them are rewritten
const up = (source) => links.upgradeExpression([], source);
check('old lists, comments and text positions are rewritten', up('[1; 2] + [[3; 4]; []]') === '[1, 2] + [[3, 4], []]' && up('"a;b".[0]') === '"a;b"[0]' && up('(* hours *) 2 + 3') === '# hours\n2 + 3' && up('2 (* a\n   b *)') === '2 # a\n# b');
check('old comments with text and nesting are rewritten', up('1 (* say "*)" (* in *) *) + 2') === '1 # say "*)" (* in *)\n+ 2');
check('old syntax in an f-string value is rewritten, its text left alone', up('f"x; {join [1; 2] "; "} {{;}}"') === 'f"x; {join [1, 2] "; "} {{;}}"' && up('f"{ {Pages}.value }"') === 'f"{ {Pages}.value }"');
check('the new syntax comes back as it is', ['[1, 2]', '1 # a; (* b *) [c; d]', '(*) 2 3', 'reduce (**) 1 [2]', '{A; B}.value', '"[1; 2]"', 's[0]'].every((source) => up(source) === source));
check('fold_left, exists and for_all are rewritten', up('fold_left (+) 0 [1; 2] + (if exists f xs && for_all f xs then 1 else 0)') === 'reduce (+) 0 [1, 2] + (if any f xs && all f xs then 1 else 0)');
check('fst, snd and first are rewritten', links.upgradeExpression([], 'fst (1, 2) + snd (3, 4) + first [5]') === '(fun (a, _) -> a) (1, 2) + (fun (_, b) -> b) (3, 4) + (fun xs -> xs[0]) [5]');
check('a formula\'s own first is left alone', links.upgradeExpression([], 'let first xs = xs[0] in first [5]') === 'let first xs = xs[0] in first [5]');
check('a saved formula calling fst still works', evaluateInNote(sample, 'fst {Chapters}.progress + snd (1, 2)', { now: NOW }).value === 5);

// a note's definitions: let and struct lines every linked field can use
const DEFS = `# shared
struct person = (name : string, age : number)
struct pet = (name : string, age : number)
struct team = (lead : person, size : number)
let goal = 300
let left = goal - {Pages}.value
let rec fact n = if n <= 1 then 1 else n * fact (n - 1)
let ada = person (name = "Ada", age = 36)
let older p = person (name = p.name, age = p.age + 1)
let id x = x`;
const withDefs = (source) => evaluateInNote(sample, source, { now: NOW, definitions: DEFS });
const defShows = (source, want) => {
    const got = withDefs(source);
    check(`with definitions, ${source} gives ${want}`, !got.error && formatValue(got.value) === want, got.error ? JSON.stringify(got.error) : formatValue(got.value));
};
const defRefuses = (source, code) => {
    const got = withDefs(source);
    check(`with definitions, ${source} fails with ${code}`, got.error?.code === code, JSON.stringify(got.error || got.value));
};
defShows('goal * 2', '600');
defShows('left', '180');
defShows('fact 5', '120');
defShows('ada', 'person (name = "Ada", age = 36)');
defShows('older ada', 'person (name = "Ada", age = 37)');
defShows('(older ada).age', '37');
defShows('(team (lead = ada, size = 3)).lead.name', '"Ada"');
defShows('[id 1, length (id "ab")]', '[1, 2]');
defShows('map person [(name = "A", age = 1)]', '[person (name = "A", age = 1)]');
defShows('let goal = 1 in goal', '1');
defShows('older (pet (name = "Rex", age = 3))', 'person (name = "Rex", age = 4)');
defShows('(fun p -> p.name) (pet (name = "Rex", age = 3))', '"Rex"');
defRefuses('pet (name = "Rex", age = 3) == ada', 'typeMismatch');
defRefuses('person (name = "Ada")', 'unknownField');
defRefuses('person (name = "Ada", age = 1, extra = 2)', 'unknownField');
check('a named struct\'s type is its name', links.typeInNote(sample, 'older ada', { definitions: DEFS }).type === 'person');
check('a definition\'s type is shown', JSON.stringify(links.checkNoteDefinitions(sample, DEFS).names.find((n) => n.name === 'older')) === JSON.stringify({ name: 'older', kind: 'let', type: '(name : string, age : number, ..) -> person' }));
check('a struct\'s fields are shown', links.checkNoteDefinitions(sample, DEFS).names[0].type === '(name : string, age : number)');
check('definitions with no errors list none', links.checkNoteDefinitions(sample, DEFS).errors.length === 0);
// a broken definition breaks only what uses it
const broken = 'let good = 2\nlet bad = 1 + "x"\nlet zero = 1 / 0\nlet missing = {Nowhere}.value';
const brokenCheck = links.checkNoteDefinitions(sample, broken);
check('a definition that can\'t be typed is listed with its place', brokenCheck.errors.length === 1 && brokenCheck.errors[0].name === 'bad' && broken.slice(brokenCheck.errors[0].error.start, brokenCheck.errors[0].error.end) === '"x"', JSON.stringify(brokenCheck.errors));
check('the others still work', evaluateInNote(sample, 'good * 3', { now: NOW, definitions: broken }).value === 6);
check('a name that failed to type is unknown', evaluateInNote(sample, 'bad', { now: NOW, definitions: broken }).error?.code === 'unknownName');
const zero = evaluateInNote(sample, 'zero + 1', { now: NOW, definitions: broken }).error;
check('a definition that fails when worked out names itself', zero?.code === 'divideByZero' && zero.definition === 'zero' && zero.start === 0 && zero.end === 4, JSON.stringify(zero));
check('a definition is only worked out when used', evaluateInNote(sample, 'good', { now: NOW, definitions: broken }).value === 2);
check('a definition reading a missing widget fails where used', evaluateInNote(sample, 'missing', { now: NOW, definitions: broken }).error?.code === 'sourceMissing');
// syntax
const syntaxOf = (text) => links.checkNoteDefinitions(sample, text).errors[0]?.error;
check('a definition has no in', syntaxOf('let a = 1 in a')?.code === 'syntax');
check('a name is defined once', syntaxOf('let a = 1\nlet a = 2')?.detail === 'boundTwice');
check('a struct\'s field is declared once', syntaxOf('struct p = (a : number, a : string)')?.detail === 'fieldTwice');
check('a struct field\'s type must be known', syntaxOf('struct p = (a : colour)')?.code === 'unknownName');
check('struct types can be lists, tuples and functions', links.checkNoteDefinitions(sample, 'struct p = (tags : string list, at : number * number, f : number -> bool)').names[0]?.type === '(tags : string list, at : number * number, f : number -> bool)');
check('only lets and structs', syntaxOf('1 + 2')?.code === 'syntax');
const halfBroken = 'let a = 1\nlet b = (2 +\nlet c = a + 1\nstruct p = (x number)\nlet d = c * 10';
const halfChecked = links.checkNoteDefinitions(sample, halfBroken);
check('a definition that can\'t be read leaves the others', halfChecked.errors.length === 2 && halfChecked.names.map((n) => n.name).join() === 'a,c,d' && evaluateInNote(sample, 'd', { now: NOW, definitions: halfBroken }).value === 20, JSON.stringify(halfChecked));
check('errors are listed in the order written', halfChecked.errors[0].error.start < halfChecked.errors[1].error.start);
check('a nested let in a definition is not a new definition', links.checkNoteDefinitions(sample, 'let a =\n  let b = 2 in b * 3\nlet c = a').names.map((n) => n.name).join() === 'a,c' && evaluateInNote(sample, 'c', { now: NOW, definitions: 'let a =\n  let b = 2 in b * 3\nlet c = a' }).value === 6);
check('empty definitions are fine', links.checkNoteDefinitions(sample, '  \n').errors.length === 0 && evaluateInNote(sample, '1', { now: NOW, definitions: '' }).value === 1);
check('struct is a keyword', evaluate('let struct = 1 in struct').error?.code === 'syntax');
// definitions in the whole note: links, references, loops
const defNote = [
    { id: 'p', type: 'counter', label: 'P', counterValue: 10 },
    { id: 'q', type: 'counter', label: 'Q', links: { value: 'target - {P}.value' } },
    { id: 'r', type: 'counter', label: 'R', links: { value: 'loop' } },
];
const defResults = resolveNoteLinks(defNote, { now: NOW, definitions: 'let target = 25\nlet loop = {R}.value + 1' }).results;
check('a link uses the note\'s definitions', defResults.q.value.value === 15, JSON.stringify(defResults.q));
check('a definition reading the field that uses it is a loop', defResults.r.value.error?.code === 'circular', JSON.stringify(defResults.r));
check('definitions stored with widget ids read by title', toDisplayExpression(defNote, 'let a = {#p}.value') === 'let a = {P}.value' && toStoredExpression(defNote, 'let a = {P}.value') === 'let a = {#p}.value');

// an equation's LaTeX can be read and linked
const eqNote = resolveNoteLinks([
    { id: 'e1', type: 'equation', label: 'E1', text: 'a^2 + b^2' },
    { id: 'e2', type: 'equation', label: 'E2', text: 'typed', links: { text: 'f"{ {E1}.text } = c^2"' } },
], { now: NOW });
check('an equation can be linked from another equation', eqNote.blocks[1].text === 'a^2 + b^2 = c^2' && !eqNote.results.e2.text.error, JSON.stringify(eqNote.results));
check('a linked equation must be text', resolveNoteLinks([{ id: 'e', type: 'equation', label: 'E', links: { text: '42' } }], { now: NOW }).results.e.text.error?.code === 'typeMismatch');

// the outputs folded into structs: each one written the old way gives what it gave
const folded = {
    '{Chapters}.left': 2, '{Chapters}.percent': 60, '{Chapters}.items': '["Chapter 1","Chapter 2","Chapter 3","Chapter 4","Chapter 5"]',
    '{Chapters}.done_items': '["Chapter 1","Chapter 2","Chapter 3"]', '{Chapters}.left_items': '["Chapter 4","Chapter 5"]',
    '{Study}.total': 7, '{Study}.today': true, '{Exam}.days': 13, '{Exam}.hours': 333, '{Exam}.minutes': 19980,
};
Object.entries(folded).forEach(([source, want]) => {
    const got = evaluateInNote(sample, source, { now: NOW });
    check(`${source} still gives ${want}`, !got.error && (typeof want === 'string' ? JSON.stringify(got.value) === want : got.value === want), JSON.stringify(got));
});
// timelines, flashcards, maps, quotes, callouts and code take values from elsewhere
{
    const note = (blocks) => resolveNoteLinks(blocks, { now: NOW });
    const tl = (links, events = []) => ({ id: 't', type: 'timeline', label: 'Plan', timelineEvents: events, links });
    const ms = '[(date = date "2026-12-20", title = "Draft"), (date = date "2026-12-10", title = "Outline"), (date = date "2026-12-30", title = "Submit")]';
    const ms2 = '[(date = date "2026-12-20", title = "Draft", status = "Not started"), (date = date "2026-12-10", title = "Outline", status = "Done"), (date = date "2026-12-30", title = "Submit", status = "Not started")]';
    const r1 = note([tl({ milestones: ms }, [{ id: 'old', title: 'draft', date: '2026-01-01', status: 'in-progress' }, { id: 'o2', title: 'Outline', status: 'completed' }])]);
    const ev = r1.blocks[0].timelineEvents;
    check('a linked timeline shows the milestones its link gives', !r1.results.t.milestones.error && ev.map((e) => `${e.date} ${e.title} ${e.status}`).join('|') === '2026-12-20 Draft in-progress|2026-12-10 Outline completed|2026-12-30 Submit pending', JSON.stringify(r1.results.t));
    check('a linked milestone without a status keeps the one set by hand, by title', ev[0].id === 'old' && ev.every((e) => !e.statusFromLink));
    const r2 = note([tl({ milestones: '[(date = date "2026-12-20", title = "Draft", description = "v1", status = "in progress")]' }, [{ id: 'old', title: 'Draft', status: 'completed' }])]).blocks[0].timelineEvents[0];
    check('a status the link gives wins, and fixes the milestone\'s dot', r2.status === 'in-progress' && r2.statusFromLink === true && r2.desc === 'v1');
    check('a linked timeline\'s outputs follow its link', evaluateInNote([tl({ milestones: ms2 })], '[{Plan}.progress.done, {Plan}.progress.total]', { now: NOW }).value.join() === '1,3' && evaluateInNote([tl({ milestones: ms2 })], '{Plan}.upcoming.title', { now: NOW }).value === 'Draft');
    check('a milestone needs a date and a title, and a known status', note([tl({ milestones: '[(title = "x")]' })]).results.t.milestones.error?.code === 'typeMismatch' && note([tl({ milestones: '[(date = today (), title = "x", status = "late")]' })]).results.t.milestones.error?.code === 'typeMismatch');
    check('one timeline can take another\'s milestones', note([{ id: 'a', type: 'timeline', label: 'A', timelineEvents: [{ id: '1', date: '2026-12-02', title: 'x', desc: '', status: 'completed' }] }, tl({ milestones: '{A}.milestones' })]).blocks[1].timelineEvents[0].status === 'completed');
    check('upcoming is the not-done milestone with the earliest date', evaluateInNote([{ id: 'u', type: 'timeline', label: 'U', timelineEvents: [{ date: '2026-12-20', title: 'b' }, { date: '2026-12-05', title: 'a', status: 'completed' }, { date: '2026-12-09', title: 'c' }] }], '{U}.upcoming.title', { now: NOW }).value === 'c' && evaluateInNote([{ id: 'u', type: 'timeline', label: 'U', timelineEvents: [] }], '{U}.upcoming', { now: NOW }).error?.code === 'noValue');
    check('a saved {T}.next still means the earliest date not done', links.upgradeExpression([tl({})], '{Plan}.next').includes('sort'));
    const fc = note([{ id: 'f', type: 'flashcards', label: 'Deck', cards: [{ front: 'a', back: 'b' }], links: { pairs: '[(front = "hola", back = "hello"), (front = "adios", back = "bye")]' } }]);
    check('a linked deck gets its cards', fc.blocks[0].cards.length === 2 && fc.blocks[0].cards[1].back === 'bye' && evaluateInNote(fc.blocks, '{Deck}.index', { now: NOW }).value === 0);
    check('a deck needs a front and a back on each card', note([{ id: 'f', type: 'flashcards', label: 'Deck', links: { pairs: '[(front = "x")]' } }]).results.f.pairs.error?.code === 'typeMismatch');
    const mp = note([{ id: 'm', type: 'map', label: 'M', pins: [], links: { pins: '[(latitude = 12.9716, longitude = 77.5946), (latitude = 1, longitude = 2)]' } }]);
    check('linked pins are dropped where their link says', mp.blocks[0].pins.map((p) => `${p.label}@${p.lat},${p.lng}`).join('|') === '@12.9716,77.5946|@1,2', JSON.stringify(mp.results.m));
    check('one map can take another\'s pins, labels and all', note([{ id: 'a', type: 'map', label: 'A', pins: [{ id: 'p', label: 'Home', lat: 1, lng: 2 }] }, { id: 'm', type: 'map', label: 'M', links: { pins: '{A}.pins' } }]).blocks[1].pins[0].label === 'Home');
    check('a pin must lie on the map', note([{ id: 'm', type: 'map', label: 'M', links: { pins: '[(latitude = 95, longitude = 0)]' } }]).results.m.pins.error?.code === 'typeMismatch');
    const q = note([{ id: 'q', type: 'quote', label: '', text: 'x', links: { author: 'upper "ada"' } }]);
    check('a quote\'s author can be linked', q.blocks[0].author === 'ADA');
    check('a callout\'s kind and a code block\'s language take one of their options', note([{ id: 'c', type: 'callout', links: { kind: '"Warning"' } }]).blocks[0].calloutType === 'warning' && note([{ id: 'c', type: 'callout', links: { kind: '"loud"' } }]).results.c.kind.error?.code === 'invalidValue' && note([{ id: 'k', type: 'code', links: { language: '"python"' } }]).blocks[0].language === 'python');
    check('every widget with a colour gives it', evaluateInNote([{ id: 'p', type: 'progress', label: 'P', color: 'green' }], '{P}.color == Color.GREEN', { now: NOW }).value === true && evaluateInNote([{ id: 'p', type: 'progress', label: 'P' }], '{P}.color.name', { now: NOW }).value === 'DEFAULT' && evaluateInNote([{ id: 'c', type: 'callout', label: 'C' }], '{C}.color', { now: NOW }).error?.code === 'unknownOutput');
    check('a colour output follows a colour link', evaluateInNote([{ id: 'p', type: 'progress', label: 'P', links: { color: 'Color.RED' } }], '{P}.color.name', { now: NOW }).value === 'RED');
    check('the colour output is typed Color', links.typeInNote([{ id: 'p', type: 'progress', label: 'P' }], '{P}.color').type === 'Color');
    check('a sketch gives its strokes', evaluateInNote([{ id: 's', type: 'sketch', label: 'S', strokes: [{}, {}] }], '{S}.strokes', { now: NOW }).value === 2);
    check('the code languages a link takes are the widget\'s', JSON.stringify(links.CODE_LANGUAGE_OPTIONS) === JSON.stringify(CODE_LANGUAGES));
}
check('a removed output is offered no more', ['left', 'percent', 'items', 'done_items', 'left_items'].every((o) => !WIDGET_OUTPUTS.todo[o]) && ['dates', 'total', 'last', 'today'].every((o) => !WIDGET_OUTPUTS.habit[o]) && ['days', 'hours', 'minutes'].every((o) => !WIDGET_OUTPUTS.countdown[o]) && !WIDGET_OUTPUTS.chart.total && ['total', 'done', 'next'].every((o) => !WIDGET_OUTPUTS.timeline[o]));
check('a timeline\'s progress counts undated milestones too', JSON.stringify(evaluateInNote([{ id: 'tl', type: 'timeline', label: 'TL', timelineEvents: [{ title: 'a', status: 'completed' }, { date: '2026-12-01', title: 'b' }] }], '{TL}.progress', { now: NOW }).value.fields) === '{"done":1,"total":2,"percent":50}');

// f-strings
const fv = (source, blocks = sample) => { const r = evaluateInNote(blocks, source, { now: NOW }); return r.error ? `error ${r.error.code}` : formatValue(r.value); };
check('an f-string uses the built-in concat even when the formula names one', fv('let concat = 5 in f"x{concat}"') === '"x5"' && fv('let concat a b = 0 in f"x{concat 1 2}y"') === '"x0y"');
check('a name f at the end is not an f-string', fv('let f x = x in f == f') === 'true' && fv('let f = 2 in f') === '2');
check('f with a space applies f', fv('let f s = upper s in f "x"') === '"X"');
check('f-strings nest', fv('let x = "in" in f"a {f"<{x}>"} b"') === '"a <in> b"');
check('an f-string\'s type is string', links.typeInNote(sample, 'f"{1}"').type === 'string');
check('an unclosed f-string value is a syntax error at the value', (() => { const e = evaluateInNote(sample, 'f"open {1"').error; return e?.code === 'syntax' && e.start === 7; })());
const fBlocks = [{ id: 'p', type: 'counter', label: 'Pages', counterValue: 120 }];
check('references in an f-string are stored by id, braces in its text are not', toStoredExpression(fBlocks, 'f"{ {Pages}.value } and {{Pages}}"') === 'f"{ {#p}.value } and {{Pages}}"' && toDisplayExpression(fBlocks, 'f"{ {#p}.value }"') === 'f"{ {Pages}.value }"');
check('a removed output in an f-string is rewritten', links.upgradeExpression([{ id: 't', type: 'todo', label: 'T', todos: [] }], 'f"{ {T}.percent }%"') === 'f"{ ({T}.progress.percent) }%"');
check('an f-string is coloured as text with its values coloured as code', JSON.stringify(expr.highlightTokens('f"a {x} b"').filter((run) => run.text).map((run) => run.kind)) === '["text","name","text"]');

console.log(`firescript: ${passed} passed, ${failed} failed (${exampleCount} doc examples)`);
if (failed) process.exit(1);
