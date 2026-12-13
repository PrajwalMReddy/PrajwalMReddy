/**
 * FireScript's static types: Hindley–Milner type inference
 * with let-polymorphism, run after parsing and before anything is worked out. An expression
 * that can't be typed is rejected with a type mismatch at the place the types disagree, even in
 * a branch that would never run.
 *
 * Types:
 *   number, string, bool, date, unit          { k: 'con', name }
 *   t list                                    { k: 'list', of }
 *   a * b                                     { k: 'tuple', items }
 *   a -> b                                    { k: 'fn', from, to }   (curried: a -> b -> c)
 *   (name : string, age : number)             { k: 'record', fields: Map, rest }
 *   'a                                        { k: 'var', id, ref, cls }
 *
 * Structs are typed by their fields, whatever their order. A struct type may be open: rest is then
 * a row variable standing for any further fields, written `..`. `fun r -> r.city` has type
 * (city : 'a, ..) -> 'a, so it takes any struct with a city. A row variable is bound to a struct
 * type holding the fields it turned out to have (and its own rest), or to the empty struct when it
 * has no more.
 *
 * A struct declared in a note's definitions (struct person = (name : string)) is a named struct
 * type: closed, with the declared fields, and written by its name. Two differently named structs
 * never mix, even with the same fields, as in C; a function that reads a field still takes either.
 *
 * A few built-ins (and the + operator) take more than one type (length takes a string or a list). They
 * are typed with a class on a type variable: 'a can only become one of the types listed
 * (string | list). contains also relates a sequence to its items: the item of a string is a
 * string, the item of a 'a list is 'a. That is an `elem` constraint, solved once the sequence's
 * type is known.
 *
 * A widget output's type comes from typeOfRef; one whose type isn't known (a widget that is
 * missing, say) is a fresh type variable, and the evaluator's own checks report the rest.
 */

class TypeFailure extends Error {
    constructor(error) {
        super(error.code);
        this.error = error;
    }
}
const failAt = (code, node, extra = {}) => {
    throw new TypeFailure({ kind: 'error', code, start: node?.start ?? 0, end: node?.end ?? 0, ...extra });
};

/* ---------- types ---------- */

const con = (name) => ({ k: 'con', name });
const NUMBER = con('number');
const TEXT = con('string');
const BOOLEAN = con('bool');
const DATE = con('date');
const UNIT = con('unit');
const listOf = (of) => ({ k: 'list', of });
const tupleOf = (items) => ({ k: 'tuple', items });
const fnOf = (from, to) => ({ k: 'fn', from, to });
const recordOf = (fields, rest = null, name = null) => (name ? { k: 'record', fields, rest, name } : { k: 'record', fields, rest });

// A struct type with its row variables followed: every field it is known to have, and the row
// variable still standing for the rest (null when it has no more).
const flatten = (t) => {
    const fields = new Map();
    let rest = t.rest;
    t.fields.forEach((type, name) => fields.set(name, type));
    for (;;) {
        const r = rest && prune(rest);
        if (r && r.k === 'record') {
            r.fields.forEach((type, name) => fields.set(name, type));
            rest = r.rest;
        } else return { fields, rest: r || null };
    }
};

const prune = (t) => {
    while (t.k === 'var' && t.ref) t = t.ref;
    return t;
};

// The head of a type, as a class lists it: number, string, bool, date, unit, list or fn.
const headOf = (t) => (t.k === 'con' ? t.name : t.k === 'record' ? 'struct' : t.k);

/**
 * Writes a type: ('a -> 'b) -> 'a list -> 'b list. A limited variable is named and
 * its types follow in a where clause ('a -> number -> 'a where 'a : string | list); on its own it is
 * just its types (string | list). elems maps a variable to the sequence it is the item of, written
 * 'a elem.
 */
