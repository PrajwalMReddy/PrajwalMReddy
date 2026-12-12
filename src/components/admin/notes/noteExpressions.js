/**
 * The small expression language behind linked widget fields. Reference: doc/expressions.md.
 *
 * Pure and self-contained: a hand-written tokenizer, parser and interpreter. Nothing here uses
 * eval or new Function and nothing writes anywhere.
 *
 * Functions are values, as in OCaml: a lambda is an expression like any other, so it can be named
 * with let, put in a list, returned from if or from another function, passed by name and called
 * directly. `let` is not recursive; `let rec` is, and its names see each other. Because a
 * function can now call itself, the step limit and the call-depth limit are what make every
 * expression finish: past either, the field shows "Too much to work out".
 *
 * Values are plain JavaScript: number, string (text), boolean, array (list), date ({ kind: 'date',
 * ms }: a calendar day, YYYY-MM-DD, at local midnight), and function values
 * ({ kind: 'fn', name? }) for lambdas and built-ins. An error is a value too ({ kind: 'error', code,
 * start, end, ... }) and travels up to the field that owns the expression.
 */

export const STEP_LIMIT = 100000;
// How deeply an expression may be written (nested brackets, ifs and so on).
export const DEPTH_LIMIT = 100;
// How deeply working it out may go, calls included: what stops runaway recursion.
export const EVAL_DEPTH_LIMIT = 1000;

/* ---------- errors ---------- */

export const ERROR_CODES = [
    'syntax',
    'unknownName',
    'unknownOutput',
    'sourceMissing',
    'circular',
    'typeMismatch',
    'invalidValue',
    'noValue',
    'divideByZero',
    'wrongArgs',
    'stepLimit',
    'notCallable',
];

export const makeError = (code, node, extra = {}) => ({
    kind: 'error',
    code,
    start: node?.start ?? 0,
    end: node?.end ?? 0,
    ...extra,
});

export const isError = (value) => Boolean(value && typeof value === 'object' && value.kind === 'error');
const isFn = (value) => Boolean(value && typeof value === 'object' && value.kind === 'fn');
export const isDate = (value) => Boolean(value && typeof value === 'object' && value.kind === 'date');

/* ---------- dates ---------- */
// A date is a calendar day (year, month, day) in local time, with no time of day. It is written
// YYYY-MM-DD and nothing else. Day arithmetic works on calendar days, so a clock change never
// makes a day 23 or 25 hours long.

const pad = (n) => String(n).padStart(2, '0');

/** A date from its parts (month 1–12), or null when the parts don't name a real day. */
export const makeDate = (year, month, day) => {
    if (![year, month, day].every(Number.isInteger) || year < 1000 || year > 9999) return null;
    const js = new Date(year, month - 1, day);
    if (js.getFullYear() !== year || js.getMonth() !== month - 1 || js.getDate() !== day) return null;
    return { kind: 'date', ms: js.getTime() };
};

/** Reads exactly "2026-12-25" (four-digit year, two-digit month and day); null for anything else. */
export const parseDateText = (text) => {
    const m = String(text ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? makeDate(Number(m[1]), Number(m[2]), Number(m[3])) : null;
};

const dateParts = (value) => {
    const js = new Date(value.ms);
    return { year: js.getFullYear(), month: js.getMonth() + 1, day: js.getDate() };
};

/** "2026-12-25". */
export const dateText = (value) => {
    const { year, month, day } = dateParts(value);
    return `${year}-${pad(month)}-${pad(day)}`;
};

// Calendar days from a to b.
const dayNumber = (value) => {
    const { year, month, day } = dateParts(value);
    return Date.UTC(year, month - 1, day) / 86400000;
};

const shiftDate = (value, { days = 0, months = 0 }) => {
    const { year, month, day } = dateParts(value);
    let y = year;
    let m = month + months;
    y += Math.floor((m - 1) / 12);
    m = ((((m - 1) % 12) + 12) % 12) + 1;
    // Adding months keeps the day, or the month's last day when it is shorter (31 Jan + 1 month = 28 Feb).
    const last = new Date(y, m, 0).getDate();
    const js = new Date(y, m - 1, Math.min(day, last) + days);
    return { kind: 'date', ms: js.getTime() };
};

export const typeOf = (value) => {
    if (typeof value === 'number') return 'number';
    if (typeof value === 'string') return 'text';
    if (typeof value === 'boolean') return 'boolean';
    if (Array.isArray(value)) return 'list';
    if (isFn(value)) return 'function';
    if (isDate(value)) return 'date';
    return 'none';
};

class ExprError extends Error {
    constructor(error) {
        super(error.code);
        this.error = error;
    }
}
const fail = (code, node, extra) => {
    throw new ExprError(makeError(code, node, extra));
};

/* ---------- tokenizer ---------- */

const KEYWORDS = new Set(['if', 'then', 'else', 'let', 'rec', 'in', 'and', 'or', 'not', 'true', 'false']);
const SYMBOLS = [
    ['=>', '=>'],
    ['>=', '>='],
    ['<=', '<='],
    ['!=', '!='],
    ['==', '='],
    ['≠', '!='],
    ['≥', '>='],
    ['≤', '<='],
    ['×', '*'],
    ['÷', '/'],
    ['−', '-'],
    ['+', '+'],
    ['-', '-'],
    ['*', '*'],
    ['/', '/'],
    ['%', '%'],
    ['=', '='],
    ['<', '<'],
    ['>', '>'],
    ['(', '('],
    [')', ')'],
    ['[', '['],
    [']', ']'],
    [':', ':'],
    [',', ','],
    ['.', '.'],
];

export const tokenize = (source) => {
    const text = String(source ?? '');
    const tokens = [];
    let i = 0;
    while (i < text.length) {
        const ch = text[i];
        if (/\s/.test(ch)) {
            i += 1;
            continue;
        }
        const start = i;
        if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(text[i + 1] || ''))) {
            let j = i;
            while (j < text.length && /[0-9]/.test(text[j])) j += 1;
            if (text[j] === '.' && /[0-9]/.test(text[j + 1] || '')) {
                j += 1;
                while (j < text.length && /[0-9]/.test(text[j])) j += 1;
            }
            tokens.push({ type: 'number', value: Number(text.slice(i, j)), start, end: j });
            i = j;
            continue;
        }
        if (ch === '"' || ch === '“' || ch === '”') {
            let j = i + 1;
            let value = '';
            while (j < text.length && text[j] !== '"' && text[j] !== '”' && text[j] !== '“') {
                if (text[j] === '\\' && j + 1 < text.length) {
                    value += text[j + 1];
                    j += 2;
                } else {
                    value += text[j];
                    j += 1;
                }
            }
            if (j >= text.length) fail('syntax', { start, end: text.length }, { detail: 'unclosedText' });
            tokens.push({ type: 'string', value, start, end: j + 1 });
            i = j + 1;
            continue;
        }
        if (ch === '{') {
            const close = text.indexOf('}', i + 1);
            if (close === -1) fail('syntax', { start, end: text.length }, { detail: 'unclosedReference' });
            tokens.push({ type: 'ref', value: text.slice(i + 1, close).trim(), start, end: close + 1 });
            i = close + 1;
            continue;
        }
        if (/[A-Za-z_]/.test(ch)) {
            let j = i;
            while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j += 1;
            const word = text.slice(i, j);
            tokens.push({ type: KEYWORDS.has(word) ? word : 'name', value: word, start, end: j });
            i = j;
            continue;
        }
        const symbol = SYMBOLS.find(([written]) => text.startsWith(written, i));
        if (symbol) {
            tokens.push({ type: symbol[1], value: symbol[0], start, end: i + symbol[0].length });
            i += symbol[0].length;
            continue;
        }
        fail('syntax', { start, end: start + 1 }, { detail: 'unexpectedCharacter', text: ch });
    }
    tokens.push({ type: 'eof', start: text.length, end: text.length });
    return tokens;
};

