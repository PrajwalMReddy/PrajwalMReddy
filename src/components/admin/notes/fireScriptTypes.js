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
 * The built-in structs (BUILTIN_STRUCTS: Milestone, Pin, …) are named structs every note has; a
 * widget output that gives a struct gives one of them.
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

// Unions with names of their own, used in the built-ins' signatures, widget types and annotations:
// Scalar is number | string. A note can name its own with `type Id = number | string`.
export const NAMED_UNIONS = {
    Scalar: ['number', 'string'],
    Sequence: ['string', 'list'],
    Ordered: ['number', 'string', 'date'],
};
// Enums every note has. Color is a widget's colour: a Colour link gives one of these.
export const BUILTIN_ENUMS = { Color: ['DEFAULT', 'RED', 'AMBER', 'GREEN', 'BLUE', 'VIOLET'] };
// Structs every note has: the shapes widgets give and take, each with its fields in order. Each
// name is a type, (m : Milestone), and makes one, Milestone (date = d, title = "Draft", …), as a
// note's own struct does.
export const BUILTIN_STRUCTS = {
    Task: { text: 'string', done: 'bool' },
    Progress: { done: 'number', total: 'number', percent: 'number' },
    HabitDay: { date: 'date', done: 'bool', note: 'string' },
    Session: { date: 'date', minutes: 'number', note: 'string' },
    LoggedDay: { date: 'date', minutes: 'number' },
    TimeOfDay: { hour: 'number', minute: 'number' },
    TimeLeft: { days: 'number', hours: 'number', minutes: 'number', seconds: 'number' },
    ClockTime: { label: 'string', city: 'string', hour: 'number', minute: 'number', date: 'date' },
    Pin: { label: 'string', latitude: 'number', longitude: 'number', url: 'string' },
    Axes: { x: 'string', y: 'string' },
    Point: { label: 'string', value: 'number' },
    Card: { front: 'string', back: 'string' },
    Milestone: { date: 'date', title: 'string', description: 'string', status: 'string' },
};
// A union written with its name when it has one: number | string is Scalar.
export const unionName = (kinds) => {
    const set = [...kinds];
    const found = Object.entries(NAMED_UNIONS).find(([, members]) => members.length === set.length && members.every((m) => set.includes(m)));
    return found ? found[0] : set.join(' | ');
};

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
// variable still standing for the rest (null when it has no more), and its name if it turned out
// to be a named struct: an open (done : bool, ..) given a HabitDay is one.
const flatten = (t) => {
    const fields = new Map();
    let rest = t.rest;
    let name = t.name || null;
    t.fields.forEach((type, field) => fields.set(field, type));
    for (;;) {
        const r = rest && prune(rest);
        if (r && r.k === 'record') {
            r.fields.forEach((type, field) => fields.set(field, type));
            name = name || r.name || null;
            rest = r.rest;
        } else return { fields, rest: r || null, name };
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
    if (top.k === 'var' && top.cls) return unionName(top.cls);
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
            const { fields, rest, name } = flatten(t);
            if (name) return name;
            const parts = [...fields].map(([field, type]) => `${field} : ${write(type, 'top')}`);
            if (rest) parts.push('..');
            return `(${parts.join(', ')})`;
        }
        const text = `${write(t.from, 'arrowLeft')} -> ${write(t.to, 'top')}`;
        return mode === 'arrowLeft' ? `(${text})` : text;
    };
    const text = write(type, 'top');
    if (!limited.length) return text;
    return `${text} where ${limited.map((v) => `${name(v)} : ${unionName(v.cls)}`).join(', ')}`;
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
    // While an overload is tried, every change to a variable is noted, so a failed try can be undone.
    let trail = null;
    const setVar = (v, key, value) => {
        if (trail) {
            const old = v[key];
            trail.push(() => {
                v[key] = old;
            });
        }
        v[key] = value;
    };
    // Runs attempt; if it fails with a type error, everything it bound is undone and null is returned.
    const attempt = (fn) => {
        const outer = trail;
        const saved = pending.slice();
        trail = [];
        const mine = trail;
        try {
            const result = fn();
            trail = outer;
            if (outer) outer.push(...mine);
            return { result };
        } catch (err) {
            trail = outer;
            if (!(err instanceof TypeFailure)) throw err;
            mine.reverse().forEach((undo) => undo());
            pending = saved;
            return null;
        }
    };
    // Pending `elem` constraints: the item of sequence s is e.
    let pending = [];
    // Each struct literal and its type, so one that turns out to be a named struct is made as one.
    const literals = [];
    const nameLiterals = () => literals.forEach(({ node, t }) => {
        if (t.name) node.structName = t.name;
        else delete node.structName;
    });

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
                setVar(t, 'cls', new Set(both));
            } else if (v.cls) setVar(t, 'cls', v.cls);
            setVar(v, 'ref', t);
            return;
        }
        if (v.cls && !v.cls.has(headOf(t))) mismatch(expected, found, node);
        if (occurs(v, t)) mismatch(expected, found, node);
        setVar(v, 'ref', t);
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
        const fa = flatten(a);
        const fb = flatten(b);
        if (fa.name && fb.name && fa.name !== fb.name) mismatch(expected, found, node);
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
            bindRow(fa.rest, recordOf(onlyB, rest, fb.name), expected, found, node);
            bindRow(fb.rest, recordOf(onlyA, rest, fa.name), expected, found, node);
        } else if (fa.rest) bindRow(fa.rest, recordOf(onlyB, null, fb.name), expected, found, node);
        else if (fb.rest) bindRow(fb.rest, recordOf(onlyA, null, fa.name), expected, found, node);
        // A struct literal used where a named struct goes is one: (front = "a", back = "b") beside
        // a Card is a Card, so it is written and made as one.
        if (fa.name && !b.name && !b.rest && b.literal) setVar(b, 'name', fa.name);
        if (fb.name && !a.name && !a.rest && a.literal) setVar(a, 'name', fb.name);
    };

    const bindRow = (v, t, expected, found, node) => {
        if (occurs(v, t)) mismatch(expected, found, node);
        setVar(v, 'ref', t);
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
        const schemes = [];
        env.forEach((entry) => (entry.overloads ? entry.overloads.forEach((o) => schemes.push(o.scheme)) : schemes.push(entry)));
        schemes.forEach((scheme) => {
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

    // argTypes, when given, are the values' types worked out already (an overloaded call).
    const builtinCall = (node, name, argNodes, env, argTypes = null) => {
        const forms = formsOf(name);
        const n = argNodes.length;
        const typeAt = (i) => (argTypes ? argTypes[i] : infer(argNodes[i], env));
        const form = forms.map((f) => formFor(f, n)).find(Boolean);
        if (form) {
            argNodes.forEach((arg, i) => unify(form.params[i], typeAt(i), arg));
            return form.result;
        }
        const minimum = Math.min(...forms.map((f) => f.params.length));
        // No form takes n values, and n isn't a start on the shortest one either.
        if (n === 0 || n > minimum) failAt('wrongArgs', node, { name, expected: minimum, found: n });
        // Fewer values than it takes: a function waiting for the rest, from its shortest form.
        const smallest = forms.find((f) => f.params.length === minimum);
        const { params, result } = formFor(smallest, minimum);
        argNodes.forEach((arg, i) => unify(params[i], typeAt(i), arg));
        return curry(params.slice(n), result);
    };

    /* ----- overloads ----- */
    // A name a note's definitions give more than one function is an overload set in the
    // environment: { overloads: [{ scheme, arity, index }] }. A call picks, in order, the first
    // overload that takes that many values and fits their types, then one that takes more (and
    // waits for the rest). The pick is written on the name (node.overload, its index), which is
    // what the evaluator calls. A built-in's name is never a definition's, so never overloaded.
    const isOverloads = (entry) => Boolean(entry && entry.overloads);

    const overloadedCall = (node, entry, env) => {
        const { callee, args } = node;
        const argTypes = args.map((arg) => infer(arg, env));
        const n = args.length;
        const tryOverload = (o) => {
            let t = instantiate(o.scheme, callee);
            args.forEach((arg, i) => {
                t = apply(t, arg, argTypes[i], node, i > 0);
            });
            return t;
        };
        const candidates = [
            ...entry.overloads.filter((o) => o.arity === n),
            ...entry.overloads.filter((o) => o.arity > n),
        ].map((o) => ({ index: o.index, run: () => tryOverload(o) }));
        for (const candidate of candidates) {
            const tried = attempt(candidate.run);
            if (tried) {
                callee.overload = candidate.index;
                return tried.result;
            }
        }
        // None fits: the error is the closest one's (the first that takes that many values).
        const closest = candidates[0] || { index: entry.overloads[0].index, run: () => tryOverload(entry.overloads[0]) };
        callee.overload = closest.index;
        return closest.run();
    };

    // An overloaded name used as a value, not called: only one function can stand for it.
    const overloadedValue = (node, entry) => {
        if (entry.overloads.length === 1) {
            node.overload = entry.overloads[0].index;
            return instantiate(entry.overloads[0].scheme, node);
        }
        return failAt('ambiguous', node, { name: node.name, static: true });
    };

    /* ----- references ----- */

    const refType = (node) => {
        const spec = typeOfRef(node.source, node.output);
        // Widgets name their types number, text, boolean and date (an array for a tuple, an object
        // of field types for a struct).
        const base = (name) => {
            if (Array.isArray(name)) return tupleOf(name.map(base));
            if (name && typeof name === 'object') return recordOf(new Map(Object.entries(name).map(([field, type]) => [field, base(type)])));
            if (BUILTIN_ENUMS[name]) return con(name);
            if (BUILTIN_STRUCTS[name]) return structs.get(name);
            return name === 'number' ? NUMBER : name === 'text' || name === 'string' ? TEXT : name === 'boolean' || name === 'bool' ? BOOLEAN : name === 'date' ? DATE : fresh();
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
        // (x : number): the parameter has that type.
        const own = () => (pattern.annotation ? typeFromNode(pattern.annotation) : fresh());
        if (pattern.kind === 'wild') return own();
        if (pattern.kind === 'unit') return UNIT;
        if (pattern.kind === 'name') {
            const t = own();
            targetEnv.set(pattern.name, mono(t));
            return t;
        }
        if (pattern.kind === 'record') return openRecord(new Map(pattern.fields.map((field) => [field.name, inferPattern(field.value, targetEnv)])));
        // A match's patterns: a value, an enum's constant, a list.
        if (pattern.kind === 'literal') return typeof pattern.value === 'number' ? NUMBER : typeof pattern.value === 'string' ? TEXT : BOOLEAN;
        if (pattern.kind === 'enum') {
            if (!enums.has(pattern.type)) return failAt('unknownName', pattern, { name: pattern.type });
            if (!enums.get(pattern.type).includes(pattern.name)) return failAt('unknownField', pattern, { name: pattern.name, found: pattern.type, static: true });
            return con(pattern.type);
        }
        if (pattern.kind === 'list') {
            const item = fresh();
            pattern.items.forEach((sub) => unify(item, inferPattern(sub, targetEnv), sub));
            if (pattern.rest) unify(listOf(item), inferPattern(pattern.rest, targetEnv), pattern.rest);
            return listOf(item);
        }
        return tupleOf(pattern.items.map((item) => inferPattern(item, targetEnv)));
    };

    // The target must be a struct with this field, of type item. A target known not to be a
    // struct is a type mismatch; a struct without the field is reported by the field's name.
    const unifyField = (target, name, item, node) => {
        const t = prune(target);
        // An enum's value has its constant's name and its place in the declaration, as in Java.
        if (t.k === 'con' && enums.has(t.name)) {
            if (name === 'name') return unify(TEXT, item, node);
            if (name === 'ordinal') return unify(NUMBER, item, node);
            return failAt('unknownField', node, { name, found: t.name, static: true });
        }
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
                if (env.has(node.name) && !node.builtin) {
                    const entry = env.get(node.name);
                    return isOverloads(entry) ? overloadedValue(node, entry) : instantiate(entry, node);
                }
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
            case 'record': {
                const t = recordOf(new Map(node.fields.map((field) => [field.name, infer(field.value, env)])));
                t.literal = true;
                literals.push({ node, t });
                return t;
            }
            case 'field': {
                // Priority.LOW is a constant of the enum Priority, and Priority.values all of them.
                const target = node.target;
                if (target.type === 'name' && !target.builtin && !env.has(target.name) && enums.has(target.name)) {
                    const constants = enums.get(target.name);
                    if (node.name === 'values') return listOf(con(target.name));
                    if (constants.includes(node.name)) return con(target.name);
                    return failAt('unknownField', node, { name: node.name, found: target.name, static: true });
                }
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
            case 'match': {
                // Every pattern takes the subject's type; every result has one type.
                const subject = infer(node.subject, env);
                const result = fresh();
                node.cases.forEach(({ pattern, guard, body }) => {
                    const patEnv = new Map();
                    unify(subject, inferPattern(pattern, patEnv), pattern);
                    const inner = new Map(env);
                    patEnv.forEach((scheme, name) => inner.set(name, scheme));
                    if (guard) unify(BOOLEAN, infer(guard, inner), guard);
                    unify(result, infer(body, inner), body);
                });
                return result;
            }
            case 'if': {
                unify(BOOLEAN, infer(node.test, env), node.test);
                const result = infer(node.then, env);
                unify(result, infer(node.otherwise, env), node.otherwise);
                return result;
            }
            case 'call': {
                const { callee, args } = node;
                if (callee.type === 'name' && !callee.builtin && isOverloads(env.get(callee.name))) return overloadedCall(node, env.get(callee.name), env);
                const name = callee.type === 'name' && (callee.builtin || !env.has(callee.name)) ? builtinName(callee.name) : null;
                if (name) return builtinCall(node, name, args, env);
                let t = infer(callee, env);
                args.forEach((arg, i) => {
                    t = apply(t, arg, infer(arg, env), node, i > 0);
                });
                return t;
            }
            case 'index': {
                // xs[i] takes a list or a string; there is no char type, so a character is a string.
                const seq = fresh(new Set(['string', 'list']));
                unify(seq, infer(node.target, env), node.target);
                unify(NUMBER, infer(node.position, env), node.position);
                return elemOf(seq, node);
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
    const enums = new Map(Object.entries(BUILTIN_ENUMS)); // name → its constants, in order
    const aliases_ = new Map(); // a type's own name (type Id = number | string) → its type node
    const BASE_TYPES = { number: NUMBER, string: TEXT, bool: BOOLEAN, date: DATE, unit: UNIT };
    // The heads a union may hold: number | string, string | list, an enum's name.
    const unionHeads = (n) => {
        if (n.k === 'union') return n.members.flatMap(unionHeads);
        if (n.k === 'name' && (BASE_TYPES[n.name] || n.name === 'list' || enums.has(n.name))) return [n.name];
        if (n.k === 'name' && NAMED_UNIONS[n.name]) return NAMED_UNIONS[n.name];
        if (n.k === 'name' && aliases_.has(n.name)) return unionHeads(aliases_.get(n.name));
        if (n.k === 'list') return ['list'];
        return failAt('typeMismatch', n, { expected: 'number | string | bool | date | unit | list', found: n.name || n.k, static: true });
    };
    // A written type as a type. A union is a new variable limited to its members each time it is
    // written, so two parameters of type Scalar may be a number and a string.
    function typeFromNode(n) {
        if (n.k === 'list') return listOf(typeFromNode(n.of));
        if (n.k === 'tuple') return tupleOf(n.items.map(typeFromNode));
        if (n.k === 'fn') return fnOf(typeFromNode(n.from), typeFromNode(n.to));
        if (n.k === 'union') return fresh(new Set(unionHeads(n)));
        if (BASE_TYPES[n.name]) return BASE_TYPES[n.name];
        if (NAMED_UNIONS[n.name]) return fresh(new Set(NAMED_UNIONS[n.name]));
        if (enums.has(n.name)) return con(n.name);
        if (aliases_.has(n.name)) return typeFromNode(aliases_.get(n.name));
        if (structs.has(n.name)) {
            // A struct with a union field is copied, each use with its own variables.
            const named = structs.get(n.name);
            return instantiate({ vars: freeVars(named), type: named, constraints: [] }, n);
        }
        return failAt('unknownName', n, { name: n.name });
    }
    const preludeEnv = new Map();
    // The built-in structs come first, as if every note declared them.
    Object.entries(BUILTIN_STRUCTS).forEach(([name, shape]) => {
        const fields = new Map(Object.entries(shape).map(([field, type]) => [field, BASE_TYPES[type]]));
        structs.set(name, recordOf(fields, null, name));
        preludeEnv.set(name, generalize(preludeEnv, fnOf(recordOf(fields, null), structs.get(name))));
    });
    const preludeErrors = [];
    const preludeTypes = [];
    const accepted = [];
    const arityOf = (value) => (value.type === 'lambda' ? value.params.length : 0);
    // Adds a function to the overload set of its name, after checking it can be told apart from
    // the ones already there: two that take as many values must differ in a parameter's type.
    let overloadCount = 0;
    const addOverload = (item, scheme) => {
        const arity = arityOf(item.binding.value);
        const earlier = preludeEnv.get(item.name);
        const set = { overloads: isOverloads(earlier) ? [...earlier.overloads] : [earlier.overload] };
        const paramsOf = (s, count) => {
            let t = instantiate(s, item.binding.value);
            const out = [];
            for (let i = 0; i < count; i += 1) {
                t = prune(t);
                if (t.k !== 'fn') break;
                out.push(t.from);
                t = t.to;
            }
            return out;
        };
        set.overloads.forEach((o) => {
            if (o.arity !== arity) return;
            const mine = paramsOf(scheme, arity);
            const theirs = paramsOf(o.scheme, arity);
            const same = attempt(() => mine.forEach((t, i) => unify(t, theirs[i], item.binding.value)));
            if (same) failAt('ambiguous', item.binding.pattern, { name: item.name, static: true });
        });
        set.overloads.push({ scheme, arity, index: item.overloadIndex });
        return set;
    };
    prelude.forEach((item) => {
        try {
            if (item.kind === 'struct') {
                const fields = new Map(item.fields.map((field) => [field.name, typeFromNode(field.type)]));
                const named = recordOf(fields, null, item.name);
                structs.set(item.name, named);
                // The struct's name makes one from a struct with exactly its fields.
                preludeEnv.set(item.name, generalize(preludeEnv, fnOf(recordOf(fields, null), named)));
            } else if (item.kind === 'enum') {
                enums.set(item.name, item.constants);
            } else if (item.kind === 'type') {
                // Checked once here, so a mistake shows at the declaration.
                typeFromNode(item.type);
                aliases_.set(item.name, item.type);
            } else {
                const earlier = preludeEnv.get(item.name);
                // A function whose name another function has taken is an overload.
                const overloads = item.binding.value.type === 'lambda' && Boolean(earlier && (isOverloads(earlier) || earlier.overload));
                if (overloads) item.overloadIndex = (overloadCount += 1);
                let scheme;
                if (item.rec) {
                    const own = fresh();
                    const inner = new Map(preludeEnv);
                    if (overloads) {
                        // Inside its own body the name is the set so far and this function.
                        const so = isOverloads(earlier) ? earlier.overloads : [earlier.overload];
                        inner.set(item.name, { overloads: [...so, { scheme: mono(own), arity: arityOf(item.binding.value), index: item.overloadIndex }] });
                    } else inner.set(item.name, mono(own));
                    unify(own, infer(item.binding.value, inner), item.binding.value);
                    scheme = generalize(preludeEnv, own);
                } else {
                    scheme = generalize(preludeEnv, infer(item.binding.value, preludeEnv));
                }
                if (overloads) preludeEnv.set(item.name, addOverload(item, scheme));
                else {
                    // A lone function keeps note of itself, so a later one of its name can join it.
                    if (item.binding.value.type === 'lambda') {
                        item.overloadIndex = (overloadCount += 1);
                        scheme.overload = { scheme, arity: arityOf(item.binding.value), index: item.overloadIndex };
                    }
                    preludeEnv.set(item.name, scheme);
                }
            }
            const typeText = () => {
                if (item.kind === 'struct') return `(${[...structs.get(item.name).fields].map(([field, t]) => `${field} : ${formatType(t)}`).join(', ')})`;
                if (item.kind === 'enum') return `{ ${item.constants.join(', ')} }`;
                if (item.kind === 'type') return formatType(typeFromNode(item.type));
                const entry = preludeEnv.get(item.name);
                const scheme = isOverloads(entry) ? entry.overloads[entry.overloads.length - 1].scheme : entry;
                return formatType(scheme.type, new Map(), elemMap());
            };
            preludeTypes.push({ name: item.name, kind: item.kind, type: typeText() });
            accepted.push(item);
        } catch (err) {
            if (!(err instanceof TypeFailure)) throw err;
            pending = [];
            preludeErrors.push({ name: item.name, error: err.error });
        }
    });

    try {
        const type = infer(root, preludeEnv);
        nameLiterals();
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
            classes[name.trim().replace(/^'/, '')] = kinds.split('|').flatMap((kind) => NAMED_UNIONS[kind.trim()] || [kind.trim()]);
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
