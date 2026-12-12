/**
 * Static types for the expression language, the way OCaml does it: Hindley–Milner type inference
 * with let-polymorphism, run after parsing and before anything is worked out. An expression
 * that can't be typed is rejected with a type mismatch at the place the types disagree, even in
 * a branch that would never run.
 *
 * Types:
 *   number, text, boolean, date, unit         { k: 'con', name }
 *   t list                                    { k: 'list', of }
 *   a -> b                                    { k: 'fn', from, to }   (curried: a -> b -> c)
 *   'a                                        { k: 'var', id, ref, cls }
 *
 * Unlike OCaml, a few built-ins and operators take more than one type (length takes text or a
 * list; < takes numbers or dates). They are typed with a class on a type variable: 'a can only
 * become one of the types listed (text | list). Positions and contains also relate a sequence to
 * its items: the item of a text is text, the item of a 'a list is 'a. That is an `elem`
 * constraint, solved once the sequence's type is known.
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
const TEXT = con('text');
const BOOLEAN = con('boolean');
const DATE = con('date');
const UNIT = con('unit');
const listOf = (of) => ({ k: 'list', of });
const fnOf = (from, to) => ({ k: 'fn', from, to });

const prune = (t) => {
    while (t.k === 'var' && t.ref) t = t.ref;
    return t;
};

// The head of a type, as a class lists it: number, text, boolean, date, unit, list or fn.
const headOf = (t) => (t.k === 'con' ? t.name : t.k);

/**
 * Writes a type the OCaml way: 'a list -> ('a -> 'b) -> 'b list. A limited variable is named and
 * its types follow in a where clause ('a -> number -> 'a where 'a : text | list); on its own it is
 * just its types (text | list). elems maps a variable to the sequence it is the item of, written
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
    const write = (t, inArrowLeft) => {
        t = prune(t);
        if (t.k === 'con') return t.name;
        if (t.k === 'var') {
            if (elems.has(t.id)) {
                const seq = prune(elems.get(t.id));
                const seqText = write(seq, true);
                return `${seq.k === 'fn' ? `(${seqText})` : seqText} elem`;
            }
            if (t.cls && !limited.includes(t)) limited.push(t);
            return name(t);
        }
        if (t.k === 'list') {
            const inner = prune(t.of);
            const innerText = write(inner, true);
            return `${inner.k === 'fn' ? `(${innerText})` : innerText} list`;
        }
        const text = `${write(t.from, true)} -> ${write(t.to, false)}`;
        return inArrowLeft ? `(${text})` : text;
    };
    const text = write(type, false);
    if (!limited.length) return text;
    return `${text} where ${limited.map((v) => `${name(v)} : ${[...v.cls].join(' | ')}`).join(', ')}`;
};

/* ---------- the checker ---------- */

/**
 * Infers the type of a parsed expression. Returns { type } or { error }.
 * builtins[name].types lists the built-in's typed forms (see parseTypeForm); aliases maps other
 * names to built-ins; typeOfRef(source, output) gives { type, item } for a widget output or null.
 */