export const formatType = (type, names = new Map(), elems = new Map()) => {
    const top = prune(type);
    if (top.k === 'var' && top.cls) return [...top.cls].join(' | ');
    const limited = [];
    const name = (v) => {
        if (!names.has(v.id)) {
            const n = names.size;
            names.set(v.id, `'${String.fromCharCode(97 + (n % 26))}${n >= 26 ? Math.floor(n / 26) : ''}`);
        }
        return names.get(v.id);
    };
    const write = (t, mode = 'top') => {
        t = prune(t);
        if (t.k === 'con') return t.name;
        if (t.k === 'var') {
            if (elems.has(t.id)) {
                const seq = prune(elems.get(t.id));
                const seqText = write(seq, 'elem');
                return `${seq.k === 'fn' || seq.k === 'tuple' ? `(${seqText})` : seqText} elem`;
            }
            if (t.cls && !limited.includes(t)) limited.push(t);
            return name(t);
        }
        if (t.k === 'list') {
            const inner = prune(t.of);
            const innerText = write(inner, 'list');
            return `${inner.k === 'fn' || inner.k === 'tuple' ? `(${innerText})` : innerText} list`;
        }
        if (t.k === 'tuple') {
            return t.items
                .map((item) => {
                    const p = prune(item);
                    const s = write(p, 'tuple');
                    return p.k === 'fn' || p.k === 'tuple' ? `(${s})` : s;
                })
                .join(' * ');
        }
        if (t.k === 'record') {
            if (t.name) return t.name;
            const { fields, rest } = flatten(t);
            const parts = [...fields].map(([field, type]) => `${field} : ${write(type, 'top')}`);
            if (rest) parts.push('..');
            return `(${parts.join(', ')})`;
        }
        const text = `${write(t.from, 'arrowLeft')} -> ${write(t.to, 'top')}`;
        return mode === 'arrowLeft' ? `(${text})` : text;
    };
    const text = write(type, 'top');
    if (!limited.length) return text;
    return `${text} where ${limited.map((v) => `${name(v)} : ${[...v.cls].join(' | ')}`).join(', ')}`;
};

/* ---------- the checker ---------- */

/**
 * Infers the type of a parsed expression. Returns { type } or { error }.
 * builtins[name].types lists the built-in's typed forms (see parseTypeForm); aliases maps other
 * names to built-ins; typeOfRef(source, output) gives { type, item } for a widget output or null.
 */