/* ---------- parser ---------- */
// Precedence, loosest first: lambda / if / let  <  or  <  and  <  not  <  comparison
// <  + -  <  * /  <  unary -  <  call, .output  <  literals, names, ( ), [ ].

export const parse = (source) => {
    const tokens = tokenize(source);
    let pos = 0;
    let depth = 0;
    const peek = (offset = 0) => tokens[Math.min(pos + offset, tokens.length - 1)];
    const next = () => tokens[pos++];
    const expect = (type) => {
        const token = peek();
        if (token.type !== type) fail('syntax', token, { detail: 'expected', expected: type, found: token.type });
        return next();
    };
    const guard = (token) => {
        depth += 1;
        if (depth > DEPTH_LIMIT) fail('stepLimit', token);
    };

    // `x =>` or `(a, b) =>` ahead?
    const lambdaAhead = () => {
        if (peek().type === 'name' && peek(1).type === '=>') return true;
        if (peek().type !== '(') return false;
        let k = 1;
        if (peek(k).type === ')') return peek(k + 1).type === '=>';
        for (;;) {
            if (peek(k).type !== 'name') return false;
            k += 1;
            if (peek(k).type === ')') return peek(k + 1).type === '=>';
            if (peek(k).type !== ',') return false;
            k += 1;
        }
    };

    const parseExpression = () => {
        const token = peek();
        guard(token);
        let node;
        if (lambdaAhead()) node = parseLambda();
        else if (token.type === 'let') node = parseLet();
        else if (token.type === 'if' && !(peek(1).type === '(' && isIfCall())) node = parseIfThen();
        else node = parseOr();
        depth -= 1;
        return node;
    };

    // `if(c, a, b)` is the call form; `if (c) then a else b` is the keyword form.
    const isIfCall = () => {
        let k = 1;
        let level = 0;
        for (; peek(k).type !== 'eof'; k += 1) {
            const type = peek(k).type;
            if (type === '(' || type === '[') level += 1;
            else if (type === ')' || type === ']') {
                level -= 1;
                if (level === 0) break;
            } else if (type === ',' && level === 1) return true;
        }
        return peek(k + 1).type !== 'then';
    };

    const parseLambda = () => {
        const start = peek().start;
        const params = [];
        if (peek().type === 'name') params.push(next().value);
        else {
            expect('(');
            while (peek().type !== ')') {
                params.push(expect('name').value);
                if (peek().type === ',') next();
            }
            expect(')');
        }
        expect('=>');
        const body = parseExpression();
        return { type: 'lambda', params, body, start, end: body.end };
    };

    // let x = 1, f = x => x + 1 in …, with `let f(x) = x + 1` short for `let f = x => x + 1`.
    // `let rec` makes the names visible inside their own values, so functions can call
    // themselves and each other; every value of a let rec must be a function.
    const parseLet = () => {
        const start = next().start;
        const rec = peek().type === 'rec';
        if (rec) next();
        const bindings = [];
        do {
            if (bindings.length) next();
            const name = expect('name');
            let params = null;
            if (peek().type === '(') {
                next();
                params = [];
                while (peek().type !== ')') {
                    params.push(expect('name').value);
                    if (peek().type === ',') next();
                    else if (peek().type !== ')') fail('syntax', peek(), { detail: 'expected', expected: ')', found: peek().type });
                }
                expect(')');
            }
            const eq = expect('=');
            let value = parseExpression();
            if (params) value = { type: 'lambda', params, body: value, start: eq.end, end: value.end };
            if (rec && value.type !== 'lambda') fail('syntax', value, { detail: 'recNeedsFunction' });
            bindings.push({ name: name.value, value, start: name.start, end: name.end });
        } while (peek().type === ',');
        expect('in');
        const body = parseExpression();
        return { type: 'let', rec, bindings, body, start, end: body.end };
    };

    const parseIfThen = () => {
        const start = next().start;
        const test = parseExpression();
        expect('then');
        const then = parseExpression();
        expect('else');
        const otherwise = parseExpression();
        return { type: 'if', test, then, otherwise, start, end: otherwise.end };
    };

    const binary = (parseSide, ops) => () => {
        let left = parseSide();
        while (ops.includes(peek().type)) {
            const op = next();
            const right = parseSide();
            left = { type: 'binary', op: op.type, left, right, start: left.start, end: right.end, opStart: op.start, opEnd: op.end };
        }
        return left;
    };

    const parseNot = () => {
        if (peek().type === 'not') {
            const op = next();
            guard(op);
            const operand = parseNot();
            depth -= 1;
            return { type: 'unary', op: 'not', operand, start: op.start, end: operand.end };
        }
        return parseComparison();
    };

    const parseComparison = () => {
        const left = parseAdditive();
        if (['=', '!=', '<', '<=', '>', '>='].includes(peek().type)) {
            const op = next();
            const right = parseAdditive();
            return { type: 'binary', op: op.type, left, right, start: left.start, end: right.end, opStart: op.start, opEnd: op.end };
        }
        return left;
    };

    const parseUnary = () => {
        if (peek().type === '-') {
            const op = next();
            guard(op);
            const operand = parseUnary();
            depth -= 1;
            return { type: 'unary', op: '-', operand, start: op.start, end: operand.end };
        }
        return parsePostfix();
    };

    const parseMultiplicative = binary(parseUnary, ['*', '/', '%']);
    const parseAdditive = binary(parseMultiplicative, ['+', '-']);
    const parseAnd = binary(parseNot, ['and']);
    const parseOr = binary(parseAnd, ['or']);

    const parseArgs = () => {
        expect('(');
        const args = [];
        while (peek().type !== ')') {
            args.push(parseExpression());
            if (peek().type === ',') next();
            else if (peek().type !== ')') fail('syntax', peek(), { detail: 'expected', expected: ')', found: peek().type });
        }
        const close = expect(')');
        return { args, end: close.end };
    };

    const parsePostfix = () => {
        let node = parsePrimary();
        // Calls f(x) and positions list[0] bind tightest, left to right: xs[0][1], f(x)[0].
        while (peek().type === '(' || peek().type === '[') {
            if (peek().type === '(') {
                const { args, end } = parseArgs();
                node = { type: 'call', callee: node, args, start: node.start, end };
            } else {
                next();
                // xs[i] is a position; xs[from:to] and xs[from:to:step] are slices, any part left out.
                const part = () => (peek().type === ':' || peek().type === ']' ? null : parseExpression());
                const position = part();
                if (peek().type === ':') {
                    next();
                    const until = part();
                    let step = null;
                    if (peek().type === ':') {
                        next();
                        step = part();
                    }
                    const close = expect(']');
                    node = { type: 'slice', target: node, from: position, until, step, start: node.start, end: close.end };
                } else {
                    if (!position) fail('syntax', peek(), { detail: 'unexpected', found: peek().type });
                    const close = expect(']');
                    node = { type: 'index', target: node, position, start: node.start, end: close.end };
                }
            }
        }
        return node;
    };

    const parsePrimary = () => {
        const token = peek();
        switch (token.type) {
            case 'number':
                next();
                return { type: 'literal', value: token.value, start: token.start, end: token.end };
            case 'string':
                next();
                return { type: 'literal', value: token.value, start: token.start, end: token.end };
            case 'true':
            case 'false':
                next();
                return { type: 'literal', value: token.type === 'true', start: token.start, end: token.end };
            case 'name':
                next();
                return { type: 'name', name: token.value, start: token.start, end: token.end };
            case 'if': {
                next();
                const { args, end } = parseArgs();
                if (args.length !== 3) fail('wrongArgs', { start: token.start, end }, { name: 'if', expected: 3, found: args.length });
                return { type: 'if', test: args[0], then: args[1], otherwise: args[2], start: token.start, end };
            }
            case 'ref': {
                next();
                expect('.');
                const output = peek();
                if (output.type !== 'name' && output.type !== 'string' && !KEYWORDS.has(output.type)) {
                    fail('syntax', output, { detail: 'expected', expected: 'output', found: output.type });
                }
                next();
                return {
                    type: 'ref',
                    source: token.value,
                    output: String(output.value),
                    start: token.start,
                    end: output.end,
                    sourceEnd: token.end,
                };
            }
            case '(': {
                next();
                const inner = parseExpression();
                const close = expect(')');
                return { ...inner, start: token.start, end: close.end, grouped: true };
            }
            case '[': {
                next();
                const items = [];
                while (peek().type !== ']') {
                    items.push(parseExpression());
                    if (peek().type === ',') next();
                    else if (peek().type !== ']') fail('syntax', peek(), { detail: 'expected', expected: ']', found: peek().type });
                }
                const close = expect(']');
                return { type: 'list', items, start: token.start, end: close.end };
            }
            default:
                return fail('syntax', token, { detail: token.type === 'eof' ? 'unexpectedEnd' : 'unexpected', found: token.type });
        }
    };

    const root = parseExpression();
    if (peek().type !== 'eof') fail('syntax', peek(), { detail: 'unexpected', found: peek().type });
    checkNames(root);
    return root;
};

