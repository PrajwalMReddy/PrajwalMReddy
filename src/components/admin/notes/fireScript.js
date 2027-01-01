/**
 * FireScript, the small language behind linked widget fields. Reference: doc/firescript.md.
 *
 * Pure and self-contained: a hand-written tokenizer, parser and interpreter. Nothing here uses
 * eval or new Function and nothing writes anywhere.
 *
 * Functions are values: a lambda is an expression like any other, so it can be named
 * with let, put in a list, returned from if or from another function, passed by name and called
 * directly. `let` is not recursive; `let rec` is: its function sees its own name. Because a
 * function can now call itself, the step limit and the call-depth limit are what make every
 * expression finish: past either, the field shows "Too much to work out".
 *
 * Values are plain JavaScript: number, string (text), boolean, array (list), date ({ kind: 'date',
 * ms }: a calendar day, YYYY-MM-DD, at local midnight), and function values
 * ({ kind: 'fn', name? }) for lambdas and built-ins. An error is a value too ({ kind: 'error', code,
 * start, end, ... }) and travels up to the field that owns the expression.
 */

import { BUILTIN_ENUMS, BUILTIN_STRUCTS, inferType } from './fireScriptTypes.js';

export { BUILTIN_ENUMS, BUILTIN_STRUCTS };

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
    'unknownField',
    'builtinName',
    'ambiguous',
    'noMatch',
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
export const isTuple = (value) => Boolean(value && typeof value === 'object' && value.kind === 'tuple');
export const makeTuple = (items) => ({ kind: 'tuple', items });
// A struct: named fields, kept in the order they were written. fields is a plain object. A struct
// made by a declared struct's name (person (name = "Ada")) carries that name.
export const isRecord = (value) => Boolean(value && typeof value === 'object' && value.kind === 'record');
export const makeRecord = (fields, name) => (name ? { kind: 'record', fields, name } : { kind: 'record', fields });
// An enum's constant: Priority.LOW is { kind: 'enum', type: 'Priority', name: 'LOW', ordinal: 0 }.
export const isEnum = (value) => Boolean(value && typeof value === 'object' && value.kind === 'enum');
export const makeEnum = (type, name, ordinal) => ({ kind: 'enum', type, name, ordinal });
// (), the one value of type unit.
export const UNIT = Object.freeze({ kind: 'unit' });
const isUnit = (value) => value === UNIT;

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
    if (isTuple(value)) return 'tuple';
    if (isRecord(value)) return 'struct';
    if (isFn(value)) return 'function';
    if (isDate(value)) return 'date';
    if (isUnit(value)) return 'unit';
    if (isEnum(value)) return value.type;
    return 'none';
};

// The FireScript names of the kinds typeOf gives: text is string, boolean is bool.
const KIND_TYPES = { text: 'string', boolean: 'bool', function: "'a -> 'b", tuple: "'a * 'b", list: "'a list" };
/** A kind as FireScript writes its type: typeName('text') is "string". */
export const typeName = (kind) => KIND_TYPES[kind] || kind;

/**
 * A value's type as FireScript writes it: "number", "string list", "(date * bool * string) list".
 * A list's items are typed by its first item; an empty list is "'a list".
 */