// expects names the type the field takes ("(date * bool * string) list"), for the error shown when
// an answer holds a function.
// prelude: a note's definitions (parse(…, { definitions: true }).items). Each is typed in order
// before the expression and seen by it; one that can't be typed is left out (the expression then
// can't use its name) and its error is listed in preludeErrors.
export const inferType = (root, { builtins, aliases = {}, typeOfRef = () => null, allowFunction = false, expects = 'number', prelude = [] }) => {
    let nextId = 0;
    const fresh = (cls = null) => ({ k: 'var', id: (nextId += 1), ref: null, cls });
    // Pending `elem` constraints: the item of sequence s is e.
    let pending = [];

    const occurs = (v, t) => {
        t = prune(t);
        if (t === v) return true;
        if (t.k === 'list') return occurs(v, t.of);
        if (t.k === 'tuple') return t.items.some((item) => occurs(v, item));
        if (t.k === 'fn') return occurs(v, t.from) || occurs(v, t.to);
        if (t.k === 'record') return [...t.fields.values()].some((item) => occurs(v, item)) || Boolean(t.rest && occurs(v, t.rest));
        return false;
    };

    const mismatch = (expected, found, node) => {
        // One naming for both, so 'a means the same variable in each.
        const names = new Map();
        failAt('typeMismatch', node, { expected: formatType(expected, names, elemMap()), found: formatType(found, names, elemMap()), static: true });
    };

    const bindVar = (v, t, expected, found, node) => {
        if (t.k === 'var') {
            if (v.cls && t.cls) {
                const both = [...v.cls].filter((name) => t.cls.has(name));
                if (!both.length) mismatch(expected, found, node);
                t.cls = new Set(both);
            } else if (v.cls) t.cls = v.cls;
            v.ref = t;
            return;
        }
        if (v.cls && !v.cls.has(headOf(t))) mismatch(expected, found, node);
        if (occurs(v, t)) mismatch(expected, found, node);
        v.ref = t;
    };

    const unifyInner = (a, b, expected, found, node) => {
        a = prune(a);
        b = prune(b);
        if (a === b) return;
        if (a.k === 'var') return bindVar(a, b, expected, found, node);
        if (b.k === 'var') return bindVar(b, a, expected, found, node);
        if (a.k === 'con' && b.k === 'con' && a.name === b.name) return;
        if (a.k === 'list' && b.k === 'list') return unifyInner(a.of, b.of, expected, found, node);
        if (a.k === 'tuple' && b.k === 'tuple' && a.items.length === b.items.length) {
            a.items.forEach((item, i) => unifyInner(item, b.items[i], expected, found, node));
            return;
        }
        if (a.k === 'fn' && b.k === 'fn') {
            unifyInner(a.from, b.from, expected, found, node);
            unifyInner(a.to, b.to, expected, found, node);
            return;
        }
        if (a.k === 'record' && b.k === 'record') return unifyRecords(a, b, expected, found, node);
        mismatch(expected, found, node);
    };

    // Two struct types agree when their shared fields agree and each one's row variable can take
    // the fields only the other has. A field one side can't have is reported by name.
    const unifyRecords = (a, b, expected, found, node) => {
        if (a.name && b.name && a.name !== b.name) mismatch(expected, found, node);
        const fa = flatten(a);
        const fb = flatten(b);
        fa.fields.forEach((type, name) => {
            if (fb.fields.has(name)) unifyInner(type, fb.fields.get(name), expected, found, node);
        });
        const only = (x, y) => new Map([...x.fields].filter(([name]) => !y.fields.has(name)));
        const onlyA = only(fa, fb);
        const onlyB = only(fb, fa);
        const missing = (fields, other) => {
            const names = new Map();
            failAt('unknownField', node, { name: [...fields.keys()][0], found: formatType(recordOf(other.fields, other.rest), names, elemMap()), static: true });
        };
        if (onlyB.size && !fa.rest) missing(onlyB, fa);
        if (onlyA.size && !fb.rest) missing(onlyA, fb);
        if (fa.rest && fb.rest) {
            if (fa.rest === fb.rest) {
                if (onlyA.size || onlyB.size) mismatch(expected, found, node);
                return;
            }
            const rest = fresh();
            rest.row = true;
            bindRow(fa.rest, recordOf(onlyB, rest), expected, found, node);
            bindRow(fb.rest, recordOf(onlyA, rest), expected, found, node);
        } else if (fa.rest) bindRow(fa.rest, recordOf(onlyB, null), expected, found, node);
        else if (fb.rest) bindRow(fb.rest, recordOf(onlyA, null), expected, found, node);
    };

    const bindRow = (v, t, expected, found, node) => {
        if (occurs(v, t)) mismatch(expected, found, node);
        v.ref = t;
    };

    // An open struct type with these fields: any struct that has them, and maybe more.
    const openRecord = (fields) => {
        const rest = fresh();
        rest.row = true;
        return recordOf(fields, rest);
    };

    // Solves the elem constraints whose sequence is known by now.
    const solve = () => {
        let changed = true;
        while (changed) {
            changed = false;
            const still = [];
            for (const c of pending) {
                const s = prune(c.s);
                if (s.k === 'con' && s.name === 'string') {
                    unifyInner(TEXT, c.e, TEXT, c.e, c.node);
                    changed = true;
                } else if (s.k === 'list') {
                    unifyInner(s.of, c.e, s.of, c.e, c.node);
                    changed = true;
                } else still.push(c);
            }
            pending = still;
        }
    };

    /** Makes `found` (the type the expression at node has) fit `expected`. */
    const unify = (expected, found, node) => {
        unifyInner(expected, found, expected, found, node);
        solve();
    };

    const elemMap = () => new Map(pending.map((c) => [prune(c.e).id, c.s]).filter(([id]) => id !== undefined));

    const elemOf = (s, node) => {
        const e = fresh();
        pending.push({ s, e, node });
        solve();
        return e;
    };

    /* ----- schemes: let-polymorphism ----- */

    const freeVars = (t, out = new Set()) => {
        t = prune(t);
        if (t.k === 'var') out.add(t);
        else if (t.k === 'list') freeVars(t.of, out);
        else if (t.k === 'tuple') t.items.forEach((item) => freeVars(item, out));
        else if (t.k === 'fn') {
            freeVars(t.from, out);
            freeVars(t.to, out);
        } else if (t.k === 'record') {
            t.fields.forEach((item) => freeVars(item, out));
            if (t.rest) freeVars(t.rest, out);
        }
        return out;
    };

    const envFreeVars = (env) => {
        const out = new Set();
        env.forEach((scheme) => {
            const own = freeVars(scheme.type);
            own.forEach((v) => {
                if (!scheme.vars.has(v)) out.add(v);
            });
            scheme.constraints.forEach((c) => {
                [...freeVars(c.s), ...freeVars(c.e)].forEach((v) => {
                    if (!scheme.vars.has(v)) out.add(v);
                });
            });
        });
        return out;
    };

    const mono = (type) => ({ vars: new Set(), type, constraints: [] });

    const generalize = (env, type) => {
        const inEnv = envFreeVars(env);
        const vars = new Set([...freeVars(type)].filter((v) => !inEnv.has(v)));
        // Constraints that are only about the generalized variables go with the scheme.
        const mine = [];
        const rest = [];
        pending.forEach((c) => {
            const vs = [...freeVars(c.s), ...freeVars(c.e)];
            if (vs.length && vs.every((v) => vars.has(v))) mine.push(c);
            else rest.push(c);
        });
        // A constraint about the scheme's variables and the outside keeps them outside.
        rest.forEach((c) => [...freeVars(c.s), ...freeVars(c.e)].forEach((v) => vars.delete(v)));
        pending = rest;
        return { vars, type, constraints: mine };
    };

    const instantiate = (scheme, node) => {
        if (!scheme.vars.size) return scheme.type;
        const map = new Map();
        const copy = (t) => {
            t = prune(t);
            if (t.k === 'var') {
                if (!scheme.vars.has(t)) return t;
                if (!map.has(t)) {
                    const v = fresh(t.cls ? new Set(t.cls) : null);
                    if (t.row) v.row = true;
                    map.set(t, v);
                }
                return map.get(t);
            }
            if (t.k === 'record') return recordOf(new Map([...t.fields].map(([name, item]) => [name, copy(item)])), t.rest ? copy(t.rest) : null, t.name);
            if (t.k === 'list') return listOf(copy(t.of));
            if (t.k === 'tuple') return tupleOf(t.items.map(copy));
            if (t.k === 'fn') return fnOf(copy(t.from), copy(t.to));
            return t;
        };
        const type = copy(scheme.type);
        scheme.constraints.forEach((c) => pending.push({ s: copy(c.s), e: copy(c.e), node }));
        solve();
        return type;
    };

    /* ----- built-ins ----- */

    const builtinName = (name) => (builtins[name] ? name : aliases[name] && builtins[aliases[name]] ? aliases[name] : null);
    const formsCache = new Map();
    const formsOf = (name) => {
        if (!formsCache.has(name)) formsCache.set(name, builtins[name].types.map(parseTypeForm));
        return formsCache.get(name);
    };

    // A form with its variables made fresh, for n values (null when it can't take n).
    const formFor = (form, n) => {
        const fixed = form.params.length;
        if (form.repeat ? n < fixed : n !== fixed) return null;
        const vars = new Map();
        const make = (spec, own) => {
            switch (spec.k) {
                case 'var': {
                    const key = own && form.repeatOnly.has(spec.name) ? `${spec.name}#${own}` : spec.name;
                    if (!vars.has(key)) vars.set(key, fresh(form.classes[spec.name] ? new Set(form.classes[spec.name]) : null));
                    return vars.get(key);
                }
                case 'con':
                    return con(spec.name);
                case 'list':
                    return listOf(make(spec.of, own));
                case 'elem':
                    return elemOf(make(spec.of, own), root);
                case 'tuple':
                    return tupleOf(spec.items.map((item) => make(item, own)));
                default:
                    return fnOf(make(spec.from, own), make(spec.to, own));
            }
        };
        const params = form.params.map((p) => make(p, 0));
        for (let i = fixed; i < n; i += 1) params.push(make(form.repeat, i + 1));
        return { params, result: make(form.result, 0) };
    };

    // The type a built-in has when it is used as a value: its form with the fewest values.
    const builtinValueType = (name) => {
        const forms = formsOf(name);
        const smallest = forms.reduce((best, f) => (f.params.length < best.params.length ? f : best));
        const { params, result } = formFor(smallest, smallest.params.length);
        return curry(params, result);
    };

    const curry = (params, result) => (params.length ? params.reduceRight((to, from) => fnOf(from, to), result) : fnOf(UNIT, result));

    const builtinCall = (node, name, argNodes, env) => {
        const forms = formsOf(name);
        const n = argNodes.length;
        const form = forms.map((f) => formFor(f, n)).find(Boolean);
        if (form) {
            argNodes.forEach((arg, i) => unify(form.params[i], infer(arg, env), arg));
            return form.result;
        }
        const minimum = Math.min(...forms.map((f) => f.params.length));
        // No form takes n values, and n isn't a start on the shortest one either.
        if (n === 0 || n > minimum) failAt('wrongArgs', node, { name, expected: minimum, found: n });
        // Fewer values than it takes: a function waiting for the rest, from its shortest form.
        const smallest = forms.find((f) => f.params.length === minimum);
        const { params, result } = formFor(smallest, minimum);
        argNodes.forEach((arg, i) => unify(params[i], infer(arg, env), arg));
        return curry(params.slice(n), result);
    };

    /* ----- references ----- */

    const refType = (node) => {
        const spec = typeOfRef(node.source, node.output);
        // Widgets name their types number, text, boolean and date (an array for a tuple, an object
        // of field types for a struct).
        const base = (name) => {
            if (Array.isArray(name)) return tupleOf(name.map(base));
            if (name && typeof name === 'object') return recordOf(new Map(Object.entries(name).map(([field, type]) => [field, base(type)])));
            return name === 'number' ? NUMBER : name === 'text' ? TEXT : name === 'boolean' ? BOOLEAN : name === 'date' ? DATE : fresh();
        };
        if (!spec || !spec.type) return fresh();
        if (spec.type === 'list') return listOf(spec.item ? base(spec.item) : fresh());
        return base(spec.type);
    };

    /* ----- expressions ----- */

    // Gives a function one more value. extra: an earlier value of the same call already went in,
    // so a non-function here means the call gave too many values.
    const apply = (fnType, argNode, argType, node, extra = false) => {
        const f = prune(fnType);
        if (f.k === 'con' || f.k === 'list' || f.k === 'tuple' || f.k === 'record') {
            if (extra) failAt('wrongArgs', node, { name: node.callee.type === 'name' ? node.callee.name : 'function', found: node.args.length });
            failAt('notCallable', node.callee, { found: formatType(f), static: true });
        }
        // A known function checks the value against its parameter, so the error is at the value.
        if (f.k === 'fn') {
            unify(f.from, argType, argNode || node);
            return f.to;
        }
        const result = fresh();
        unify(fnOf(argType, result), f, argNode || node);
        return result;
    };

    const inferPattern = (pattern, targetEnv) => {
        if (pattern.kind === 'wild') return fresh();
        if (pattern.kind === 'unit') return UNIT;
        if (pattern.kind === 'name') {
            const t = fresh();
            targetEnv.set(pattern.name, mono(t));
            return t;
        }
        if (pattern.kind === 'record') return openRecord(new Map(pattern.fields.map((field) => [field.name, inferPattern(field.value, targetEnv)])));
        return tupleOf(pattern.items.map((item) => inferPattern(item, targetEnv)));
    };

    // The target must be a struct with this field, of type item. A target known not to be a
    // struct is a type mismatch; a struct without the field is reported by the field's name.
    const unifyField = (target, name, item, node) => {
        const t = prune(target);
        if (t.k !== 'var' && t.k !== 'record') {
            const names = new Map();
            failAt('unknownField', node, { name, found: formatType(t, names, elemMap()), static: true });
        }
        unify(openRecord(new Map([[name, item]])), t, node);
    };

    const infer = (node, env) => {
        switch (node.type) {
            case 'literal':
                return typeof node.value === 'number' ? NUMBER : typeof node.value === 'string' ? TEXT : BOOLEAN;
            case 'unit':
                return UNIT;
            case 'ref':
                return refType(node);
            case 'name': {
                if (env.has(node.name) && !node.builtin) return instantiate(env.get(node.name), node);
                const name = builtinName(node.name);
                if (name) return builtinValueType(name);
                return failAt('unknownName', node, { name: node.name });
            }
            case 'list': {
                const item = fresh();
                node.items.forEach((child) => unify(item, infer(child, env), child));
                return listOf(item);
            }
            case 'tuple':
                return tupleOf(node.items.map((child) => infer(child, env)));
            case 'record':
                return recordOf(new Map(node.fields.map((field) => [field.name, infer(field.value, env)])));
            case 'field': {
                const item = fresh();
                unifyField(infer(node.target, env), node.name, item, node);
                return item;
            }
            case 'lambda': {
                const inner = new Map(env);
                const params = node.params.map((param) => inferPattern(param, inner));
                return curry(params, infer(node.body, inner));
            }
            case 'let': {
                const inner = new Map(env);
                if (node.rec) {
                    const own = node.bindings.map((binding) => {
                        const t = fresh();
                        inner.set(binding.pattern.name, mono(t));
                        return t;
                    });
                    node.bindings.forEach((binding, i) => unify(own[i], infer(binding.value, inner), binding.value));
                    const outer = new Map(env);
                    node.bindings.forEach((binding, i) => inner.set(binding.pattern.name, generalize(outer, own[i])));
                } else {
                    // The value is typed outside the new name.
                    const patEnv = new Map();
                    node.bindings.forEach((binding) => {
                        const valType = infer(binding.value, env);
                        const patType = inferPattern(binding.pattern, patEnv);
                        unify(patType, valType, binding.value);
                    });
                    patEnv.forEach((scheme, name) => inner.set(name, generalize(env, prune(scheme.type))));
                }
                return infer(node.body, inner);
            }
            case 'if': {
                unify(BOOLEAN, infer(node.test, env), node.test);
                const result = infer(node.then, env);
                unify(result, infer(node.otherwise, env), node.otherwise);
                return result;
            }
            case 'call': {
                const { callee, args } = node;
                const name = callee.type === 'name' && (callee.builtin || !env.has(callee.name)) ? builtinName(callee.name) : null;
                if (name) return builtinCall(node, name, args, env);
                let t = infer(callee, env);
                args.forEach((arg, i) => {
                    t = apply(t, arg, infer(arg, env), node, i > 0);
                });
                return t;
            }
            case 'index': {
                // xs[i] takes a list, s.[i] a string; there is no char type, so a character is a string.
                const item = node.of === 'list' ? fresh() : TEXT;
                unify(node.of === 'list' ? listOf(item) : TEXT, infer(node.target, env), node.target);
                unify(NUMBER, infer(node.position, env), node.position);
                return item;
            }
            case 'unary': {
                const type = node.op === '!' ? BOOLEAN : NUMBER;
                unify(type, infer(node.operand, env), node.operand);
                return type;
            }
            case 'binary': {
                const side = (want, child) => unify(want, infer(child, env), child);
                if (node.op === '&&' || node.op === '||') {
                    side(BOOLEAN, node.left);
                    side(BOOLEAN, node.right);
                    return BOOLEAN;
                }
                // + adds two numbers, or joins two strings or two lists of one type.
                if (node.op === '+') {
                    const t = fresh(new Set(['number', 'string', 'list']));
                    side(t, node.left);
                    side(t, node.right);
                    return t;
                }
                // Comparisons take two values of any one type: 'a -> 'a -> bool.
                if (['==', '!=', '<', '<=', '>', '>='].includes(node.op)) {
                    const left = infer(node.left, env);
                    side(left, node.right);
                    return BOOLEAN;
                }
                side(NUMBER, node.left);
                side(NUMBER, node.right);
                return NUMBER;
            }
            default:
                return failAt('syntax', node);
        }
    };

    /* ----- a note's definitions ----- */

    const structs = new Map();
    const BASE_TYPES = { number: NUMBER, string: TEXT, bool: BOOLEAN, date: DATE, unit: UNIT };
    const typeFromNode = (n) => {
        if (n.k === 'list') return listOf(typeFromNode(n.of));
        if (n.k === 'tuple') return tupleOf(n.items.map(typeFromNode));
        if (n.k === 'fn') return fnOf(typeFromNode(n.from), typeFromNode(n.to));
        if (BASE_TYPES[n.name]) return BASE_TYPES[n.name];
        if (structs.has(n.name)) return structs.get(n.name);
        return failAt('unknownName', n, { name: n.name });
    };
    const preludeEnv = new Map();
    const preludeErrors = [];
    const preludeTypes = [];
    const accepted = [];
    prelude.forEach((item) => {
        try {
            if (item.kind === 'struct') {
                const fields = new Map(item.fields.map((field) => [field.name, typeFromNode(field.type)]));
                const named = recordOf(fields, null, item.name);
                structs.set(item.name, named);
                // The struct's name makes one from a struct with exactly its fields.
                preludeEnv.set(item.name, mono(fnOf(recordOf(fields, null), named)));
            } else if (item.rec) {
                const own = fresh();
                const inner = new Map(preludeEnv);
                inner.set(item.name, mono(own));
                unify(own, infer(item.binding.value, inner), item.binding.value);
                preludeEnv.set(item.name, generalize(preludeEnv, own));
            } else {
                preludeEnv.set(item.name, generalize(preludeEnv, infer(item.binding.value, preludeEnv)));
            }
            const scheme = preludeEnv.get(item.name);
            preludeTypes.push({ name: item.name, kind: item.kind, type: item.kind === 'struct' ? `(${[...structs.get(item.name).fields].map(([field, t]) => `${field} : ${formatType(t)}`).join(', ')})` : formatType(scheme.type, new Map(), elemMap()) });
            accepted.push(item);
        } catch (err) {
            if (!(err instanceof TypeFailure)) throw err;
            pending = [];
            preludeErrors.push({ name: item.name, error: err.error });
        }
    });

    try {
        const type = infer(root, preludeEnv);
        const holdsFn = (t) => {
            t = prune(t);
            return t.k === 'fn' || (t.k === 'list' && holdsFn(t.of)) || (t.k === 'tuple' && t.items.some(holdsFn)) || (t.k === 'record' && [...flatten(t).fields.values()].some(holdsFn));
        };
        // A field shows a value: an answer that is a function can't be shown.
        if (!allowFunction && holdsFn(type)) failAt('typeMismatch', root, { expected: expects, found: formatType(type), static: true });
        return { type, text: formatType(type, new Map(), elemMap()), accepted, preludeErrors, preludeTypes };
    } catch (err) {
        if (err instanceof TypeFailure) return { error: err.error, accepted, preludeErrors, preludeTypes };
        throw err;
    }
};