// The built-ins that take a function, and which argument it is.
export const FUNCTION_ARGUMENTS = { map: 1, filter: 1, reduce: 1, fold: 1, any: 1, all: 1 };

/**
 * Finds calls of names that mean nothing where they stand (`sqroot(4)`), so a typo in a function's
 * name shows when the expression is read, even in a branch that is not taken. Everything else about
 * names and calls is checked as the expression is worked out.
 */
const checkNames = (root) => {
    const visit = (node, scope) => {
        switch (node.type) {
            case 'literal':
            case 'ref':
            case 'name':
                return;
            case 'lambda': {
                const inner = new Set(scope);
                node.params.forEach((param) => inner.add(param));
                visit(node.body, inner);
                return;
            }
            case 'call': {
                const { callee } = node;
                if (callee.type === 'name' && !scope.has(callee.name) && !(BUILTINS[callee.name] || BUILTIN_ALIASES[callee.name])) {
                    fail('unknownName', callee, { name: callee.name });
                }
                visit(callee, scope);
                node.args.forEach((arg) => visit(arg, scope));
                return;
            }
            case 'let': {
                const inner = new Set(scope);
                if (node.rec) node.bindings.forEach((binding) => inner.add(binding.name));
                node.bindings.forEach((binding) => {
                    visit(binding.value, inner);
                    inner.add(binding.name);
                });
                visit(node.body, inner);
                return;
            }
            case 'if':
                visit(node.test, scope);
                visit(node.then, scope);
                visit(node.otherwise, scope);
                return;
            case 'list':
                node.items.forEach((item) => visit(item, scope));
                return;
            case 'unary':
                visit(node.operand, scope);
                return;
            case 'index':
                visit(node.target, scope);
                visit(node.position, scope);
                return;
            case 'slice':
                [node.target, node.from, node.until, node.step].forEach((part) => part && visit(part, scope));
                return;
            case 'binary':
                visit(node.left, scope);
                visit(node.right, scope);
                return;
            default:
                fail('syntax', node);
        }
    };
    visit(root, new Set());
};

/* ---------- built-ins ---------- */
// The whole standard library. Each entry documents itself; doc/expressions.md lists the same
// signatures and examples, and scripts/test-expressions.mjs checks them against each other.

const want = (value, type, node) => {
    if (isError(value)) throw new ExprError(value);
    if (typeOf(value) !== type) fail('typeMismatch', node, { expected: type, found: typeOf(value) });
    return value;
};

const numbersOf = (list, node) => list.map((item) => want(item, 'number', node));

// min(list) or min(a, b, ...)
const spread = (args, node) => (args.length === 1 && Array.isArray(args[0]) ? numbersOf(args[0], node) : args.map((a) => want(a, 'number', node)));

// Text as a number, as numbers() reads it: "1,200", "$40", "75%" and "3.5 h" all count; else null.
const looseNumber = (text) => {
    const match = text.trim().replace(/,/g, '').match(/^[^\d\sA-Za-z.-]*\s*(-?\d+(?:\.\d+)?)\s*[%a-zA-Z]*$/);
    return match ? Number(match[1]) : null;
};

// Whether a value is a function or holds one anywhere inside it.
const holdsFunction = (value) => isFn(value) || (Array.isArray(value) && value.some(holdsFunction));

const toText = (value, node) => {
    if (isFn(value)) fail('typeMismatch', node, { expected: 'text', found: 'function' });
    if (Array.isArray(value)) return value.map((item) => toText(item, node)).join(', ');
    if (isDate(value)) return dateText(value);
    if (typeof value === 'number') return String(Math.round(value * 1e9) / 1e9);
    return String(value);
};