export const inferType = (root, { builtins, aliases = {}, typeOfRef = () => null, allowFunction = false }) => {
    let nextId = 0;
    const fresh = (cls = null) => ({ k: 'var', id: (nextId += 1), ref: null, cls });
    // Pending `elem` constraints: the item of sequence s is e.
    let pending = [];

    const occurs = (v, t) => {
        t = prune(t);
        if (t === v) return true;
        if (t.k === 'list') return occurs(v, t.of);
        if (t.k === 'fn') return occurs(v, t.from) || occurs(v, t.to);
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
        if (a.k === 'fn' && b.k === 'fn') {
            unifyInner(a.from, b.from, expected, found, node);
            unifyInner(a.to, b.to, expected, found, node);
            return;
        }
        mismatch(expected, found, node);
    };

    // Solves the elem constraints whose sequence is known by now.
    const solve = () => {
        let changed = true;
        while (changed) {
            changed = false;
            const still = [];
            for (const c of pending) {
                const s = prune(c.s);
                if (s.k === 'con' && s.name === 'text') {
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
        else if (t.k === 'fn') {
            freeVars(t.from, out);
            freeVars(t.to, out);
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
                if (!map.has(t)) map.set(t, fresh(t.cls ? new Set(t.cls) : null));
                return map.get(t);
            }
            if (t.k === 'list') return listOf(copy(t.of));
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
        const base = (name) => (name === 'number' ? NUMBER : name === 'text' ? TEXT : name === 'boolean' ? BOOLEAN : name === 'date' ? DATE : fresh());
        if (!spec || !spec.type) return fresh();
        if (spec.type === 'list') return listOf(spec.item ? base(spec.item) : fresh());
        return base(spec.type);
    };

    /* ----- expressions ----- */

    // Gives a function one more value. extra: an earlier value of the same call already went in,
    // so a non-function here means the call gave too many values.
    const apply = (fnType, argNode, argType, node, extra = false) => {
        const f = prune(fnType);
        if (f.k === 'con' || f.k === 'list') {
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

    const infer = (node, env) => {
        switch (node.type) {
            case 'literal':
                return typeof node.value === 'number' ? NUMBER : typeof node.value === 'string' ? TEXT : BOOLEAN;
            case 'ref':
                return refType(node);
            case 'name': {
                if (env.has(node.name)) return instantiate(env.get(node.name), node);
                const name = builtinName(node.name);
                if (name) return builtinValueType(name);
                return failAt('unknownName', node, { name: node.name });
            }
            case 'list': {
                const item = fresh();
                node.items.forEach((child) => unify(item, infer(child, env), child));
                return listOf(item);
            }
            case 'lambda': {
                const inner = new Map(env);
                const params = node.params.map((param) => {
                    const t = fresh();
                    inner.set(param, mono(t));
                    return t;
                });
                return curry(params, infer(node.body, inner));
            }
            case 'let': {
                const inner = new Map(env);
                if (node.rec) {
                    const own = node.bindings.map((binding) => {
                        const t = fresh();
                        inner.set(binding.name, mono(t));
                        return t;
                    });
                    node.bindings.forEach((binding, i) => unify(own[i], infer(binding.value, inner), binding.value));
                    const outer = new Map(env);
                    node.bindings.forEach((binding, i) => inner.set(binding.name, generalize(outer, own[i])));
                } else {
                    // let … and …: every value is typed outside the new names, as in OCaml.
                    const types = node.bindings.map((binding) => infer(binding.value, env));
                    types.forEach((t, i) => inner.set(node.bindings[i].name, generalize(env, t)));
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
                const name = callee.type === 'name' && !env.has(callee.name) ? builtinName(callee.name) : null;
                if (name) return builtinCall(node, name, args, env);
                let t = infer(callee, env);
                if (!args.length) return apply(t, null, UNIT, node);
                args.forEach((arg, i) => {
                    t = apply(t, arg, infer(arg, env), node, i > 0);
                });
                return t;
            }
            case 'index': {
                const seq = fresh(new Set(['text', 'list']));
                unify(seq, infer(node.target, env), node.target);
                unify(NUMBER, infer(node.position, env), node.position);
                return elemOf(seq, node);
            }
            case 'slice': {
                // xs[from:to:step] is a part of the same list or text.
                const seq = fresh(new Set(['text', 'list']));
                unify(seq, infer(node.target, env), node.target);
                [node.from, node.until, node.step].forEach((part) => part && unify(NUMBER, infer(part, env), part));
                return seq;
            }
            case 'unary': {
                const want = node.op === 'not' ? BOOLEAN : NUMBER;
                unify(want, infer(node.operand, env), node.operand);
                return want;
            }
            case 'binary': {
                if (node.op === '&&' || node.op === '||') {
                    unify(BOOLEAN, infer(node.left, env), node.left);
                    unify(BOOLEAN, infer(node.right, env), node.right);
                    return BOOLEAN;
                }
                if (node.op === '^') {
                    unify(TEXT, infer(node.left, env), node.left);
                    unify(TEXT, infer(node.right, env), node.right);
                    return TEXT;
                }
                if (node.op === '=' || node.op === '<>') {
                    const left = infer(node.left, env);
                    unify(left, infer(node.right, env), node.right);
                    return BOOLEAN;
                }
                if (['<', '<=', '>', '>='].includes(node.op)) {
                    const side = fresh(new Set(['number', 'date']));
                    unify(side, infer(node.left, env), node.left);
                    unify(side, infer(node.right, env), node.right);
                    return BOOLEAN;
                }
                unify(NUMBER, infer(node.left, env), node.left);
                unify(NUMBER, infer(node.right, env), node.right);
                return NUMBER;
            }
            default:
                return failAt('syntax', node);
        }
    };

    try {
        const type = infer(root, new Map());
        const holdsFn = (t) => {
            t = prune(t);
            return t.k === 'fn' || (t.k === 'list' && holdsFn(t.of));
        };
        // A field shows a value: an answer that is a function can't be shown.
        if (!allowFunction && holdsFn(type)) failAt('typeMismatch', root, { expected: 'number', found: formatType(type), static: true });
        return { type, text: formatType(type, new Map(), elemMap()) };
    } catch (err) {
        if (err instanceof TypeFailure) return { error: err.error };
        throw err;
    }
};

/* ---------- typed forms of built-ins ---------- */
// A built-in lists its forms as OCaml types, one per way of calling it:
//   'number -> ?' forms are fixed: 'number -> number -> number' takes exactly two values.
//   A parameter written `t*` may be given any number of times (at least zero): 'number -> number*'.
//     A variable used only in that parameter is new each time ('a -> 'b* -> text: every 'b differs).
//   `'s elem` is the item type of 's (text for text, 'a for 'a list).
//   ` where 's : text | list` limits a variable to those types.
//   `unit -> date` takes no values.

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
    const arrow = () => {
        const from = atom();
        if (peek() !== '->') return from;
        next();
        return { k: 'fn', from, to: arrow() };
    };
    // The top level is a list of parameters: a -> b -> result, where a parameter may be starred.
    const params = [];
    let repeat = null;
    for (;;) {
        const t = atom();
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
            else if (spec.k === 'fn') {
                namesIn(spec.from, out);
                namesIn(spec.to, out);
            }
            return out;
        };
        const elsewhere = new Set();
        [...params, t].forEach((p) => namesIn(p, elsewhere));
        const repeatOnly = repeat ? new Set([...namesIn(repeat)].filter((name) => !elsewhere.has(name))) : new Set();
        // unit -> t takes no values.
        const fixed = params.length === 1 && params[0].k === 'con' && params[0].name === 'unit' ? [] : params;
        return { params: fixed, repeat, result: t, classes, repeatOnly };
    }
};