export const valueType = (value) => {
    // Tuples and functions are bracketed inside a list or a tuple, as typeOfExpression writes them.
    const inner = (item) => (isTuple(item) || isFn(item) ? `(${valueType(item)})` : valueType(item));
    if (Array.isArray(value)) return value.length ? `${inner(value[0])} list` : "'a list";
    if (isTuple(value)) return value.items.map(inner).join(' * ');
    if (isRecord(value)) return value.name || `(${Object.entries(value.fields).map(([name, item]) => `${name} : ${valueType(item)}`).join(', ')})`;
    return typeName(typeOf(value));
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

const KEYWORDS = new Set(['if', 'then', 'else', 'let', 'rec', 'in', 'fun', 'true', 'false', 'struct', 'match', 'with']);
// FireScript's operators and punctuation, longest first.
const SYMBOLS = [
    ['->', '->'],
    ['**', '**'],
    ['//', '//'],
    ['==', '=='],
    ['!=', '!='],
    ['!', '!'],
    ['>=', '>='],
    ['<=', '<='],
    ['&&', '&&'],
    ['||', '||'],
    // | only appears in a union type: type Scalar = number | string.
    ['|', '|'],
    ['+', '+'],
    ['-', '-'],
    ['*', '*'],
    ['/', '/'],
    // % is the remainder (the op is called mod inside).
    ['%', '%'],
    ['=', '='],
    ['<', '<'],
    ['>', '>'],
    ['(', '('],
    [')', ')'],
    ['[', '['],
    [']', ']'],
    [',', ','],
    // : only appears in a type: struct person = (name : string), or a parameter's (x : number).
    [':', ':'],
    ['.', '.'],
];

// Number literals: 1_000, 2.5, 2., 1e3, 2.5e-3, 0x1F, 0o17, 0b101.
const NUMBER_RE = /^(?:0[xX][0-9a-fA-F][0-9a-fA-F_]*|0[oO][0-7][0-7_]*|0[bB][01][01_]*|[0-9][0-9_]*(?:\.[0-9_]*)?(?:[eE][+-]?[0-9][0-9_]*)?)/;
const readNumber = (written) => {
    const plain = written.replace(/_/g, '');
    if (/^0[oO]/.test(plain)) return parseInt(plain.slice(2), 8);
    if (/^0[bB]/.test(plain)) return parseInt(plain.slice(2), 2);
    return Number(plain);
};

// Escapes in text: \\ \" \' \n \t \b \r, \ followed by a space, \ddd (decimal), \xhh,
// \o ooo, \u{hex}, and a \ at the end of a line, which skips the line break and the next line's
// leading blanks. Any other \ stays as it is.
const ESCAPES = { '\\': '\\', '"': '"', "'": "'", n: '\n', t: '\t', b: '\b', r: '\r', ' ': ' ' };
const readEscape = (text, j) => {
    const c = text[j + 1];
    if (c in ESCAPES) return [ESCAPES[c], j + 2];
    let m;
    if ((m = /^[0-9]{3}/.exec(text.slice(j + 1))) && Number(m[0]) < 256) return [String.fromCharCode(Number(m[0])), j + 4];
    if ((m = /^x([0-9a-fA-F]{2})/.exec(text.slice(j + 1)))) return [String.fromCharCode(parseInt(m[1], 16)), j + 4];
    if ((m = /^o([0-3][0-7]{2})/.exec(text.slice(j + 1)))) return [String.fromCharCode(parseInt(m[1], 8)), j + 5];
    if ((m = /^u\{([0-9a-fA-F]{1,6})\}/.exec(text.slice(j + 1))) && parseInt(m[1], 16) <= 0x10ffff) {
        return [String.fromCodePoint(parseInt(m[1], 16)), j + 1 + m[0].length];
    }
    if (c === '\n' || (c === '\r' && text[j + 2] === '\n')) {
        let k = j + (c === '\r' ? 3 : 2);
        while (text[k] === ' ' || text[k] === '\t') k += 1;
        return ['', k];
    }
    return ['\\', j + 1];
};

// Tokens of an expression. With { comments: true } comments come back too, as 'comment' tokens.
const QUOTES = '"“”';

// The pieces of an f-string starting at text[at] (the f): text pieces { kind: 'text', value,
// start, end } and, between them, values { kind: 'value', start, end } (where the value's source
// is). It always starts and ends with a text piece, which take in the quotes and the braces.
const readFString = (text, at) => {
    const parts = [];
    let j = at + 2;
    let value = '';
    let from = at;
    for (;;) {
        if (j >= text.length) fail('syntax', { start: at, end: text.length }, { detail: 'unclosedText' });
        const c = text[j];
        if (QUOTES.includes(c)) break;
        if (c === '\\' && j + 1 < text.length) {
            const [piece, after] = readEscape(text, j);
            value += piece;
            j = after;
        } else if ((c === '{' || c === '}') && text[j + 1] === c) {
            value += c;
            j += 2;
        } else if (c === '}') {
            fail('syntax', { start: j, end: j + 1 }, { detail: 'unexpectedCharacter', text: '}' });
        } else if (c === '{') {
            // The value runs to the matching }, past any text and widget references in it.
            let k = j + 1;
            let depth = 0;
            while (k < text.length) {
                const d = text[k];
                if (QUOTES.includes(d)) {
                    k += 1;
                    while (k < text.length && !QUOTES.includes(text[k])) k += text[k] === '\\' ? 2 : 1;
                } else if (d === '{') depth += 1;
                else if (d === '}') {
                    if (!depth) break;
                    depth -= 1;
                }
                k += 1;
            }
            if (k >= text.length) fail('syntax', { start: j, end: text.length }, { detail: 'unclosedText' });
            if (!text.slice(j + 1, k).trim()) fail('syntax', { start: j, end: k + 1 }, { detail: 'emptyValue' });
            parts.push({ kind: 'text', value, start: from, end: j + 1 }, { kind: 'value', start: j + 1, end: k });
            value = '';
            from = k;
            j = k + 1;
        } else {
            value += c;
            j += 1;
        }
    }
    parts.push({ kind: 'text', value, start: from, end: j + 1 });
    return parts;
};

export const tokenize = (source, { comments = false } = {}) => {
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
        // # starts a comment, which runs to the end of the line.
        if (ch === '#') {
            let j = i;
            while (j < text.length && text[j] !== '\n') j += 1;
            if (comments) tokens.push({ type: 'comment', start, end: j });
            i = j;
            continue;
        }
        if (/[0-9]/.test(ch)) {
            const written = NUMBER_RE.exec(text.slice(i))[0];
            const j = i + written.length;
            // 3abc or 0x1G: letters run into the number.
            if (/[A-Za-z_']/.test(text[j] || '')) fail('syntax', { start, end: j + 1 }, { detail: 'unexpectedCharacter', text: text[j] });
            tokens.push({ type: 'number', value: readNumber(written), start, end: j });
            i = j;
            continue;
        }
        // f"Week {n} of {total}": text with values in it, as in Python. It is read as
        // concat "Week " (n) " of " (total) "", so any value can go in, written as concat writes
        // it. {{ and }} write a brace; a widget reference in braces needs a space before it:
        // f"{ {Pages}.value } pages". The f touches the quote; f "x" applies f to "x".
        if (ch === 'f' && i + 1 < text.length && QUOTES.includes(text[i + 1])) {
            const parts = readFString(text, i);
            const end = parts[parts.length - 1].end;
            if (parts.length === 1) {
                tokens.push({ type: 'string', value: parts[0].value, start, end });
            } else {
                // The brackets and concat it adds take no room in the text, so places stay true.
                const added = (type, at, extra) => ({ type, start: at, end: at, ...extra });
                tokens.push(added('(', start), added('name', start, { value: '%concat', builtin: true }));
                parts.forEach((part) => {
                    if (part.kind === 'text') {
                        tokens.push({ type: 'string', value: part.value, start: part.start, end: part.end });
                        return;
                    }
                    let inner;
                    try {
                        inner = tokenize(text.slice(part.start, part.end), { comments });
                    } catch (err) {
                        if (err instanceof ExprError) throw new ExprError({ ...err.error, start: err.error.start + part.start, end: err.error.end + part.start });
                        throw err;
                    }
                    tokens.push(added('(', part.start));
                    inner.forEach((token) => {
                        if (token.type !== 'eof') tokens.push({ ...token, start: token.start + part.start, end: token.end + part.start });
                    });
                    tokens.push(added(')', part.end));
                });
                tokens.push(added(')', end));
            }
            i = end;
            continue;
        }
        // Text is written in double quotes; curly quotes, which phone keyboards type, work too.
        if (ch === '"' || ch === '“' || ch === '”') {
            let j = i + 1;
            let value = '';
            while (j < text.length && text[j] !== '"' && text[j] !== '”' && text[j] !== '“') {
                if (text[j] === '\\' && j + 1 < text.length) {
                    const [piece, after] = readEscape(text, j);
                    value += piece;
                    j = after;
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
        // Words: letters, digits and _. A name must be snake_case (checked where it is used as a
        // name, since a widget's output after the dot may be any word, such as B3). A lone _ binds nothing.
        if (/[A-Za-z_]/.test(ch)) {
            let j = i;
            while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j += 1;
            const word = text.slice(i, j);
            let type = 'name';
            if (KEYWORDS.has(word)) type = word;
            else if (word === '_') type = '_';
            tokens.push({ type, value: word, start, end: j });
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
// Precedence and grouping, tightest first.
// + joins two strings or two lists; single items go into a list with the append function:
//   xs[i]  s[i]  r.field   {Widget}.output  positions, fields and references
//   f x y                                   application (left)
//   **                                      power (right; -2 ** 2 is -(2 ** 2), and 2 ** -1 works)
//   -x  !x                                  negation, not
//   *  /  //  %                             (left)
//   +  -                                    (left; + also joins two strings or two lists)
//   ==  !=  <  <=  >  >=                    (left)
//   &&                                      (right)
//   ||                                      (right)
//   if   let … in   fun … ->                reach as far right as they can
// `!a && b` is `(!a) && b`. An if, let or fun can also be the last operand of an operator: `1 + if c then 2 else 3`.

// A name: letters, digits and _, not starting with a digit. Case is a convention, never checked:
// values and functions are snake_case, types (enums, unions) CamelCase, enum constants capitals.
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const OPERATOR_FUNCTIONS = new Set(['+', '-', '*', '/', '//', '%', '**', '==', '!=', '<', '<=', '>', '>=', '&&', '||']);

/**
 * Parses an expression; with { definitions: true }, a note's definitions instead: a run of
 * `let name … = value` (no `in`) and `struct name = (field : type, …)`, giving
 * { items: [{ kind: 'let', binding, rec } | { kind: 'struct', name, fields }], errors }. A
 * definition that can't be read is left out, its error in errors, and reading goes on at the next
 * line that starts with let or struct, so one mistake doesn't lose the rest.
 */
export const parse = (source, { definitions = false } = {}) => {
    const tokens = tokenize(source);
    let pos = 0;
    let depth = 0;
    const peek = (offset = 0) => tokens[Math.min(pos + offset, tokens.length - 1)];
    const next = () => tokens[pos++];
    const found = (token) => token.type;
    const expect = (type) => {
        const token = peek();
        if (token.type !== type) fail('syntax', token, { detail: 'expected', expected: type, found: found(token) });
        return next();
    };
    const guard = (token) => {
        depth += 1;
        if (depth > DEPTH_LIMIT) fail('stepLimit', token);
    };

    const STARTS_OWN = new Set(['fun', 'let', 'if', 'match']);

    const parseExpression = () => {
        const token = peek();
        guard(token);
        let node;
        if (token.type === 'fun') node = parseFun();
        else if (token.type === 'let') node = parseLet();
        else if (token.type === 'if') node = parseIfThen();
        else if (token.type === 'match') node = parseMatch();
        else node = parseOr();
        depth -= 1;
        return node;
    };
    // An operator's last operand may be an if, let or fun, which then reaches as far right as it can.
    const operand = (parseSide) => (STARTS_OWN.has(peek().type) ? parseExpression() : parseSide());

    // Whether a ( starts a struct: its first field is a name followed by =.
    const startsStruct = () => peek().type === 'name' && peek(1).type === '=';

    // Patterns: names, _ (binds nothing), () (takes unit), tuples (p1, p2, ...) and structs
    // (field = p, ...), which name only the fields they take: (city = c) takes any struct with a city.
    // In a match, a pattern may also be a value it must equal (1, "done", true, -2), an enum's
    // constant (Priority.LOW) or a list: [] or [a, b] for exactly that many items, [first, *rest]
    // for at least one, the rest bound as a list, as in Python.
    let matching = false;
    const parsePattern = (seen, allowBare = true) => {
        const token = peek();
        if (matching) {
            const literal = (value, end) => ({ kind: 'literal', value, start: token.start, end });
            if (token.type === 'number' || token.type === 'string') return literal(next().value, token.end);
            if (token.type === 'true' || token.type === 'false') return literal(next().type === 'true', token.end);
            if (token.type === '-' && peek(1).type === 'number') {
                next();
                const n = next();
                return literal(-n.value, n.end);
            }
            if (token.type === 'name' && peek(1).type === '.' && peek(2).type === 'name') {
                next();
                next();
                const constant = next();
                return { kind: 'enum', type: token.value, name: constant.value, start: token.start, end: constant.end };
            }
            if (token.type === '[') {
                next();
                const items = [];
                let rest = null;
                while (peek().type !== ']') {
                    if (peek().type === '*') {
                        const star = next();
                        rest = parsePattern(seen, true);
                        if (!rest || (rest.kind !== 'name' && rest.kind !== 'wild')) fail('syntax', star, { detail: 'expected', expected: 'name', found: found(peek()) });
                        if (peek().type !== ']') fail('syntax', peek(), { detail: 'expected', expected: ']', found: found(peek()) });
                        break;
                    }
                    const item = parsePattern(seen, true);
                    if (!item) fail('syntax', peek(), { detail: 'expected', expected: 'name', found: found(peek()) });
                    items.push(item);
                    if (peek().type !== ',') break;
                    next();
                }
                const close = expect(']');
                return { kind: 'list', items, rest, start: token.start, end: close.end };
            }
        }
        if (token.type === 'name' && allowBare) {
            ownName(token);
            if (seen.has(token.value)) fail('syntax', token, { detail: 'boundTwice', name: token.value });
            seen.add(token.value);
            return { kind: 'name', name: next().value, start: token.start, end: token.end };
        }
        if (token.type === '_' && allowBare) {
            next();
            return { kind: 'wild', start: token.start, end: token.end };
        }
        if (token.type === '(') {
            const open = next();
            if (peek().type === ')') {
                const close = next();
                return { kind: 'unit', start: open.start, end: close.end };
            }
            if (startsStruct()) {
                const fields = parseFields(() => {
                    const pattern = parsePattern(seen, true);
                    if (!pattern) fail('syntax', peek(), { detail: 'expected', expected: 'name', found: found(peek()) });
                    return pattern;
                });
                const close = expect(')');
                return { kind: 'record', fields, start: open.start, end: close.end };
            }
            const first = parsePattern(seen, true);
            if (!first) fail('syntax', peek(), { detail: 'expected', expected: 'name', found: found(peek()) });
            // (x : number) gives a parameter its type, which also tells overloads apart.
            if (peek().type === ':' && (first.kind === 'name' || first.kind === 'wild')) {
                next();
                const annotation = parseType();
                const close = expect(')');
                return { ...first, annotation, start: open.start, end: close.end };
            }
            if (peek().type === ',') {
                const items = [first];
                while (peek().type === ',') {
                    next();
                    const item = parsePattern(seen, true);
                    if (!item) fail('syntax', peek(), { detail: 'expected', expected: 'name', found: found(peek()) });
                    items.push(item);
                }
                const close = expect(')');
                return { kind: 'tuple', items, start: open.start, end: close.end };
            }
            const close = expect(')');
            return { ...first, start: open.start, end: close.end };
        }
        return null;
    };

    // field = part, field = part, …: a struct's fields, each named once, up to the closing bracket.
    const parseFields = (parsePart) => {
        const fields = [];
        const names = new Set();
        for (;;) {
            const nameToken = expect('name');
            if (names.has(nameToken.value)) fail('syntax', nameToken, { detail: 'fieldTwice', name: nameToken.value });
            names.add(nameToken.value);
            expect('=');
            fields.push({ name: nameToken.value, value: parsePart(), start: nameToken.start, end: nameToken.end });
            if (peek().type !== ',') return fields;
            next();
        }
    };

    // Parameters: patterns stopped at = or ->.
    const parseParams = (end) => {
        const params = [];
        const seen = new Set();
        while (peek().type !== end) {
            const token = peek();
            if (token.type === ':' && end === '=') break;
            const pattern = parsePattern(seen, true);
            if (pattern) params.push(pattern);
            else fail('syntax', token, { detail: 'expected', expected: end, found: found(token) });
        }
        return params;
    };

    // fun x y -> body
    const parseFun = () => {
        const start = next().start;
        const params = parseParams('->');
        if (!params.length) fail('syntax', peek(), { detail: 'expected', expected: 'name', found: found(peek()) });
        expect('->');
        const body = parseExpression();
        return { type: 'lambda', params, body, start, end: body.end };
    };

    // A value with its type written on it, (e : Season), is given to a function of a parameter of
    // that type, so it is checked and made as a function's argument is.
    const withType = (value, annotation) => {
        const at = { start: value.start, end: value.end };
        const param = { kind: 'name', name: '%t', annotation, ...at };
        return { type: 'call', callee: { type: 'lambda', params: [param], body: { type: 'name', name: '%t', ...at }, ...at }, args: [value], ...at };
    };
    // : Season, after a let's name (its type) or its parameters (the type of its result)
    const parseWrittenType = () => {
        if (peek().type !== ':') return null;
        next();
        return parseType();
    };

    // let x = 1 in …, or let f x = x + 1 in …, where `let f x = body` is short for
    // `let f = fun x -> body`. `let` is not recursive; `let rec` makes the name visible inside its
    // own value, which must be a function.
    const parseLet = (open = false) => {
        const start = next().start;
        const rec = peek().type === 'rec';
        if (rec) next();
        // One name (or pattern) per let; the bindings list always has one entry.
        const bindings = [];
        const seen = new Set();
        {
            if (!rec && peek().type === '(') {
                const pattern = parsePattern(seen, false);
                const type = parseWrittenType();
                expect('=');
                const value = parseExpression();
                bindings.push({ pattern, value: type ? withType(value, type) : value, start: pattern.start, end: pattern.end });
            } else {
                const nameToken = peek().type === '_' && !rec ? next() : ownName(expect('name'));
                if (nameToken.type === 'name') {
                    if (seen.has(nameToken.value)) fail('syntax', nameToken, { detail: 'boundTwice', name: nameToken.value });
                    seen.add(nameToken.value);
                }
                const params = parseParams('=');
                const type = parseWrittenType();
                const eq = expect('=');
                let value = parseExpression();
                if (type) value = withType(value, type);
                if (params.length) value = { type: 'lambda', params, body: value, start: eq.end, end: value.end };
                if (rec && value.type !== 'lambda') fail('syntax', value, { detail: 'recNeedsFunction' });
                const pattern = nameToken.type === '_'
                    ? { kind: 'wild', start: nameToken.start, end: nameToken.end }
                    : { kind: 'name', name: nameToken.value, start: nameToken.start, end: nameToken.end };
                bindings.push({ pattern, value, start: nameToken.start, end: nameToken.end });
            }
        }
        // A definition has no `in`: what it names is seen by every formula in the note.
        if (open) return { rec, binding: bindings[0], start, end: bindings[0].value.end };
        expect('in');
        const body = parseExpression();
        return { type: 'let', rec, bindings, body, start, end: body.end };
    };

    // A type in a struct declaration: number, string, bool, date, unit, a declared struct's name,
    // t list, a * b and a -> b, with brackets for grouping.
    const parseType = () => {
        const parseAtom = () => {
            const token = peek();
            let t;
            if (token.type === '(') {
                next();
                t = parseType();
                expect(')');
            } else {
                expect('name');
                t = { k: 'name', name: token.value, start: token.start, end: token.end };
            }
            while (peek().type === 'name' && peek().value === 'list') t = { k: 'list', of: t, start: t.start, end: next().end };
            return t;
        };
        const parseProduct = () => {
            const items = [parseAtom()];
            while (peek().type === '*') {
                next();
                items.push(parseAtom());
            }
            return items.length > 1 ? { k: 'tuple', items, start: items[0].start, end: items[items.length - 1].end } : items[0];
        };
        const from = parseProduct();
        if (peek().type === '->') {
            next();
            const to = parseType();
            return { k: 'fn', from, to, start: from.start, end: to.end };
        }
        // number | string: a union, whose value is one of the types (each use picks one).
        if (peek().type !== '|') return from;
        const members = [from];
        while (peek().type === '|') {
            next();
            members.push(parseProduct());
        }
        return { k: 'union', members, start: from.start, end: members[members.length - 1].end };
    };

    // struct person = (name : string, age : number)
    const parseStruct = () => {
        const start = next().start;
        // A struct's name is its constructor's, so it is a name like a let's.
        const nameToken = ownName(expect('name'));
        expect('=');
        expect('(');
        const fields = [];
        const names = new Set();
        for (;;) {
            const field = expect('name');
            if (names.has(field.value)) fail('syntax', field, { detail: 'fieldTwice', name: field.value });
            names.add(field.value);
            expect(':');
            fields.push({ name: field.value, type: parseType(), start: field.start, end: field.end });
            if (peek().type !== ',') break;
            next();
        }
        const close = expect(')');
        return { kind: 'struct', name: nameToken.value, fields, start, end: close.end, nameStart: nameToken.start, nameEnd: nameToken.end };
    };

    // enum Priority { LOW, MEDIUM, HIGH }, as in Java: Priority.LOW is a value of type Priority.
    // The braces are read as one token (they are a widget reference's), so the constants are
    // read from its text.
    const parseEnum = () => {
        const start = next().start;
        const nameToken = ownName(expect('name'));
        const body = peek();
        if (body.type !== 'ref') fail('syntax', body, { detail: 'expected', expected: '{', found: found(body) });
        next();
        const constants = body.value.split(',').map((part) => part.trim());
        if (constants[constants.length - 1] === '') constants.pop();
        const names = new Set();
        constants.forEach((constant) => {
            if (!NAME.test(constant)) fail('syntax', body, { detail: 'expected', expected: 'name', found: constant });
            if (names.has(constant)) fail('syntax', body, { detail: 'fieldTwice', name: constant });
            names.add(constant);
        });
        if (!constants.length) fail('syntax', body, { detail: 'expected', expected: 'name', found: '}' });
        return { kind: 'enum', name: nameToken.value, constants, start, end: body.end, nameStart: nameToken.start, nameEnd: nameToken.end };
    };

    // type Scalar = number | string: a name for a type, usually a union.
    const parseTypeAlias = () => {
        const start = next().start;
        const nameToken = ownName(expect('name'));
        expect('=');
        const type = parseType();
        return { kind: 'type', name: nameToken.value, type, start, end: type.end, nameStart: nameToken.start, nameEnd: nameToken.end };
    };
    // enum and type start a definition only at the start of a line, followed by a name.
    const startsWord = (word) => peek().type === 'name' && peek().value === word && peek(1).type === 'name';

    const startsLine = (index) => index === 0 || source.slice(tokens[index - 1].end, tokens[index].start).includes('\n');
    const parseDefinitions = () => {
        const items = [];
        const errors = [];
        const names = new Map();
        while (peek().type !== 'eof') {
            const token = peek();
            const at = pos;
            try {
                let item;
                if (token.type === 'let') {
                    const { rec, binding, start, end } = parseLet(true);
                    if (binding.pattern.kind !== 'name') fail('syntax', binding.pattern, { detail: 'expected', expected: 'name', found: binding.pattern.kind });
                    item = { kind: 'let', rec, binding, name: binding.pattern.name, start, end };
                } else if (token.type === 'struct') item = parseStruct();
                else if (startsWord('enum')) item = parseEnum();
                else if (startsWord('type')) item = parseTypeAlias();
                else fail('syntax', token, { detail: 'expected', expected: 'let', found: found(token) });
                // A name is defined once, except a function's: functions of one name are overloads,
                // told apart by how many values they take or by their types. A later definition
                // can use the earlier ones.
                if (item.name) {
                    const overload = item.kind === 'let' && item.binding.value.type === 'lambda';
                    const earlier = names.get(item.name);
                    if (earlier && !(overload && earlier === 'function')) {
                        fail('syntax', item.kind === 'let' ? item.binding.pattern : { start: item.nameStart, end: item.nameEnd }, { detail: 'boundTwice', name: item.name });
                    }
                    names.set(item.name, overload ? 'function' : item.kind);
                }
                items.push(item);
            } catch (err) {
                if (!(err instanceof ExprError)) throw err;
                errors.push({ error: err.error });
                depth = 0;
                pos = at + 1;
                while (peek().type !== 'eof' && !((peek().type === 'let' || peek().type === 'struct' || startsWord('enum') || startsWord('type')) && startsLine(pos))) pos += 1;
            }
        }
        return { items, errors };
    };

    // if c then a else b. There is no unit to give back, so the else part is always needed.
    const parseIfThen = () => {
        const start = next().start;
        const test = parseExpression();
        expect('then');
        const then = parseExpression();
        expect('else');
        const otherwise = parseExpression();
        return { type: 'if', test, then, otherwise, start, end: otherwise.end };
    };

    // match value with | pattern -> result | pattern if test -> result …: the first case whose
    // pattern fits (and whose test, if it has one, is true) gives the result. The first | may be
    // left out. A match inside a case's result takes the cases after it: bracket it.
    const parseMatch = () => {
        const start = next().start;
        const subject = parseExpression();
        expect('with');
        if (peek().type === '|') next();
        const cases = [];
        for (;;) {
            matching = true;
            const seen = new Set();
            let pattern;
            try {
                pattern = parsePattern(seen, true);
            } finally {
                matching = false;
            }
            if (!pattern) fail('syntax', peek(), { detail: 'expected', expected: 'pattern', found: found(peek()) });
            let guard = null;
            if (peek().type === 'if') {
                next();
                guard = parseExpression();
            }
            expect('->');
            const body = parseExpression();
            cases.push({ pattern, guard, body });
            if (peek().type !== '|') break;
            next();
        }
        return { type: 'match', subject, cases, start, end: cases[cases.length - 1].body.end };
    };

    const binaryNode = (op, left, right) => ({
        type: 'binary',
        op: op.type,
        left,
        right,
        start: left.start,
        end: right.end,
        opStart: op.start,
        opEnd: op.end,
    });
    const leftAssoc = (parseSide, ops) => () => {
        let left = parseSide();
        while (ops.includes(peek().type)) {
            const op = next();
            const right = operand(parseSide);
            left = binaryNode(op, left, right);
        }
        return left;
    };
    const rightAssoc = (parseSide, ops) => {
        const self = () => {
            const left = parseSide();
            if (!ops.includes(peek().type)) return left;
            const op = next();
            guard(op);
            const right = operand(self);
            depth -= 1;
            return binaryNode(op, left, right);
        };
        return self;
    };

    // What can start an argument in `f x y`: a value, a name, a reference or a bracket.
    const ARGUMENT_START = new Set(['number', 'string', 'name', 'ref', 'true', 'false', '(', '[']);

    const parsePostfix = () => {
        let node = parsePrimary();
        // xs[i] is the item of a list at i, s[i] the character of a text at i (counting from 0).
        // A [ only reads a position when it touches what comes before it: xs[0] is a position, while
        // f [0] passes the list [0] to f.
        const touching = () => peek().type === '[' && peek().start === tokens[pos - 1].end;
        // r.field reads a field of a struct.
        const field = () => peek().type === '.' && peek(1).type === 'name';
        while (touching() || field()) {
            if (field()) {
                next();
                const name = next();
                node = { type: 'field', target: node, name: name.value, start: node.start, end: name.end, nameStart: name.start };
                continue;
            }
            next();
            const position = parseExpression();
            const close = expect(']');
            node = { type: 'index', target: node, position, start: node.start, end: close.end };
        }
        return node;
    };

    // f x y: a function given values one after another; f () gives it unit.
    const parseApplication = () => {
        const head = parsePostfix();
        const args = [];
        let end = head.end;
        while (ARGUMENT_START.has(peek().type)) {
            const arg = parsePostfix();
            args.push(arg);
            end = arg.end;
        }
        return args.length ? { type: 'call', callee: head, args, start: head.start, end } : head;
    };

    const parseUnary = () => {
        // -x negates a number, !x a bool.
        if (peek().type === '-' || peek().type === '!') {
            const op = next();
            guard(op);
            const operandNode = operand(parseUnary);
            depth -= 1;
            return { type: 'unary', op: op.type, operand: operandNode, start: op.start, end: operandNode.end };
        }
        return parsePower();
    };
    // As in Python, ** binds tighter than a minus on its left and takes one on its right:
    // -2 ** 2 is -(2 ** 2), and 2 ** -1 is 0.5.
    const parsePower = () => {
        const left = parseApplication();
        if (peek().type !== '**') return left;
        const op = next();
        guard(op);
        const right = operand(parseUnary);
        depth -= 1;
        return binaryNode(op, left, right);
    };

    const parseMultiplicative = leftAssoc(parseUnary, ['*', '/', '//', '%']);
    const parseAdditive = leftAssoc(parseMultiplicative, ['+', '-']);
    const parseComparison = leftAssoc(parseAdditive, ['==', '!=', '<', '<=', '>', '>=']);
    const parseAnd = rightAssoc(parseComparison, ['&&']);
    const parseOr = rightAssoc(parseAnd, ['||']);

    // A name a formula gives a value, function, struct or type is never a built-in's, so a
    // built-in always means the same in every formula.
    const ownName = (token) => {
        if (isBuiltinName(token.value)) fail('builtinName', token, { name: token.value });
        return token;
    };

    const parsePrimary = () => {
        const token = peek();
        switch (token.type) {
            case 'number':
            case 'string':
                next();
                return { type: 'literal', value: token.value, start: token.start, end: token.end };
            case 'true':
            case 'false':
                next();
                return { type: 'literal', value: token.type === 'true', start: token.start, end: token.end };
            case 'name':
                next();
                // An f-string's concat is always the built-in, whatever the formula names itself.
                if (token.builtin) return { type: 'name', name: token.value, builtin: true, start: token.start, end: token.end };
                return { type: 'name', name: token.value, start: token.start, end: token.end };
            case 'ref': {
                next();
                expect('.');
                const output = peek();
                if (output.type !== 'name' && output.type !== 'string' && !KEYWORDS.has(output.type)) {
                    fail('syntax', output, { detail: 'expected', expected: 'output', found: found(output) });
                }
                next();
                return { type: 'ref', source: token.value, output: String(output.value), start: token.start, end: output.end, sourceEnd: token.end };
            }
            case '(': {
                next();
                // () is unit, the one value of type unit: `k ()`.
                if (peek().type === ')') return { type: 'unit', start: token.start, end: next().end };
                // (+), (*), (//), (==), …: an operator as a function of two values.
                if (OPERATOR_FUNCTIONS.has(peek().type) && peek(1).type === ')') {
                    const op = next();
                    const close = next();
                    const at = { start: token.start, end: close.end };
                    const side = (name) => ({ type: 'name', name, ...at });
                    const param = (name) => ({ kind: 'name', name, ...at });
                    return { type: 'lambda', params: [param('%a'), param('%b')], body: binaryNode(op, side('%a'), side('%b')), name: `(${op.value})`, operator: op.type, ...at };
                }
                // (name = "Ada", age = 36) is a struct.
                if (startsStruct()) {
                    const fields = parseFields(parseExpression);
                    const close = expect(')');
                    return { type: 'record', fields, start: token.start, end: close.end };
                }
                const inner = parseExpression();
                const type = parseWrittenType();
                if (type) return { ...withType(inner, type), start: token.start, end: expect(')').end, grouped: true };
                if (peek().type === ',') {
                    const items = [inner];
                    while (peek().type === ',') {
                        next();
                        items.push(parseExpression());
                    }
                    const close = expect(')');
                    return { type: 'tuple', items, start: token.start, end: close.end };
                }
                const close = expect(')');
                return { ...inner, start: token.start, end: close.end, grouped: true };
            }
            case '[': {
                next();
                const items = [];
                while (peek().type !== ']') {
                    items.push(parseExpression());
                    // [1, 2, 3] (a last , is allowed). A tuple in a list needs its brackets: [(1, 2)].
                    if (peek().type === ',') next();
                    else if (peek().type !== ']') fail('syntax', peek(), { detail: 'expected', expected: ']', found: found(peek()) });
                }
                const close = expect(']');
                return { type: 'list', items, start: token.start, end: close.end };
            }
            default:
                return fail('syntax', token, { detail: token.type === 'eof' ? 'unexpectedEnd' : 'unexpected', found: found(token) });
        }
    };

    if (definitions) return parseDefinitions();
    const root = parseExpression();
    if (peek().type !== 'eof') fail('syntax', peek(), { detail: 'unexpected', found: found(peek()) });
    return root;
};


/* ---------- built-ins ---------- */
// The whole standard library. Each entry documents itself; doc/firescript.md lists the same
// signatures and examples, and scripts/test-firescript.mjs checks them against each other.

const want = (value, type, node) => {
    if (isError(value)) throw new ExprError(value);
    if (typeOf(value) !== type) fail('typeMismatch', node, { expected: type, found: typeOf(value) });
    return value;
};

const numbersOf = (list, node) => list.map((item) => want(item, 'number', node));

// min(list) or min(a, b, ...)
const spread = (args, node) => (args.length === 1 && Array.isArray(args[0]) ? numbersOf(args[0], node) : args.map((a) => want(a, 'number', node)));

// Text as a number, as numbers reads it: "1,200", "$40", "75%" and "3.5 h" all count; else null.
const looseNumber = (text) => {
    const match = text.trim().replace(/,/g, '').match(/^[^\d\sA-Za-z.-]*\s*(-?\d+(?:\.\d+)?)\s*[%a-zA-Z]*$/);
    return match ? Number(match[1]) : null;
};

// Whether a value is a function or holds one anywhere inside it.
const holdsFunction = (value) =>
    isFn(value) ||
    (Array.isArray(value) && value.some(holdsFunction)) ||
    (isTuple(value) && value.items.some(holdsFunction)) ||
    (isRecord(value) && Object.values(value.fields).some(holdsFunction));

const toText = (value, node) => {
    if (isFn(value)) fail('typeMismatch', node, { expected: 'text', found: 'function' });
    if (Array.isArray(value)) return value.map((item) => toText(item, node)).join(', ');
    if (isTuple(value)) return `(${value.items.map((item) => toText(item, node)).join(', ')})`;
    if (isRecord(value)) return `(${Object.entries(value.fields).map(([name, item]) => `${name} = ${toText(item, node)}`).join(', ')})`;
    if (isDate(value)) return dateText(value);
    if (isEnum(value)) return value.name;
    if (typeof value === 'number') return String(Math.round(value * 1e9) / 1e9);
    return String(value);
};

/* ---------- random numbers ---------- */
// random, random_int, pick and shuffle draw from a seed picked once when the page loads, with the
// formula and the place of the call in it: a value stays the same while the note is edited and
// drawn again, and changes on the next visit. As in Python, it is new each run of the program.
const PAGE_SEED = Math.random();
// random, random_int, pick and shuffle draw anew each time, as in Python. Their _seed forms take a
// seed, and the same seed always gives the same number, so the value stays put across redraws, the
// dashboard and the PDF. The seed is any value: FNV-1a over its JSON hashes it, and one round of
// mulberry32 turns the hash into a number from 0 up to (not including) 1.
const wantSeed = (value, node) => {
    if (holdsFunction(value)) fail('typeMismatch', node, { expected: "'a", found: valueType(value) });
    return value;
};
const seedOf = (value) => {
    if (isDate(value)) return { date: dateText(value) };
    if (isEnum(value)) return { enum: value.type, name: value.name };
    if (isTuple(value)) return { tuple: value.items.map(seedOf) };
    if (isRecord(value)) return { struct: Object.keys(value.fields).sort().map((name) => [name, seedOf(value.fields[name])]) };
    if (Array.isArray(value)) return value.map(seedOf);
    return value;
};
const seeded = (value) => {
    let h = 2166136261;
    for (const ch of JSON.stringify(seedOf(value))) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// The random built-ins, given a draw from 0 up to (not including) 1: random_int's whole number
// from min to max, pick's item and shuffle's order (Fisher–Yates, draw(i) for each step).
const randomInt = (low, high, draw, node) => {
    const min = Math.ceil(want(low, 'number', node));
    const max = Math.floor(want(high, 'number', node));
    if (max < min) fail('invalidValue', node);
    return min + Math.floor(draw * (max - min + 1));
};
const pickFrom = (list, draw, node) => {
    const items = want(list, 'list', node);
    if (!items.length) fail('noValue', node);
    return items[Math.floor(draw * items.length)];
};
const shuffled = (list, draw, node) => {
    const items = [...want(list, 'list', node)];
    for (let i = items.length - 1; i > 0; i -= 1) {
        const j = Math.floor(draw(i) * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
};

export const BUILTINS = {
    sum: {
        types: ['number list -> number'],
        description: 'Adds up a list of numbers. An empty list sums to 0.',
        example: 'sum [3, 4, 5]',
        result: '12',
        arity: [1, 1],
        run: ([list], { node }) => numbersOf(want(list, 'list', node), node).reduce((a, b) => a + b, 0),
    },
    avg: {
        types: ['number list -> number'],
        description: 'The mean of a list of numbers. An empty list has no average.',
        example: 'avg [2, 4, 9]',
        result: '5',
        arity: [1, 1],
        run: ([list], { node }) => {
            const nums = numbersOf(want(list, 'list', node), node);
            if (!nums.length) fail('noValue', node);
            return nums.reduce((a, b) => a + b, 0) / nums.length;
        },
    },
    min: {
        types: ['number list -> number', 'number -> number -> number* -> number'],
        description: 'The smallest number. Also takes the numbers one by one: min 7 2 5.',
        example: 'min 7 2 5',
        result: '2',
        arity: [1, Infinity],
        run: (args, { node }) => {
            const nums = spread(args, node);
            if (!nums.length) fail('noValue', node);
            return Math.min(...nums);
        },
    },
    max: {
        types: ['number list -> number', 'number -> number -> number* -> number'],
        description: 'The largest number. Also takes the numbers one by one: max 7 2 5.',
        example: 'max [7, 2, 5]',
        result: '7',
        arity: [1, Infinity],
        run: (args, { node }) => {
            const nums = spread(args, node);
            if (!nums.length) fail('noValue', node);
            return Math.max(...nums);
        },
    },
    // What an f-string is made of: its pieces written out and joined. Not a name a formula can use.
    '%concat': {
        types: ['\'a -> \'b* -> string'],
        description: 'Joins values into one string, each written out as string writes it.',
        example: 'f"Week {3}"',
        result: '"Week 3"',
        arity: [1, Infinity],
        run: (args, { node }) => args.map((value) => toText(value, node)).join(''),
    },
    count: {
        types: ['\'a -> \'a elem -> number where \'a : Sequence'],
        description: 'How many times the value is in the list, or the part in the string, as in Python. For how many items a list has, use length.',
        example: 'count [1, 2, 1, 3] 1',
        result: '2',
        arity: [2, 2],
        run: ([where, value], { node }) => {
            if (Array.isArray(where)) return where.filter((item) => compareValues(item, value, node) === 0).length;
            const text = want(where, 'text', node);
            const part = want(value, 'text', node);
            // Copies that don't overlap; "" is found between every two characters, as in Python.
            return part === '' ? text.length + 1 : text.split(part).length - 1;
        },
    },
    numbers: {
        types: ['\'a list -> number list where \'a : Scalar'],
        description: 'Reads a list as numbers, in order: a number stays as it is, and text that reads as one becomes it ("1,200", "$40", "75%" and "3.5 h" all count). Anything else is left out. Use it on a table column, whose items are text.',
        example: 'numbers ["4", "n/a", "$2.5"]',
        result: '[4, 2.5]',
        arity: [1, 1],
        run: ([list], { node }) =>
            want(list, 'list', node)
                .map((item) => (typeof item === 'number' ? item : typeof item === 'string' ? looseNumber(item) : null))
                .filter((item) => item !== null),
    },
    round: {
        types: ['number -> number', 'number -> number -> number'],
        description: 'Rounds to a whole number, or to that many decimal places.',
        example: 'round 3.14159 2',
        result: '3.14',
        arity: [1, 2],
        run: ([value, places = 0], { node }) => {
            const factor = 10 ** Math.max(0, Math.min(10, Math.trunc(want(places, 'number', node))));
            return Math.round(want(value, 'number', node) * factor) / factor;
        },
    },
    abs: {
        types: ['number -> number'],
        description: 'The number without its sign.',
        example: 'abs (-4)',
        result: '4',
        arity: [1, 1],
        run: ([value], { node }) => Math.abs(want(value, 'number', node)),
    },
    map: {
        types: ['(\'a -> \'b) -> \'a list -> \'b list'],
        description: 'Applies the function to every item and returns the new list.',
        example: 'map (fun x -> x * 10) [1, 2, 3]',
        result: '[10, 20, 30]',
        arity: [2, 2],
        run: ([fn, list], { node, call }) => want(list, 'list', node).map((item) => call(want(fn, 'function', node), [item])),
    },
    filter: {
        types: ['(\'a -> bool) -> \'a list -> \'a list'],
        description: 'Keeps the items for which the function returns true.',
        example: 'filter (fun x -> x > 7) [5, 12, 8, 20]',
        result: '[12, 8, 20]',
        arity: [2, 2],
        run: ([fn, list], { node, call }) =>
            want(list, 'list', node).filter((item) => want(call(want(fn, 'function', node), [item]), 'boolean', node)),
    },
    reduce: {
        types: ['(\'b -> \'a -> \'b) -> \'b -> \'a list -> \'b'],
        description: 'Reduces the list to one value, from the first item to the last, starting from start: reduce f a [x, y] is f (f a x) y.',
        example: 'reduce (fun total x -> total * x) 1 [1, 2, 3, 4]',
        result: '24',
        arity: [3, 3],
        run: ([fn, initial, list], { node, call }) => {
            const f = want(fn, 'function', node);
            return want(list, 'list', node).reduce((total, item) => call(f, [total, item]), initial);
        },
    },
    length: {
        types: ['\'a -> number where \'a : Sequence'],
        description: 'How many characters a text has, or how many items a list has.',
        example: 'length "hello"',
        result: '5',
        arity: [1, 1],
        run: ([value], { node }) => {
            if (typeof value === 'string' || Array.isArray(value)) return value.length;
            return fail('typeMismatch', node, { expected: 'text', found: typeOf(value) });
        },
    },
    floor: {
        types: ['number -> number'],
        description: 'Rounds down to a whole number.',
        example: 'floor 3.7',
        result: '3',
        arity: [1, 1],
        run: ([value], { node }) => Math.floor(want(value, 'number', node)),
    },
    ceil: {
        types: ['number -> number'],
        description: 'Rounds up to a whole number.',
        example: 'ceil 3.2',
        result: '4',
        arity: [1, 1],
        run: ([value], { node }) => Math.ceil(want(value, 'number', node)),
    },
    clamp: {
        types: ['number -> number -> number -> number'],
        description: 'Keeps the number between low and high.',
        example: 'clamp 140 0 100',
        result: '100',
        arity: [3, 3],
        run: ([value, low, high], { node }) => {
            const lo = want(low, 'number', node);
            const hi = want(high, 'number', node);
            if (lo > hi) fail('invalidValue', node);
            return Math.max(lo, Math.min(hi, want(value, 'number', node)));
        },
    },
    sqrt: {
        types: ['number -> number'],
        description: 'The square root. Negative numbers have none.',
        example: 'sqrt 81',
        result: '9',
        arity: [1, 1],
        run: ([value], { node }) => {
            const n = want(value, 'number', node);
            if (n < 0) fail('invalidValue', node);
            return Math.sqrt(n);
        },
    },
    median: {
        types: ['number list -> number'],
        description: 'The middle number once the list is sorted (the mean of the two middle ones for an even count).',
        example: 'median [7, 1, 4, 10]',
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
        types: ['\'a list -> \'a list where \'a : Ordered'],
        description: 'The list in order, smallest, A or earliest first. All items must be numbers, all text or all dates.',
        example: 'sort [3, 1, 2]',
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
        types: ['\'a list -> \'a list'],
        description: 'The list back to front.',
        example: 'reverse [1, 2, 3]',
        result: '[3, 2, 1]',
        arity: [1, 1],
        run: ([list], { node }) => [...want(list, 'list', node)].reverse(),
    },
    zip: {
        types: ['\'a list -> \'b list -> (\'a * \'b) list'],
        description: 'Pairs the items of two lists by position: the first with the first, and so on. It stops at the end of the shorter list.',
        example: 'zip ["Mon", "Tue"] [3, 5]',
        result: '[("Mon", 3), ("Tue", 5)]',
        arity: [2, 2],
        run: ([a, b], { node }) => {
            const left = want(a, 'list', node);
            const right = want(b, 'list', node);
            return left.slice(0, Math.min(left.length, right.length)).map((item, i) => makeTuple([item, right[i]]));
        },
    },
    zip_with: {
        types: ['(\'a -> \'b -> \'c) -> \'a list -> \'b list -> \'c list'],
        description: 'Runs the function on the items of two lists by position, the first with the first and so on, and gives the list of what it gives. It stops at the end of the shorter list.',
        example: 'zip_with (fun a b -> a * b) [2, 3] [10, 100]',
        result: '[20, 300]',
        arity: [3, 3],
        run: ([fn, a, b], { node, call }) => {
            const left = want(a, 'list', node);
            const right = want(b, 'list', node);
            const f = want(fn, 'function', node);
            return left.slice(0, Math.min(left.length, right.length)).map((item, i) => call(f, [item, right[i]]));
        },
    },
    unzip: {
        types: ['(\'a * \'b) list -> \'a list * \'b list'],
        description: 'Splits a list of pairs into two lists: the first of each pair, and the second.',
        example: 'unzip [("Mon", 3), ("Tue", 5)]',
        result: '(["Mon", "Tue"], [3, 5])',
        arity: [1, 1],
        run: ([list], { node }) => {
            const pairs = want(list, 'list', node).map((pair) => (isTuple(pair) && pair.items.length === 2 ? pair : fail('typeMismatch', node, { expected: "'a * 'b", found: typeOf(pair) })));
            return makeTuple([pairs.map((pair) => pair.items[0]), pairs.map((pair) => pair.items[1])]);
        },
    },
    intersect: {
        types: ['\'a list -> \'a list -> \'a list'],
        description: 'The items of the first list that are also in the second (compared with ==), in the first list\'s order.',
        example: 'intersect [1, 2, 3, 4] [4, 2, 9]',
        result: '[2, 4]',
        arity: [2, 2],
        run: ([a, b], { node }) => {
            const right = want(b, 'list', node);
            return want(a, 'list', node).filter((item) => right.some((other) => sameValue(item, other)));
        },
    },
    difference: {
        types: ['\'a list -> \'a list -> \'a list'],
        description: 'The items of the first list that are not in the second (compared with ==), in the first list\'s order.',
        example: 'difference [1, 2, 3, 4] [4, 2, 9]',
        result: '[1, 3]',
        arity: [2, 2],
        run: ([a, b], { node }) => {
            const right = want(b, 'list', node);
            return want(a, 'list', node).filter((item) => !right.some((other) => sameValue(item, other)));
        },
    },
    range: {
        types: ['number -> number list', 'number -> number -> number list', 'number -> number -> number -> number list'],
        description: 'Whole numbers counted up to (not including) stop, as in Python: range 4 is 0 to 3, range 1 5 is 1 to 4, and range 0 10 2 steps by 2 (a negative step counts down). At most 1,000 numbers; the bounds must be whole numbers and the step not 0.',
        example: 'range 1 5',
        result: '[1, 2, 3, 4]',
        arity: [1, 3],
        run: (args, { node }) => {
            const whole = args.map((arg) => {
                const n = want(arg, 'number', node);
                if (!Number.isInteger(n)) fail('invalidValue', node, { value: n });
                return n;
            });
            const [start, stop, step] = whole.length === 1 ? [0, whole[0], 1] : [whole[0], whole[1], whole[2] ?? 1];
            if (step === 0) fail('invalidValue', node, { value: 0 });
            const count = Math.max(0, Math.ceil((stop - start) / step));
            if (count > 1000) fail('stepLimit', node);
            return Array.from({ length: count }, (_, i) => start + i * step);
        },
    },
    any: {
        types: ['(\'a -> bool) -> \'a list -> bool'],
        description: 'True when the function returns true for at least one item.',
        example: 'any (fun x -> x > 8) [3, 9, 4]',
        result: 'true',
        arity: [2, 2],
        run: ([fn, list], { node, call }) =>
            want(list, 'list', node).some((item) => want(call(want(fn, 'function', node), [item]), 'boolean', node)),
    },
    all: {
        types: ['(\'a -> bool) -> \'a list -> bool'],
        description: 'True when the function returns true for every item (and for an empty list).',
        example: 'all (fun x -> x > 2) [3, 9, 4]',
        result: 'true',
        arity: [2, 2],
        run: ([fn, list], { node, call }) =>
            want(list, 'list', node).every((item) => want(call(want(fn, 'function', node), [item]), 'boolean', node)),
    },
    contains: {
        types: ['\'a -> \'a elem -> bool where \'a : Sequence'],
        description: 'Whether the list has the value (compared with =), or the text has the other text in it.',
        example: 'contains [1, 2, 3] 2',
        result: 'true',
        arity: [2, 2],
        run: ([where, value], { node }) => {
            if (Array.isArray(where)) return where.some((item) => compareValues(item, value, node) === 0);
            if (typeof where === 'string') return where.includes(want(value, 'text', node));
            return fail('typeMismatch', node, { expected: 'list', found: typeOf(where) });
        },
    },
    join: {
        types: ['\'a list -> string', '\'a list -> string -> string'],
        description: 'Writes the items out as one string, with the separator between them; without one, they are written straight after each other.',
        example: 'join [1, 2, 3] " + "',
        result: '"1 + 2 + 3"',
        arity: [1, 2],
        run: ([list, separator = ''], { node }) => want(list, 'list', node).map((item) => toText(item, node)).join(want(separator, 'text', node)),
    },
    upper: {
        types: ['string -> string'],
        description: 'The text in capitals.',
        example: 'upper "done"',
        result: '"DONE"',
        arity: [1, 1],
        run: ([value], { node }) => want(value, 'text', node).toUpperCase(),
    },
    lower: {
        types: ['string -> string'],
        description: 'The text in small letters.',
        example: 'lower "Green"',
        result: '"green"',
        arity: [1, 1],
        run: ([value], { node }) => want(value, 'text', node).toLowerCase(),
    },
    string: {
        types: ['\'a -> string'],
        description: 'The value written out as a string, the way an f-string writes it.',
        example: 'string 3.5',
        result: '"3.5"',
        arity: [1, 1],
        run: ([value], { node }) => toText(value, node),
    },
    number: {
        types: ['\'a -> number where \'a : Scalar'],
        description: 'Reads a number from text; a number is returned as it is. Text that is not a number is an invalid value.',
        example: 'number "42"',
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
        types: ['string -> string'],
        description: 'The text without spaces at either end.',
        example: 'trim "  done  "',
        result: '"done"',
        arity: [1, 1],
        run: ([value], { node }) => want(value, 'text', node).trim(),
    },
    capitalize: {
        types: ['string -> string'],
        description: 'The text with its first letter in capitals.',
        example: 'capitalize "in progress"',
        result: '"In progress"',
        arity: [1, 1],
        run: ([value], { node }) => {
            const textValue = want(value, 'text', node);
            return textValue.charAt(0).toUpperCase() + textValue.slice(1);
        },
    },
    split: {
        types: ['string -> string list', 'string -> string -> string list'],
        description: 'Cuts the text into a list of texts: at the separator, or into words if there is none.',
        example: 'split "a, b, c" ", "',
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
        types: ['string -> string -> string -> string'],
        description: 'Replaces every copy of find in the text with the other text. Case matters.',
        example: 'replace "a-b-c" "-" " "',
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
        types: ['\'a -> number -> \'a where \'a : Sequence', '\'a -> number -> number -> \'a where \'a : Sequence'],
        description: 'The part from position start up to (not including) end. Positions count from 0; negative ones count from the end.',
        example: 'slice "Chapter 4" 0 7',
        result: '"Chapter"',
        arity: [2, 3],
        run: ([value, start, end], { node }) => {
            if (typeof value !== 'string' && !Array.isArray(value)) fail('typeMismatch', node, { expected: 'text', found: typeOf(value) });
            const from = Math.trunc(want(start, 'number', node));
            return end === undefined ? value.slice(from) : value.slice(from, Math.trunc(want(end, 'number', node)));
        },
    },
    starts_with: {
        types: ['string -> string -> bool'],
        description: 'Whether the text begins with the other text. Case matters, as in Python.',
        example: 'starts_with "Chapter 4" "Chap"',
        result: 'true',
        arity: [2, 2],
        run: ([value, part], { node }) => want(value, 'text', node).startsWith(want(part, 'text', node)),
    },
    ends_with: {
        types: ['string -> string -> bool'],
        description: 'Whether the text ends with the other text. Case matters, as in Python.',
        example: 'ends_with "report.pdf" ".pdf"',
        result: 'true',
        arity: [2, 2],
        run: ([value, part], { node }) => want(value, 'text', node).endsWith(want(part, 'text', node)),
    },
    find: {
        types: ['string -> string -> number'],
        description: 'Where the part first appears in the text, counting from 0, or -1 if it does not. Case matters, as in Python.',
        example: 'find "In progress" "prog"',
        result: '3',
        arity: [2, 2],
        run: ([value, part], { node }) => want(value, 'text', node).indexOf(want(part, 'text', node)),
    },
    repeat: {
        types: ['string -> number -> string'],
        description: 'The text that many times over (at most 1,000 characters in all).',
        example: 'repeat "★" 3',
        result: '"★★★"',
        arity: [2, 2],
        run: ([value, times], { node }) => {
            const textValue = want(value, 'text', node);
            const count = Math.max(0, Math.trunc(want(times, 'number', node)));
            if (textValue.length * count > 1000) fail('stepLimit', node);
            return textValue.repeat(count);
        },
    },
    random: {
        types: ['unit -> number'],
        description: 'A number from 0 up to (not including) 1, new each visit, as in Python: it stays the same while the note is edited and changes when the page is opened again. For one that stays put, use random_seed.',
        example: 'random ()',
        // A new value each time: the result is one it might give.
        draws: true,
        result: '0.5',
        arity: [0, 0],
        run: (args, { draw }) => draw(),
    },
    random_int: {
        types: ['number -> number -> number'],
        description: 'A whole number from min to max, both included, new each visit. A min or max with decimals is brought in to the nearest whole number inside the range (1.5 to 6.8 is 2 to 6). A range with no whole number in it is an invalid value. For one that stays put, use random_int_seed.',
        example: 'random_int 1 6',
        // A new value each time: the result is one it might give.
        draws: true,
        result: '4',
        arity: [2, 2],
        run: ([low, high], { node, draw }) => randomInt(low, high, draw(), node),
    },
    pick: {
        types: ['\'a list -> \'a'],
        description: 'One item of the list, picked anew each visit. An empty list has none. For one that stays put, use pick_seed.',
        example: 'pick ["Soup", "Salad", "Curry"]',
        // A new value each time: the result is one it might give.
        draws: true,
        result: '"Salad"',
        arity: [1, 1],
        run: ([list], { node, draw }) => pickFrom(list, draw(), node),
    },
    shuffle: {
        types: ['\'a list -> \'a list'],
        description: 'The same items in a new order each visit. For an order that stays put, use shuffle_seed.',
        example: 'shuffle [1, 2, 3, 4, 5]',
        // A new value each time: the result is one it might give.
        draws: true,
        result: '[3, 5, 1, 4, 2]',
        arity: [1, 1],
        run: ([list], { node, draw }) => shuffled(list, draw, node),
    },
    random_seed: {
        types: ['\'a -> number'],
        description: 'A number from 0 up to (not including) 1 that the seed picks: the same seed always gives the same number. The seed can be any value, such as a counter\'s value or today ().',
        example: 'random_seed 42',
        result: '0.307730579',
        arity: [1, 1],
        run: ([seed], { node }) => seeded(wantSeed(seed, node)),
    },
    random_int_seed: {
        types: ['number -> number -> \'a -> number'],
        description: 'A whole number from min to max, both included, that the seed picks: the same seed always gives the same number. Bounds work as in random_int.',
        example: 'random_int_seed 1 6 42',
        result: '2',
        arity: [3, 3],
        run: ([low, high, seed], { node }) => randomInt(low, high, seeded(wantSeed(seed, node)), node),
    },
    pick_seed: {
        types: ['\'a list -> \'b -> \'a'],
        description: 'One item of the list, which the seed picks: the same seed always picks the same item. An empty list has none.',
        example: 'pick_seed ["Soup", "Salad", "Curry"] 42',
        result: '"Soup"',
        arity: [2, 2],
        run: ([list, seed], { node }) => pickFrom(list, seeded(wantSeed(seed, node)), node),
    },
    shuffle_seed: {
        types: ['\'a list -> \'b -> \'a list'],
        description: 'The same items in an order the seed picks: the same seed always gives the same order.',
        example: 'shuffle_seed [1, 2, 3, 4, 5] 42',
        result: '[5, 1, 2, 3, 4]',
        arity: [2, 2],
        run: ([list, seed], { node }) => {
            wantSeed(seed, node);
            // Each swap drawn from the seed and its step.
            return shuffled(list, (i) => seeded([seedOf(seed), i]), node);
        },
    },
    today: {
        types: ['unit -> date'],
        description: 'Today\'s date.',
        example: 'today ()',
        result: 'date "2026-12-11"',
        arity: [0, 0],
        run: (args, { now }) => {
            const js = new Date(now);
            return makeDate(js.getFullYear(), js.getMonth() + 1, js.getDate());
        },
    },
    date: {
        types: ['\'a -> date where \'a : string | date', 'number -> number -> number -> date'],
        description: 'A date from "2026-12-25" (YYYY-MM-DD and nothing else), or from its year, month and day. A day that doesn\'t exist is an invalid value.',
        example: 'date 2026 12 25',
        result: 'date "2026-12-25"',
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
        types: ['date -> number'],
        description: 'The year.',
        example: 'year (date "2026-12-25")',
        result: '2026',
        arity: [1, 1],
        run: ([value], { node }) => dateParts(want(value, 'date', node)).year,
    },
    month: {
        types: ['date -> number'],
        description: 'The month, 1 (January) to 12.',
        example: 'month (date "2026-12-25")',
        result: '12',
        arity: [1, 1],
        run: ([value], { node }) => dateParts(want(value, 'date', node)).month,
    },
    day: {
        types: ['date -> number'],
        description: 'The day of the month, 1 to 31.',
        example: 'day (date "2026-12-25")',
        result: '25',
        arity: [1, 1],
        run: ([value], { node }) => dateParts(want(value, 'date', node)).day,
    },
    weekday: {
        types: ['date -> number'],
        description: 'The day of the week, 1 (Monday) to 7 (Sunday).',
        example: 'weekday (date "2026-12-25")',
        result: '5',
        arity: [1, 1],
        run: ([value], { node }) => ((new Date(want(value, 'date', node).ms).getDay() + 6) % 7) + 1,
    },
    add_days: {
        types: ['date -> number -> date'],
        description: 'The date that many days later (earlier for a negative number). Parts of a day are dropped.',
        example: 'add_days (date "2026-12-25") 10',
        result: 'date "2027-01-04"',
        arity: [2, 2],
        run: ([value, days], { node }) => shiftDate(want(value, 'date', node), { days: Math.trunc(want(days, 'number', node)) }),
    },
    add_months: {
        types: ['date -> number -> date'],
        description: 'The same day that many months later, or the month\'s last day when it is shorter.',
        example: 'add_months (date "2026-01-31") 1',
        result: 'date "2026-02-28"',
        arity: [2, 2],
        run: ([value, months], { node }) => shiftDate(want(value, 'date', node), { months: Math.trunc(want(months, 'number', node)) }),
    },
    days_between: {
        types: ['date -> date -> number'],
        description: 'Whole calendar days from the first date to the second; negative when the second is earlier.',
        example: 'days_between (date "2026-12-11") (date "2026-12-25")',
        result: '14',
        arity: [2, 2],
        run: ([from, to], { node }) => dayNumber(want(to, 'date', node)) - dayNumber(want(from, 'date', node)),
    },
};
// Other names for built-ins (none at present).
export const BUILTIN_ALIASES = {};
/** Whether a name is a built-in's, which a formula may not give its own value. */
export const isBuiltinName = (name) =>
    [BUILTINS, BUILTIN_ALIASES, BUILTIN_STRUCTS].some((names) => Object.prototype.hasOwnProperty.call(names, name));
// Each built-in's signature, one line per typed form: "slice : 'a -> number -> 'a where 'a : string | list".
Object.entries(BUILTINS).forEach(([name, spec]) => {
    spec.signature = spec.types.map((form) => `${name} : ${form}`).join('\n');
});

/* ---------- interpreter ---------- */

const ARITH = {
    '+': (a, b) => a + b,
    '-': (a, b) => a - b,
    '*': (a, b) => a * b,
    '/': (a, b) => a / b,
    // As in Python, // rounds down and the remainder takes the sign of the divisor:
    // -7 // 2 is -4, -1 % 7 is 6, and a == (a // b) * b + a % b.
    '//': (a, b) => Math.floor(a / b),
    '%': (a, b) => a - b * Math.floor(a / b),
    '**': (a, b) => a ** b,
};
const COMPARE = {
    '<': (c) => c < 0,
    '<=': (c) => c <= 0,
    '>': (c) => c > 0,
    '>=': (c) => c >= 0,
};

// Structural comparison: -1, 0 or 1. Both sides have the same type (the checker sees to
// that). Numbers and dates by size, text by its characters, false before true, lists item by item
// and then by length. Functions can't be ordered.
const compareValues = (a, b, node) => {
    if (isFn(a) || isFn(b)) fail('typeMismatch', node, { expected: 'number', found: 'function' });
    if (isDate(a) && isDate(b)) return Math.sign(a.ms - b.ms);
    // Enum constants in the order they are declared, as Java's compareTo.
    if (isEnum(a) && isEnum(b)) return Math.sign(a.ordinal - b.ordinal);
    if (Array.isArray(a) && Array.isArray(b)) {
        for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
            const c = compareValues(a[i], b[i], node);
            if (c) return c;
        }
        return Math.sign(a.length - b.length);
    }
    if (isTuple(a) && isTuple(b)) {
        for (let i = 0; i < Math.min(a.items.length, b.items.length); i += 1) {
            const c = compareValues(a.items[i], b.items[i], node);
            if (c) return c;
        }
        return Math.sign(a.items.length - b.items.length);
    }
    // Structs have the same fields (the checker sees to that); they compare field by field, in
    // the order of the fields' names.
    if (isRecord(a) && isRecord(b)) {
        for (const name of Object.keys(a.fields).sort()) {
            const c = compareValues(a.fields[name], b.fields[name], node);
            if (c) return c;
        }
        return 0;
    }
    if (a === b) return 0;
    return a < b ? -1 : 1;
};

// == and != : equality on every type, functions included. A built-in is the same as itself
// given the same values so far, and an operator in brackets is the same as itself; any other
// function is the same only as itself. Data is compared by what it holds.
const sameValue = (a, b) => {
    if (isFn(a) || isFn(b)) {
        if (isFn(a) && isFn(b) && a.builtin && a.builtin === b.builtin) return sameValue(a.bound || [], b.bound || []);
        // An operator in brackets is the same as the same operator ((+) and (+.) alike), given the same values so far.
        if (isFn(a) && isFn(b) && a.operator && a.operator === b.operator) return sameValue(a.opArgs, b.opArgs);
        if (isFn(a) && isFn(b) && a.struct && a.struct === b.struct) return true;
        return a === b;
    }
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
    if (isTuple(a) && isTuple(b)) return a.items.length === b.items.length && a.items.every((item, i) => sameValue(item, b.items[i]));
    if (isRecord(a) && isRecord(b)) {
        const names = Object.keys(a.fields);
        return names.length === Object.keys(b.fields).length && names.every((name) => name in b.fields && sameValue(a.fields[name], b.fields[name]));
    }
    return compareValues(a, b, null) === 0;
};

/**
 * Evaluates an expression. `resolveRef(source, output, node)` returns the value of a widget
 * output (or an error value); it is the only way an expression sees the note.
 * Returns { value } or { error }.
 */
export const evaluate = (
    source,
    { resolveRef = (s, o, node) => makeError('sourceMissing', node), typeOfRef = () => null, now = Date.now(), expects = 'number', definitions = null, randomKey = null } = {}
) => {
    let steps = 0;
    // The draws of random and the like: the page's seed, the formula (randomKey, a widget's field, so
    // two fields with one formula draw apart), the call's place and how many draws it made so far.
    const drawsAt = new Map();
    const drawFor = (node) => () => {
        const key = `${node.start}:${node.end}`;
        const n = drawsAt.get(key) || 0;
        drawsAt.set(key, n + 1);
        return seeded([PAGE_SEED, randomKey ?? String(source), key, n]);
    };
    let depth = 0;
    const tick = (node) => {
        steps += 1;
        if (steps > STEP_LIMIT) fail('stepLimit', node);
    };

    const bindPattern = (pattern, value, scope, node) => {
        if (pattern.kind === 'wild' || pattern.kind === 'unit') return;
        if (pattern.kind === 'name') {
            scope.set(pattern.name, value);
            return;
        }
        if (pattern.kind === 'tuple') {
            if (!isTuple(value) || value.items.length !== pattern.items.length) {
                fail('typeMismatch', node, { expected: 'tuple', found: typeOf(value) });
            }
            pattern.items.forEach((sub, i) => bindPattern(sub, value.items[i], scope, node));
        }
        if (pattern.kind === 'record') {
            pattern.fields.forEach((field) => bindPattern(field.value, fieldOf(value, field.name, node), scope, node));
        }
    };

    // Whether a match's pattern fits the value; the names it binds go into scope.
    const fits = (pattern, value, scope) => {
        switch (pattern.kind) {
            case 'wild':
            case 'unit':
                return true;
            case 'name':
                scope.set(pattern.name, value);
                return true;
            case 'literal':
                return sameValue(pattern.value, value);
            case 'enum':
                return isEnum(value) && value.type === pattern.type && value.name === pattern.name;
            case 'tuple':
                return isTuple(value) && value.items.length === pattern.items.length && pattern.items.every((item, i) => fits(item, value.items[i], scope));
            case 'record':
                return isRecord(value) && pattern.fields.every((field) => field.name in value.fields && fits(field.value, value.fields[field.name], scope));
            case 'list':
                if (!Array.isArray(value)) return false;
                if (pattern.rest ? value.length < pattern.items.length : value.length !== pattern.items.length) return false;
                if (!pattern.items.every((item, i) => fits(item, value[i], scope))) return false;
                return !pattern.rest || fits(pattern.rest, value.slice(pattern.items.length), scope);
            default:
                return false;
        }
    };

    const fieldOf = (value, name, node) => {
        // Priority.LOW and Priority.values; a constant's name and ordinal.
        if (value?.kind === 'enumType') {
            if (name === 'values') return value.constants.map((constant, i) => makeEnum(value.name, constant, i));
            const at = value.constants.indexOf(name);
            if (at === -1) fail('unknownField', node, { name, found: value.name });
            return makeEnum(value.name, name, at);
        }
        if (isEnum(value)) {
            if (name === 'name') return value.name;
            if (name === 'ordinal') return value.ordinal;
            fail('unknownField', node, { name, found: value.type });
        }
        if (!isRecord(value) || !(name in value.fields)) fail('unknownField', node, { name, found: valueType(value) });
        return value.fields[name];
    };

    const callFn = (fn, given, node) => {
        // A declared struct's name makes that struct, its fields in the declared order.
        if (fn.struct) {
            if (given.length !== 1) fail('wrongArgs', node, { name: fn.struct, expected: 1, found: given.length });
            const [value] = given;
            return makeRecord(Object.fromEntries(fn.fieldNames.map((name) => [name, fieldOf(value, name, node)])), fn.struct);
        }
        if (fn.builtin) {
            const spec = BUILTINS[fn.builtin];
            // A built-in of type unit -> t (today) is given ().
            const args = spec.arity[1] === 0 && given.length === 1 && isUnit(given[0]) ? [] : [...(fn.bound || []), ...given];
            // Too few values: wait for the rest, as a user's function does (map(xs) is a function).
            if (given.length && args.length < spec.arity[0]) return { ...fn, bound: args };
            if (args.length < spec.arity[0] || args.length > spec.arity[1]) {
                fail('wrongArgs', node, { name: fn.builtin, expected: spec.arity[0], found: args.length });
            }
            args.forEach((arg) => {
                if (isError(arg)) throw new ExprError(arg);
            });
            return spec.run(args, { node, now, call: (f, a) => callFn(f, a, node), draw: drawFor(node) });
        }
        const args = given;
        // A function given fewer values than it takes waits for the rest, and one
        // given more passes the extra ones on to what it returns: add 1 2 is (add 1) 2.
        const scope = new Map(fn.scope);
        fn.params.slice(0, args.length).forEach((param, i) => bindPattern(param, args[i], scope, node));
        if (args.length < fn.params.length) {
            return { ...fn, params: fn.params.slice(args.length), scope, ...(fn.operator ? { opArgs: [...fn.opArgs, ...args] } : {}) };
        }
        const result = run(fn.body, scope);
        if (args.length === fn.params.length) return result;
        if (!isFn(result)) fail('wrongArgs', node, { name: fn.name || 'function', expected: fn.params.length, found: args.length });
        return callFn(result, args.slice(fn.params.length), node);
    };

    // A definition is worked out the first time a formula uses it, and only then: one that fails
    // (a missing widget, say) breaks only the formulas that use it. Its error shows at the name.
    const force = (thunk, node) => {
        if (thunk.state === 'done') return thunk.value;
        if (thunk.state === 'failed') throw new ExprError({ ...thunk.error, start: node.start, end: node.end, definition: thunk.name });
        try {
            thunk.value = run(thunk.node, thunk.scope);
            thunk.state = 'done';
            return thunk.value;
        } catch (err) {
            if (!(err instanceof ExprError)) throw err;
            thunk.state = 'failed';
            thunk.error = err.error;
            throw new ExprError({ ...err.error, start: node.start, end: node.end, definition: thunk.name });
        }
    };

    // The scope a note's definitions make: each one sees the ones before it. The built-in enums
    // and structs come first. Functions of one name are an overload set, which the
    // checker's pick on each use (node.overload) chooses from.
    const definitionScope = (items) => {
        let scope = new Map([
            ...Object.entries(BUILTIN_ENUMS).map(([name, constants]) => [name, { kind: 'enumType', name, constants }]),
            ...Object.entries(BUILTIN_STRUCTS).map(([name, fields]) => [name, { kind: 'fn', struct: name, name, fieldNames: Object.keys(fields) }]),
        ]);
        const lone = new Map(); // name → { index, value } of a function that is not yet in a set
        items.forEach((item) => {
            const next = new Map(scope);
            if (item.kind === 'struct') next.set(item.name, { kind: 'fn', struct: item.name, name: item.name, fieldNames: item.fields.map((field) => field.name) });
            else if (item.kind === 'enum') next.set(item.name, { kind: 'enumType', name: item.name, constants: item.constants });
            else if (item.kind === 'type') return;
            else {
                const value = item.rec
                    ? { kind: 'fn', name: item.name, params: item.binding.value.params, body: item.binding.value.body, scope: next }
                    : { kind: 'lazy', name: item.name, node: item.binding.value, scope, state: 'todo' };
                const earlier = next.get(item.name);
                const joins = item.overloadIndex !== undefined && (earlier?.kind === 'overloads' || lone.has(item.name));
                if (joins) {
                    const byIndex = new Map(earlier?.kind === 'overloads' ? earlier.byIndex : []);
                    if (lone.has(item.name) && earlier?.kind !== 'overloads') byIndex.set(lone.get(item.name).index, lone.get(item.name).value);
                    byIndex.set(item.overloadIndex, value);
                    next.set(item.name, { kind: 'overloads', byIndex });
                    lone.delete(item.name);
                } else {
                    next.set(item.name, value);
                    if (item.overloadIndex !== undefined) lone.set(item.name, { index: item.overloadIndex, value });
                    else lone.delete(item.name);
                }
            }
            scope = next;
        });
        return scope;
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
            case 'unit':
                return UNIT;
            case 'list':
                return node.items.map((item) => run(item, scope));
            case 'tuple':
                return makeTuple(node.items.map((item) => run(item, scope)));
            case 'record':
                return makeRecord(Object.fromEntries(node.fields.map((field) => [field.name, run(field.value, scope)])), node.structName);
            case 'field':
                return fieldOf(run(node.target, scope), node.name, node);
            case 'name': {
                if (scope.has(node.name) && !node.builtin) {
                    let value = scope.get(node.name);
                    if (value?.kind === 'overloads') {
                        value = value.byIndex.get(node.overload);
                        if (!value) fail('ambiguous', node, { name: node.name });
                    }
                    return value?.kind === 'lazy' ? force(value, node) : value;
                }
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
                return { kind: 'fn', params: node.params, body: node.body, scope: new Map(scope), ...(node.name ? { name: node.name } : {}), ...(node.operator ? { operator: node.operator, opArgs: [] } : {}) };
            case 'let': {
                const inner = new Map(scope);
                // A function named by let carries its name, for error messages.
                const named = (value, name) => (isFn(value) && !value.builtin && !value.name ? { ...value, name } : value);
                if (node.rec) {
                    // Every value is a lambda (the parser makes sure), so nothing is worked out
                    // here: each function closes over the shared scope that holds them all.
                    node.bindings.forEach((binding) => {
                        inner.set(binding.pattern.name, { kind: 'fn', name: binding.pattern.name, params: binding.value.params, body: binding.value.body, scope: inner });
                    });
                } else {
                    // The value is worked out outside the new name.
                    const values = node.bindings.map((binding) => {
                        const val = run(binding.value, scope);
                        return binding.pattern.kind === 'name' ? named(val, binding.pattern.name) : val;
                    });
                    node.bindings.forEach((binding, i) => bindPattern(binding.pattern, values[i], inner, binding.value));
                }
                return run(node.body, inner);
            }
            case 'if': {
                const test = want(run(node.test, scope), 'boolean', node.test);
                return run(test ? node.then : node.otherwise, scope);
            }
            case 'match': {
                const subject = run(node.subject, scope);
                for (const { pattern, guard, body } of node.cases) {
                    const inner = new Map(scope);
                    if (!fits(pattern, subject, inner)) continue;
                    if (guard && !want(run(guard, inner), 'boolean', guard)) continue;
                    return run(body, inner);
                }
                return fail('noMatch', node.subject, { found: formatValue(subject) });
            }
            case 'call': {
                const callee = run(node.callee, scope);
                if (!isFn(callee)) fail('notCallable', node.callee, { found: typeOf(callee) });
                return callFn(callee, node.args.map((arg) => run(arg, scope)), node);
            }
            case 'index': {
                // xs[i] and s[i]: the item or character at i, counting from 0; a negative i counts
                // from the end, as in Python (xs[-1] is the last). A position outside the list or
                // string has no value, and it must be a whole number.
                const target = run(node.target, scope);
                const given = want(run(node.position, scope), 'number', node.position);
                if (!Number.isInteger(given)) fail('invalidValue', node.position, { value: given });
                const at = given < 0 ? target.length + given : given;
                if (at < 0 || at >= target.length) fail('noValue', node);
                return target[at];
            }
            case 'unary':
                if (node.op === '!') return !want(run(node.operand, scope), 'boolean', node.operand);
                return -want(run(node.operand, scope), 'number', node.operand);
            case 'binary': {
                if (node.op === '&&' || node.op === '||') {
                    const left = want(run(node.left, scope), 'boolean', node.left);
                    if (node.op === '&&' ? !left : left) return left;
                    return want(run(node.right, scope), 'boolean', node.right);
                }
                const left = run(node.left, scope);
                const right = run(node.right, scope);
                // + adds numbers, and joins two strings or two lists.
                if (node.op === '+' && typeof left === 'string') return left + want(right, 'text', node.right);
                if (node.op === '+' && Array.isArray(left)) return [...left, ...want(right, 'list', node.right)];
                if (node.op === '==') return sameValue(left, right);
                if (node.op === '!=') return !sameValue(left, right);
                if (COMPARE[node.op]) return COMPARE[node.op](compareValues(left, right, node));
                const a = want(left, 'number', node.left);
                const b = want(right, 'number', node.right);
                if ((node.op === '/' || node.op === '//' || node.op === '%') && b === 0) fail('divideByZero', node);
                return ARITH[node.op](a, b);
            }
            default:
                return fail('syntax', node);
        }
    };

    try {
        const tree = parse(source);
        // Types first: an expression that can't be typed is never worked out.
        const typed = inferType(tree, { builtins: BUILTINS, aliases: BUILTIN_ALIASES, typeOfRef, expects, prelude: definitions?.items || [] });
        if (typed.error) return { error: typed.error };
        const value = run(tree, definitionScope(typed.accepted));
        // A field shows a value, so a function (or a list holding one) can't be the answer.
        if (holdsFunction(value)) return { error: makeError('typeMismatch', tree, { expected: expects, found: valueType(value) }) };
        return { value };
    } catch (err) {
        if (err instanceof ExprError) return { error: err.error };
        if (err instanceof RangeError) return { error: makeError('stepLimit', { start: 0, end: String(source).length }) };
        throw err;
    }
};

/**
 * The FireScript type of an expression, such as "number list" or "'a -> text": { type } or
 * { error } (a syntax or type error). typeOfRef(source, output) gives a widget output's type.
 */
export const typeOfExpression = (source, { typeOfRef = () => null, definitions = null } = {}) => {
    try {
        const typed = inferType(parse(source), { builtins: BUILTINS, aliases: BUILTIN_ALIASES, typeOfRef, allowFunction: true, prelude: definitions?.items || [] });
        return typed.error ? { error: typed.error } : { type: typed.text };
    } catch (err) {
        if (err instanceof ExprError) return { error: err.error };
        if (err instanceof RangeError) return { error: makeError('stepLimit', { start: 0, end: String(source).length }) };
        throw err;
    }
};

/**
 * Reads a note's definitions: { items } to pass to evaluate and typeOfExpression as definitions,
 * with errors (one per definition that can't be read or typed, its place in the definitions'
 * text) and names ({ name, kind, type } for each one that can be used).
 */
export const readDefinitions = (source, { typeOfRef = () => null } = {}) => {
    const text = String(source ?? '');
    if (!text.trim()) return { items: [], errors: [], names: [] };
    try {
        const { items, errors } = parse(text, { definitions: true });
        const typed = inferType({ type: 'unit', start: 0, end: 0 }, { builtins: BUILTINS, aliases: BUILTIN_ALIASES, typeOfRef, allowFunction: true, prelude: items });
        // In the order they are written.
        const all = [...errors, ...typed.preludeErrors].sort((a, b) => (a.error.start ?? 0) - (b.error.start ?? 0));
        return { items: typed.accepted, errors: all, names: typed.preludeTypes };
    } catch (err) {
        if (err instanceof ExprError) return { items: [], errors: [{ error: err.error }], names: [] };
        if (err instanceof RangeError) return { items: [], errors: [{ error: makeError('stepLimit', { start: 0, end: text.length }) }], names: [] };
        throw err;
    }
};

/** Writes a value the way the docs and the live preview show it. */
export const formatValue = (value) => {
    // As it would be written: [1, 2, 3], date "2026-12-25".
    if (Array.isArray(value)) return `[${value.map(formatValue).join(', ')}]`;
    if (isTuple(value)) return `(${value.items.map(formatValue).join(', ')})`;
    if (isRecord(value)) return `${value.name ? `${value.name} ` : ''}(${Object.entries(value.fields).map(([name, item]) => `${name} = ${formatValue(item)}`).join(', ')})`;
    if (isDate(value)) return `date ${JSON.stringify(dateText(value))}`;
    if (isEnum(value)) return `${value.type}.${value.name}`;
    if (isFn(value)) return value.builtin || value.name || 'function';
    if (isUnit(value)) return '()';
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
        tokens = tokenize(text, { comments: true });
    } catch (err) {
        tokens = null;
    }
    if (!tokens) return [{ kind: 'plain', text }];
    let at = 0;
    tokens.forEach((token) => {
        if (token.type === 'eof') return;
        if (token.start > at) runs.push({ kind: 'plain', text: text.slice(at, token.start) });
        let kind = 'op';
        if (token.type === 'comment') kind = 'plain';
        else if (token.type === 'number') kind = 'number';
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