/* ---------- seeded random numbers ---------- */
// The same seed always gives the same number, so a random value stays put across redraws, the
// dashboard and the PDF. The seed is any value: FNV-1a over its JSON hashes it, and one round of
// mulberry32 turns the hash into a number from 0 up to (not including) 1.
const wantSeed = (value, node) => {
    if (holdsFunction(value)) fail('typeMismatch', node, { expected: 'number', found: 'function' });
    return value;
};
const seedOf = (value) => (isDate(value) ? { date: dateText(value) } : value);
const seeded = (value) => {
    let h = 2166136261;
    for (const ch of JSON.stringify(seedOf(value))) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const BUILTINS = {
    sum: {
        signature: 'sum : number list -> number',
        description: 'Adds up a list of numbers. An empty list sums to 0.',
        example: 'sum([3, 4, 5])',
        result: '12',
        arity: [1, 1],
        run: ([list], { node }) => numbersOf(want(list, 'list', node), node).reduce((a, b) => a + b, 0),
    },
    avg: {
        signature: 'avg : number list -> number',
        description: 'The mean of a list of numbers. An empty list has no average.',
        example: 'avg([2, 4, 9])',
        result: '5',
        arity: [1, 1],
        run: ([list], { node }) => {
            const nums = numbersOf(want(list, 'list', node), node);
            if (!nums.length) fail('noValue', node);
            return nums.reduce((a, b) => a + b, 0) / nums.length;
        },
    },
    min: {
        signature: 'min : number list -> number',
        description: 'The smallest number. Also takes the numbers one by one: min(7, 2, 5).',
        example: 'min(7, 2, 5)',
        result: '2',
        arity: [1, Infinity],
        run: (args, { node }) => {
            const nums = spread(args, node);
            if (!nums.length) fail('noValue', node);
            return Math.min(...nums);
        },
    },
    max: {
        signature: 'max : number list -> number',
        description: 'The largest number. Also takes the numbers one by one: max(7, 2, 5).',
        example: 'max([7, 2, 5])',
        result: '7',
        arity: [1, Infinity],
        run: (args, { node }) => {
            const nums = spread(args, node);
            if (!nums.length) fail('noValue', node);
            return Math.max(...nums);
        },
    },
    count: {
        signature: 'count : \'a list -> number',
        description: 'How many items a list has.',
        example: 'count([4, 8, 15])',
        result: '3',
        arity: [1, 1],
        run: ([list], { node }) => want(list, 'list', node).length,
    },
    numbers: {
        signature: 'numbers : \'a list -> number list',
        description: 'Reads a list as numbers, in order: a number stays as it is, and text that reads as one becomes it ("1,200", "$40", "75%" and "3.5 h" all count). Anything else is left out. Use it on a table column, whose items are text.',
        example: 'numbers(["4", "n/a", "$2.5", 7])',
        result: '[4, 2.5, 7]',
        arity: [1, 1],
        run: ([list], { node }) =>
            want(list, 'list', node)
                .map((item) => (typeof item === 'number' ? item : typeof item === 'string' ? looseNumber(item) : null))
                .filter((item) => item !== null),
    },
    round: {
        signature: 'round : number -> ?places:number -> number',
        description: 'Rounds to a whole number, or to that many decimal places.',
        example: 'round(3.14159, 2)',
        result: '3.14',
        arity: [1, 2],
        run: ([value, places = 0], { node }) => {
            const factor = 10 ** Math.max(0, Math.min(10, Math.trunc(want(places, 'number', node))));
            return Math.round(want(value, 'number', node) * factor) / factor;
        },
    },
    abs: {
        signature: 'abs : number -> number',
        description: 'The number without its sign.',
        example: 'abs(-4)',
        result: '4',
        arity: [1, 1],
        run: ([value], { node }) => Math.abs(want(value, 'number', node)),
    },
    map: {
        signature: 'map : \'a list -> (\'a -> \'b) -> \'b list',
        description: 'Applies the function to every item and returns the new list.',
        example: 'map([1, 2, 3], x => x * 10)',
        result: '[10, 20, 30]',
        arity: [2, 2],
        run: ([list, fn], { node, call }) => want(list, 'list', node).map((item) => call(want(fn, 'function', node), [item])),
    },
    filter: {
        signature: 'filter : \'a list -> (\'a -> boolean) -> \'a list',
        description: 'Keeps the items for which the function returns true.',
        example: 'filter([5, 12, 8, 20], x => x > 7)',
        result: '[12, 8, 20]',
        arity: [2, 2],
        run: ([list, fn], { node, call }) =>
            want(list, 'list', node).filter((item) => want(call(want(fn, 'function', node), [item]), 'boolean', node)),
    },
    reduce: {
        signature: 'reduce : \'a list -> (\'b -> \'a -> \'b) -> \'b -> \'b',
        description: 'Folds the list into one value, starting from start. Also called fold.',
        example: 'reduce([1, 2, 3, 4], (total, x) => total * x, 1)',
        result: '24',
        arity: [3, 3],
        run: ([list, fn, initial], { node, call }) => {
            const f = want(fn, 'function', node);
            return want(list, 'list', node).reduce((total, item) => call(f, [total, item]), initial);
        },
    },
    concat: {
        signature: 'concat : \'a -> \'b -> … -> text',
        description: 'Joins values into one piece of text. Numbers and lists are written out.',
        example: 'concat("Week ", 3)',
        result: '"Week 3"',
        arity: [1, Infinity],
        run: (args, { node }) =>
            args.map((value) => toText(value, node)).join(''),
    },
    length: {
        signature: 'length : text -> number\nlength : \'a list -> number',
        description: 'How many characters a text has, or how many items a list has.',
        example: 'length("hello")',
        result: '5',
        arity: [1, 1],
        run: ([value], { node }) => {
            if (typeof value === 'string' || Array.isArray(value)) return value.length;
            return fail('typeMismatch', node, { expected: 'text', found: typeOf(value) });
        },
    },
    floor: {
        signature: 'floor : number -> number',
        description: 'Rounds down to a whole number.',
        example: 'floor(3.7)',
        result: '3',
        arity: [1, 1],
        run: ([value], { node }) => Math.floor(want(value, 'number', node)),
    },
    ceil: {
        signature: 'ceil : number -> number',
        description: 'Rounds up to a whole number.',
        example: 'ceil(3.2)',
        result: '4',
        arity: [1, 1],
        run: ([value], { node }) => Math.ceil(want(value, 'number', node)),
    },
    clamp: {
        signature: 'clamp : number -> number -> number -> number',
        description: 'Keeps the number between low and high.',
        example: 'clamp(140, 0, 100)',
        result: '100',
        arity: [3, 3],
        run: ([value, low, high], { node }) => {
            const lo = want(low, 'number', node);
            const hi = want(high, 'number', node);
            if (lo > hi) fail('invalidValue', node);
            return Math.max(lo, Math.min(hi, want(value, 'number', node)));
        },
    },
    pow: {
        signature: 'pow : number -> number -> number',
        description: 'The number raised to the power.',
        example: 'pow(2, 10)',
        result: '1024',
        arity: [2, 2],
        run: ([a, b], { node }) => {
            const value = want(a, 'number', node) ** want(b, 'number', node);
            if (!Number.isFinite(value)) fail('invalidValue', node);
            return value;
        },
    },
    sqrt: {
        signature: 'sqrt : number -> number',
        description: 'The square root. Negative numbers have none.',
        example: 'sqrt(81)',
        result: '9',
        arity: [1, 1],
        run: ([value], { node }) => {
            const n = want(value, 'number', node);
            if (n < 0) fail('invalidValue', node);
            return Math.sqrt(n);
        },
    },
    median: {
        signature: 'median : number list -> number',
        description: 'The middle number once the list is sorted (the mean of the two middle ones for an even count).',
        example: 'median([7, 1, 4, 10])',
        result: '5.5',
        arity: [1, 1],
        run: ([list], { node }) => {
            const nums = [...numbersOf(want(list, 'list', node), node)].sort((a, b) => a - b);
            if (!nums.length) fail('noValue', node);
            const mid = Math.floor(nums.length / 2);
            return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
        },
    },
    sort: {
        signature: 'sort : \'a list -> \'a list',
        description: 'The list in order, smallest, A or earliest first. All items must be numbers, all text or all dates.',
        example: 'sort([3, 1, 2])',
        result: '[1, 2, 3]',
        arity: [1, 1],
        run: ([list], { node }) => {
            const items = want(list, 'list', node);
            if (!items.length) return [];
            const type = typeOf(items[0]);
            if (type !== 'number' && type !== 'text' && type !== 'date') fail('typeMismatch', node, { expected: 'number', found: type });
            items.forEach((item) => want(item, type, node));
            const order = { number: (a, b) => a - b, text: (a, b) => a.localeCompare(b), date: (a, b) => a.ms - b.ms };
            return [...items].sort(order[type]);
        },
    },
    reverse: {
        signature: 'reverse : \'a list -> \'a list',
        description: 'The list back to front.',
        example: 'reverse([1, 2, 3])',
        result: '[3, 2, 1]',
        arity: [1, 1],
        run: ([list], { node }) => [...want(list, 'list', node)].reverse(),
    },
    first: {
        signature: 'first : \'a list -> \'a',
        description: 'The first item. An empty list has none.',
        example: 'first([4, 8, 15])',
        result: '4',
        arity: [1, 1],
        run: ([list], { node }) => {
            const items = want(list, 'list', node);
            if (!items.length) fail('noValue', node);
            return items[0];
        },
    },
    last: {
        signature: 'last : \'a list -> \'a',
        description: 'The last item. An empty list has none.',
        example: 'last([4, 8, 15])',
        result: '15',
        arity: [1, 1],
        run: ([list], { node }) => {
            const items = want(list, 'list', node);
            if (!items.length) fail('noValue', node);
            return items[items.length - 1];
        },
    },
    range: {
        signature: 'range : number -> number -> number list',
        description: 'The whole numbers from start to end, both included (at most 1,000).',
        example: 'range(1, 5)',
        result: '[1, 2, 3, 4, 5]',
        arity: [2, 2],
        run: ([a, b], { node }) => {
            const from = Math.ceil(want(a, 'number', node));
            const to = Math.floor(want(b, 'number', node));
            if (to - from + 1 > 1000) fail('stepLimit', node);
            return to < from ? [] : Array.from({ length: to - from + 1 }, (_, i) => from + i);
        },
    },
    any: {
        signature: 'any : \'a list -> (\'a -> boolean) -> boolean',
        description: 'True when the function returns true for at least one item.',
        example: 'any([3, 9, 4], x => x > 8)',
        result: 'true',
        arity: [2, 2],
        run: ([list, fn], { node, call }) =>
            want(list, 'list', node).some((item) => want(call(want(fn, 'function', node), [item]), 'boolean', node)),
    },
    all: {
        signature: 'all : \'a list -> (\'a -> boolean) -> boolean',
        description: 'True when the function returns true for every item (and for an empty list).',
        example: 'all([3, 9, 4], x => x > 2)',
        result: 'true',
        arity: [2, 2],
        run: ([list, fn], { node, call }) =>
            want(list, 'list', node).every((item) => want(call(want(fn, 'function', node), [item]), 'boolean', node)),
    },
    contains: {
        signature: 'contains : \'a list -> \'a -> boolean\ncontains : text -> text -> boolean',
        description: 'Whether the list has the value, or the text has the other text in it. Text ignores case.',
        example: 'contains([1, 2, 3], 2)',
        result: 'true',
        arity: [2, 2],
        run: ([where, value], { node }) => {
            if (Array.isArray(where)) return where.some((item) => deepEqual(item, value));
            if (typeof where === 'string') return where.toLowerCase().includes(want(value, 'text', node).toLowerCase());
            return fail('typeMismatch', node, { expected: 'list', found: typeOf(where) });
        },
    },
    join: {
        signature: 'join : \'a list -> ?separator:text -> text',
        description: 'Writes the items out as one text, with ", " or the separator between them.',
        example: 'join([1, 2, 3], " + ")',
        result: '"1 + 2 + 3"',
        arity: [1, 2],
        run: ([list, separator = ', '], { node }) => want(list, 'list', node).map((item) => toText(item, node)).join(want(separator, 'text', node)),
    },
    upper: {
        signature: 'upper : text -> text',
        description: 'The text in capitals.',
        example: 'upper("done")',
        result: '"DONE"',
        arity: [1, 1],
        run: ([value], { node }) => want(value, 'text', node).toUpperCase(),
    },
    lower: {
        signature: 'lower : text -> text',
        description: 'The text in small letters.',
        example: 'lower("Green")',
        result: '"green"',
        arity: [1, 1],
        run: ([value], { node }) => want(value, 'text', node).toLowerCase(),
    },
    text: {
        signature: 'text : \'a -> text',
        description: 'The value written out as text, the way concat writes it.',
        example: 'text(3.5)',
        result: '"3.5"',
        arity: [1, 1],
        run: ([value], { node }) => toText(value, node),
    },
    number: {
        signature: 'number : text -> number',
        description: 'Reads a number from text; a number is returned as it is. Text that is not a number is an invalid value.',
        example: 'number("42")',
        result: '42',
        arity: [1, 1],
        run: ([value], { node }) => {
            if (typeof value === 'number') return value;
            const textValue = want(value, 'text', node).trim().replace(/,/g, '');
            const n = textValue === '' ? NaN : Number(textValue);
            if (!Number.isFinite(n)) fail('invalidValue', node);
            return n;
        },
    },
    trim: {
        signature: 'trim : text -> text',
        description: 'The text without spaces at either end.',
        example: 'trim("  done  ")',
        result: '"done"',
        arity: [1, 1],
        run: ([value], { node }) => want(value, 'text', node).trim(),
    },
    capitalize: {
        signature: 'capitalize : text -> text',
        description: 'The text with its first letter in capitals.',
        example: 'capitalize("in progress")',
        result: '"In progress"',
        arity: [1, 1],
        run: ([value], { node }) => {
            const textValue = want(value, 'text', node);
            return textValue.charAt(0).toUpperCase() + textValue.slice(1);
        },
    },
    split: {
        signature: 'split : text -> ?separator:text -> text list',
        description: 'Cuts the text into a list of texts: at the separator, or into words if there is none.',
        example: 'split("a, b, c", ", ")',
        result: '["a", "b", "c"]',
        arity: [1, 2],
        run: ([value, separator], { node }) => {
            const textValue = want(value, 'text', node);
            if (separator === undefined) return textValue.trim() ? textValue.trim().split(/\s+/) : [];
            const sep = want(separator, 'text', node);
            return sep === '' ? [...textValue] : textValue.split(sep);
        },
    },
    replace: {
        signature: 'replace : text -> text -> text -> text',
        description: 'Replaces every copy of find in the text with the other text. Case matters.',
        example: 'replace("a-b-c", "-", " ")',
        result: '"a b c"',
        arity: [3, 3],
        run: ([value, find, replacement], { node }) => {
            const textValue = want(value, 'text', node);
            const what = want(find, 'text', node);
            const by = want(replacement, 'text', node);
            return what === '' ? textValue : textValue.split(what).join(by);
        },
    },
    slice: {
        signature: 'slice : text -> number -> ?end:number -> text\nslice : \'a list -> number -> ?end:number -> \'a list',
        description: 'The part from position start up to (not including) end. Positions count from 0; negative ones count from the end.',
        example: 'slice("Chapter 4", 0, 7)',
        result: '"Chapter"',
        arity: [2, 3],
        run: ([value, start, end], { node }) => {
            if (typeof value !== 'string' && !Array.isArray(value)) fail('typeMismatch', node, { expected: 'text', found: typeOf(value) });
            const from = Math.trunc(want(start, 'number', node));
            return end === undefined ? value.slice(from) : value.slice(from, Math.trunc(want(end, 'number', node)));
        },
    },
    starts_with: {
        signature: 'starts_with : text -> text -> boolean',
        description: 'Whether the text begins with the other text. Case does not matter.',
        example: 'starts_with("Chapter 4", "chap")',
        result: 'true',
        arity: [2, 2],
        run: ([value, part], { node }) => want(value, 'text', node).toLowerCase().startsWith(want(part, 'text', node).toLowerCase()),
    },
    ends_with: {
        signature: 'ends_with : text -> text -> boolean',
        description: 'Whether the text ends with the other text. Case does not matter.',
        example: 'ends_with("report.pdf", ".PDF")',
        result: 'true',
        arity: [2, 2],
        run: ([value, part], { node }) => want(value, 'text', node).toLowerCase().endsWith(want(part, 'text', node).toLowerCase()),
    },
    find: {
        signature: 'find : text -> text -> number',
        description: 'Where the part first appears in the text, counting from 0, or -1 if it does not. Case does not matter.',
        example: 'find("In progress", "prog")',
        result: '3',
        arity: [2, 2],
        run: ([value, part], { node }) => want(value, 'text', node).toLowerCase().indexOf(want(part, 'text', node).toLowerCase()),
    },
    repeat: {
        signature: 'repeat : text -> number -> text',
        description: 'The text that many times over (at most 1,000 characters in all).',
        example: 'repeat("★", 3)',
        result: '"★★★"',
        arity: [2, 2],
        run: ([value, times], { node }) => {
            const textValue = want(value, 'text', node);
            const count = Math.max(0, Math.trunc(want(times, 'number', node)));
            if (textValue.length * count > 1000) fail('stepLimit', node);
            return textValue.repeat(count);
        },
    },
    append: {
        signature: 'append : \'a list -> \'a -> … -> \'a list',
        description: 'The list with the values added at the end. The list itself is not changed.',
        example: 'append([1, 2], 3)',
        result: '[1, 2, 3]',
        arity: [2, Infinity],
        run: ([list, ...values], { node }) => {
            values.forEach((value) => {
                if (isFn(value)) fail('typeMismatch', node, { expected: 'list', found: 'function' });
            });
            return [...want(list, 'list', node), ...values];
        },
    },
    random: {
        signature: 'random : \'a -> number',
        description: 'A number from 0 up to (not including) 1 that the seed picks: the same seed always gives the same number. The seed can be any value, such as a counter\'s value or today().',
        example: 'random(42)',
        result: '0.307730579',
        arity: [1, 1],
        run: ([seed], { node }) => seeded(wantSeed(seed, node)),
    },
    random_int: {
        signature: 'random_int : number -> number -> \'a -> number',
        description: 'A whole number from min to max, both included, that the seed picks: the same seed always gives the same number. A min or max with decimals is brought in to the nearest whole number inside the range (1.5 to 6.8 is 2 to 6). A range with no whole number in it is an invalid value.',
        example: 'random_int(1, 6, 42)',
        result: '2',
        arity: [3, 3],
        run: ([low, high, seed], { node }) => {
            const min = Math.ceil(want(low, 'number', node));
            const max = Math.floor(want(high, 'number', node));
            if (max < min) fail('invalidValue', node);
            return min + Math.floor(seeded(wantSeed(seed, node)) * (max - min + 1));
        },
    },
    pick: {
        signature: 'pick : \'a list -> \'b -> \'a',
        description: 'One item of the list, which the seed picks: the same seed always picks the same item. An empty list has none.',
        example: 'pick(["Soup", "Salad", "Curry"], 42)',
        result: '"Soup"',
        arity: [2, 2],
        run: ([list, seed], { node }) => {
            const items = want(list, 'list', node);
            if (!items.length) fail('noValue', node);
            return items[Math.floor(seeded(wantSeed(seed, node)) * items.length)];
        },
    },
    shuffle: {
        signature: 'shuffle : \'a list -> \'b -> \'a list',
        description: 'The same items in an order the seed picks: the same seed always gives the same order.',
        example: 'shuffle([1, 2, 3, 4, 5], 42)',
        result: '[5, 1, 2, 3, 4]',
        arity: [2, 2],
        run: ([list, seed], { node }) => {
            const items = [...want(list, 'list', node)];
            wantSeed(seed, node);
            // Fisher–Yates, each swap drawn from the seed and its step.
            for (let i = items.length - 1; i > 0; i -= 1) {
                const j = Math.floor(seeded([seedOf(seed), i]) * (i + 1));
                [items[i], items[j]] = [items[j], items[i]];
            }
            return items;
        },
    },
    today: {
        signature: 'today : unit -> date',
        description: 'Today\'s date.',
        example: 'today()',
        result: 'date("2026-12-11")',
        arity: [0, 0],
        run: (args, { now }) => {
            const js = new Date(now);
            return makeDate(js.getFullYear(), js.getMonth() + 1, js.getDate());
        },
    },
    date: {
        signature: 'date : text -> date\ndate : number -> number -> number -> date',
        description: 'A date from "2026-12-25" (YYYY-MM-DD and nothing else), or from its year, month and day. A day that doesn\'t exist is an invalid value.',
        example: 'date(2026, 12, 25)',
        result: 'date("2026-12-25")',
        arity: [1, 3],
        run: (args, { node }) => {
            let value;
            if (args.length === 1) {
                if (isDate(args[0])) return args[0];
                value = parseDateText(want(args[0], 'text', node));
            } else {
                if (args.length !== 3) fail('wrongArgs', node, { name: 'date', expected: 3, found: args.length });
                // Decimals are dropped: date(2026, 12, 25.7) is 25 December.
                value = makeDate(...args.map((arg) => Math.trunc(want(arg, 'number', node))));
            }
            if (!value) fail('invalidValue', node);
            return value;
        },
    },
    year: {
        signature: 'year : date -> number',
        description: 'The year.',
        example: 'year(date("2026-12-25"))',
        result: '2026',
        arity: [1, 1],
        run: ([value], { node }) => dateParts(want(value, 'date', node)).year,
    },
    month: {
        signature: 'month : date -> number',
        description: 'The month, 1 (January) to 12.',
        example: 'month(date("2026-12-25"))',
        result: '12',
        arity: [1, 1],
        run: ([value], { node }) => dateParts(want(value, 'date', node)).month,
    },
    day: {
        signature: 'day : date -> number',
        description: 'The day of the month, 1 to 31.',
        example: 'day(date("2026-12-25"))',
        result: '25',
        arity: [1, 1],
        run: ([value], { node }) => dateParts(want(value, 'date', node)).day,
    },
    weekday: {
        signature: 'weekday : date -> number',
        description: 'The day of the week, 1 (Monday) to 7 (Sunday).',
        example: 'weekday(date("2026-12-25"))',
        result: '5',
        arity: [1, 1],
        run: ([value], { node }) => ((new Date(want(value, 'date', node).ms).getDay() + 6) % 7) + 1,
    },
    add_days: {
        signature: 'add_days : date -> number -> date',
        description: 'The date that many days later (earlier for a negative number). Parts of a day are dropped.',
        example: 'add_days(date("2026-12-25"), 10)',
        result: 'date("2027-01-04")',
        arity: [2, 2],
        run: ([value, days], { node }) => shiftDate(want(value, 'date', node), { days: Math.trunc(want(days, 'number', node)) }),
    },
    add_months: {
        signature: 'add_months : date -> number -> date',
        description: 'The same day that many months later, or the month\'s last day when it is shorter.',
        example: 'add_months(date("2026-01-31"), 1)',
        result: 'date("2026-02-28")',
        arity: [2, 2],
        run: ([value, months], { node }) => shiftDate(want(value, 'date', node), { months: Math.trunc(want(months, 'number', node)) }),
    },
    days_between: {
        signature: 'days_between : date -> date -> number',
        description: 'Whole calendar days from the first date to the second; negative when the second is earlier.',
        example: 'days_between(date("2026-12-11"), date("2026-12-25"))',
        result: '14',
        arity: [2, 2],
        run: ([from, to], { node }) => dayNumber(want(to, 'date', node)) - dayNumber(want(from, 'date', node)),
    },
};
// fold is another name for reduce.
export const BUILTIN_ALIASES = { fold: 'reduce' };

/* ---------- interpreter ---------- */

const ARITH = {
    '+': (a, b) => a + b,
    '-': (a, b) => a - b,
    '*': (a, b) => a * b,
    '/': (a, b) => a / b,
    // The remainder takes the divisor's sign, so -1 % 7 is 6.
    '%': (a, b) => ((a % b) + b) % b,
};
const COMPARE = {
    '<': (a, b) => a < b,
    '<=': (a, b) => a <= b,
    '>': (a, b) => a > b,
    '>=': (a, b) => a >= b,
};

const deepEqual = (a, b) => {
    if (isDate(a) && isDate(b)) return a.ms === b.ms;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => deepEqual(item, b[i]));
    if (typeof a === 'string' && typeof b === 'string') return a.trim().toLowerCase() === b.trim().toLowerCase();
    return a === b;
};