/* ---------- typed forms of built-ins ---------- */
// A built-in lists its forms as FireScript types, one per way of calling it:
//   'number -> ?' forms are fixed: 'number -> number -> number' takes exactly two values.
//   A parameter written `t*` may be given any number of times (at least zero): 'number -> number*'.
//     A variable used only in that parameter is new each time ('a -> 'b* -> text: every 'b differs).
//   `'s elem` is the item type of 's (text for text, 'a for 'a list).
//   ` where 's : text | list` limits a variable to those types.
//   `unit -> date` is given ().

const tokenizeType = (text) => {
    const tokens = [];
    const re = /\s*(->|'[a-z][a-z0-9]*|[a-z_]+|[()*|:,])/gy;
    let m;
    let at = 0;
    while (at < text.length && (m = re.exec(text))) {
        tokens.push(m[1]);
        at = re.lastIndex;
    }
    if (text.slice(at).trim()) throw new Error(`Unreadable type: ${text}`);
    return tokens;
};

export const parseTypeForm = (text) => {
    const [typePart, wherePart] = text.split(' where ');
    const tokens = tokenizeType(typePart);
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    const atom = () => {
        const token = next();
        let t;
        if (token === '(') {
            t = arrow();
            if (next() !== ')') throw new Error(`Expected ) in ${text}`);
        } else if (token.startsWith("'")) t = { k: 'var', name: token.slice(1) };
        else t = { k: 'con', name: token };
        while (peek() === 'list' || peek() === 'elem') t = { k: next(), of: t };
        return t;
    };
    const product = () => {
        const items = [atom()];
        while (peek() === '*' && tokens[pos + 1] && tokens[pos + 1] !== '->') {
            next();
            items.push(atom());
        }
        return items.length > 1 ? { k: 'tuple', items } : items[0];
    };
    const arrow = () => {
        const from = product();
        if (peek() !== '->') return from;
        next();
        return { k: 'fn', from, to: arrow() };
    };
    // The top level is a list of parameters: a -> b -> result, where a parameter may be starred.
    const params = [];
    let repeat = null;
    for (;;) {
        const t = product();
        const starred = peek() === '*';
        if (starred) next();
        if (peek() === '->') {
            next();
            if (starred) repeat = t;
            else params.push(t);
            continue;
        }
        if (pos !== tokens.length) throw new Error(`Unreadable type: ${text}`);
        const classes = {};
        (wherePart || '').split(',').filter((part) => part.trim()).forEach((part) => {
            const [name, kinds] = part.split(':');
            classes[name.trim().replace(/^'/, '')] = kinds.split('|').map((kind) => kind.trim());
        });
        const namesIn = (spec, out = new Set()) => {
            if (spec.k === 'var') out.add(spec.name);
            else if (spec.k === 'list' || spec.k === 'elem') namesIn(spec.of, out);
            else if (spec.k === 'tuple') spec.items.forEach((item) => namesIn(item, out));
            else if (spec.k === 'fn') {
                namesIn(spec.from, out);
                namesIn(spec.to, out);
            }
            return out;
        };
        const elsewhere = new Set();
        [...params, t].forEach((p) => namesIn(p, elsewhere));
        const repeatOnly = repeat ? new Set([...namesIn(repeat)].filter((name) => !elsewhere.has(name))) : new Set();
        return { params, repeat, result: t, classes, repeatOnly };
    }
};