/**
 * Evaluates an expression. `resolveRef(source, output, node)` returns the value of a widget
 * output (or an error value); it is the only way an expression sees the note.
 * Returns { value } or { error }.
 */
export const evaluate = (source, { resolveRef = (s, o, node) => makeError('sourceMissing', node), now = Date.now() } = {}) => {
    let steps = 0;
    let depth = 0;
    const tick = (node) => {
        steps += 1;
        if (steps > STEP_LIMIT) fail('stepLimit', node);
    };

    const callFn = (fn, given, node) => {
        if (fn.builtin) {
            const spec = BUILTINS[fn.builtin];
            const args = [...(fn.bound || []), ...given];
            // Too few values: wait for the rest, as a user's function does (map(xs) is a function).
            if (given.length && args.length < spec.arity[0]) return { ...fn, bound: args };
            if (args.length < spec.arity[0] || args.length > spec.arity[1]) {
                fail('wrongArgs', node, { name: fn.builtin, expected: spec.arity[0], found: args.length });
            }
            args.forEach((arg) => {
                if (isError(arg)) throw new ExprError(arg);
            });
            return spec.run(args, { node, now, call: (f, a) => callFn(f, a, node) });
        }
        const args = given;
        // As in OCaml, a function given fewer values than it takes waits for the rest, and one
        // given more passes the extra ones on to what it returns: add(1, 2) is add(1)(2).
        const scope = new Map(fn.scope);
        fn.params.slice(0, args.length).forEach((param, i) => scope.set(param, args[i]));
        if (args.length < fn.params.length) {
            return { ...fn, params: fn.params.slice(args.length), scope };
        }
        const result = run(fn.body, scope);
        if (args.length === fn.params.length) return result;
        if (!isFn(result)) fail('wrongArgs', node, { name: fn.name || 'function', expected: fn.params.length, found: args.length });
        return callFn(result, args.slice(fn.params.length), node);
    };

    const run = (node, scope) => {
        tick(node);
        depth += 1;
        if (depth > EVAL_DEPTH_LIMIT) fail('stepLimit', node);
        try {
            return runNode(node, scope);
        } finally {
            depth -= 1;
        }
    };

    const runNode = (node, scope) => {
        switch (node.type) {
            case 'literal':
                return node.value;
            case 'list':
                return node.items.map((item) => run(item, scope));
            case 'name': {
                if (scope.has(node.name)) return scope.get(node.name);
                const builtin = BUILTIN_ALIASES[node.name] || node.name;
                if (BUILTINS[builtin]) return { kind: 'fn', builtin };
                return fail('unknownName', node, { name: node.name });
            }
            case 'ref': {
                const value = resolveRef(node.source, node.output, node);
                if (isError(value)) {
                    // A source's own problem (missing, circular, empty) shows at this reference.
                    throw new ExprError({ ...value, start: node.start, end: node.end });
                }
                return value;
            }
            case 'lambda':
                return { kind: 'fn', params: node.params, body: node.body, scope: new Map(scope) };
            case 'let': {
                const inner = new Map(scope);
                // A function named by let carries its name, for error messages.
                const named = (value, name) => (isFn(value) && !value.builtin && !value.name ? { ...value, name } : value);
                if (node.rec) {
                    // Every value is a lambda (the parser makes sure), so nothing is worked out
                    // here: each function closes over the shared scope that holds them all.
                    node.bindings.forEach((binding) => {
                        inner.set(binding.name, { kind: 'fn', name: binding.name, params: binding.value.params, body: binding.value.body, scope: inner });
                    });
                } else {
                    node.bindings.forEach((binding) => inner.set(binding.name, named(run(binding.value, inner), binding.name)));
                }
                return run(node.body, inner);
            }
            case 'if': {
                const test = want(run(node.test, scope), 'boolean', node.test);
                return run(test ? node.then : node.otherwise, scope);
            }
            case 'call': {
                const callee = run(node.callee, scope);
                if (!isFn(callee)) fail('notCallable', node.callee, { found: typeOf(callee) });
                return callFn(callee, node.args.map((arg) => run(arg, scope)), node);
            }
            case 'index': {
                // list[0] is the first item, text[0] the first character; negative positions count
                // from the end, as in slice. A position past either end has no value.
                const target = run(node.target, scope);
                if (typeof target !== 'string' && !Array.isArray(target)) fail('typeMismatch', node.target, { expected: 'list', found: typeOf(target) });
                const at = Math.trunc(want(run(node.position, scope), 'number', node.position));
                const index = at < 0 ? target.length + at : at;
                if (index < 0 || index >= target.length) fail('noValue', node);
                return target[index];
            }
            case 'slice': {
                // As in Python: from up to (not including) until, every step-th item. Negative
                // positions count from the end; a negative step walks backwards. Out of range is fine.
                const target = run(node.target, scope);
                if (typeof target !== 'string' && !Array.isArray(target)) fail('typeMismatch', node.target, { expected: 'list', found: typeOf(target) });
                const n = target.length;
                const num = (part) => (part ? Math.trunc(want(run(part, scope), 'number', part)) : null);
                const step = num(node.step) ?? 1;
                if (step === 0) fail('invalidValue', node.step, { value: 0 });
                const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
                const place = (value, fallback, low, high) => (value === null ? fallback : clamp(value < 0 ? value + n : value, low, high));
                const items = [];
                if (step > 0) {
                    const until = place(num(node.until), n, 0, n);
                    for (let i = place(num(node.from), 0, 0, n); i < until; i += step) items.push(target[i]);
                } else {
                    const until = place(num(node.until), -1, -1, n - 1);
                    for (let i = place(num(node.from), n - 1, -1, n - 1); i > until; i += step) items.push(target[i]);
                }
                return typeof target === 'string' ? items.join('') : items;
            }
            case 'unary': {
                const value = run(node.operand, scope);
                if (node.op === 'not') return !want(value, 'boolean', node.operand);
                return -want(value, 'number', node.operand);
            }
            case 'binary': {
                if (node.op === 'and' || node.op === 'or') {
                    const left = want(run(node.left, scope), 'boolean', node.left);
                    if (node.op === 'and' ? !left : left) return left;
                    return want(run(node.right, scope), 'boolean', node.right);
                }
                const left = run(node.left, scope);
                const right = run(node.right, scope);
                if (node.op === '=' || node.op === '!=') {
                    if (holdsFunction(left) || holdsFunction(right)) fail('typeMismatch', node, { expected: 'number', found: 'function' });
                    return node.op === '=' ? deepEqual(left, right) : !deepEqual(left, right);
                }
                // Dates compare with < <= > >= like numbers (earlier is smaller); they don't do arithmetic.
                if (COMPARE[node.op] && isDate(left) && isDate(right)) return COMPARE[node.op](left.ms, right.ms);
                const a = want(left, 'number', node.left);
                const b = want(right, 'number', node.right);
                if (COMPARE[node.op]) return COMPARE[node.op](a, b);
                if ((node.op === '/' || node.op === '%') && b === 0) fail('divideByZero', node);
                return ARITH[node.op](a, b);
            }
            default:
                return fail('syntax', node);
        }
    };

    try {
        const tree = parse(source);
        const value = run(tree, new Map());
        // A field shows a value, so a function (or a list holding one) can't be the answer.
        if (holdsFunction(value)) return { error: makeError('typeMismatch', tree, { expected: 'number', found: 'function' }) };
        return { value };
    } catch (err) {
        if (err instanceof ExprError) return { error: err.error };
        if (err instanceof RangeError) return { error: makeError('stepLimit', { start: 0, end: String(source).length }) };
        throw err;
    }
};

/** Writes a value the way the docs and the live preview show it. */
export const formatValue = (value) => {
    if (Array.isArray(value)) return `[${value.map(formatValue).join(', ')}]`;
    if (isDate(value)) return `date(${JSON.stringify(dateText(value))})`;
    if (isFn(value)) return value.builtin || value.name || 'function';
    if (typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'number') return String(Math.round(value * 1e9) / 1e9);
    return String(value);
};

/** References in an expression, as written: [{ source, output, start, end }]. Never throws. */
export const findReferences = (source) => {
    try {
        return tokenize(source)
            .map((token, i, all) =>
                token.type === 'ref'
                    ? { source: token.value, output: all[i + 2] && all[i + 1].type === '.' ? String(all[i + 2].value ?? '') : '', start: token.start, end: token.end }
                    : null
            )
            .filter(Boolean);
    } catch (err) {
        return [];
    }
};

/** Tokens for syntax colouring. Unreadable text comes back as one plain run. */
export const highlightTokens = (source) => {
    const text = String(source ?? '');
    const runs = [];
    let tokens;
    try {
        tokens = tokenize(text);
    } catch (err) {
        tokens = null;
    }
    if (!tokens) return [{ kind: 'plain', text }];
    let at = 0;
    tokens.forEach((token) => {
        if (token.type === 'eof') return;
        if (token.start > at) runs.push({ kind: 'plain', text: text.slice(at, token.start) });
        let kind = 'op';
        if (token.type === 'number') kind = 'number';
        else if (token.type === 'string') kind = 'text';
        else if (token.type === 'ref') kind = 'ref';
        else if (token.type === 'true' || token.type === 'false') kind = 'number';
        else if (KEYWORDS.has(token.type)) kind = 'keyword';
        else if (token.type === 'name') kind = BUILTINS[token.value] || BUILTIN_ALIASES[token.value] ? 'builtin' : 'name';
        else if ('()[],.:'.includes(token.type)) kind = 'punct';
        runs.push({ kind, text: text.slice(token.start, token.end) });
        at = token.end;
    });
    if (at < text.length) runs.push({ kind: 'plain', text: text.slice(at) });
    return runs;
};
