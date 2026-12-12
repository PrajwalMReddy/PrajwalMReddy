import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BUILTINS, highlightTokens } from './noteExpressions';
import { COLOR_INPUT, LINKABLE_INPUTS, WIDGET_OUTPUTS } from './noteLinks';

/**
 * The expressions reference: what can be written in a linked field, what each widget offers and
 * every built-in, laid out like the keyboard shortcuts dialog. Built from the same lists the
 * language runs on (BUILTINS, WIDGET_OUTPUTS, LINKABLE_INPUTS), so it can't fall behind them.
 */

// Which section each built-in sits in. scripts/test-expressions.mjs checks every built-in has one.
export const BUILTIN_GROUPS = {
    numbers: ['sum', 'avg', 'min', 'max', 'count', 'numbers', 'round', 'abs', 'floor', 'ceil', 'clamp', 'pow', 'sqrt', 'median', 'random', 'random_int'],
    lists: ['map', 'filter', 'fold_left', 'exists', 'for_all', 'sort', 'reverse', 'first', 'last', 'fst', 'snd', 'append', 'range', 'contains', 'length', 'pick', 'shuffle'],
    dates: ['today', 'date', 'year', 'month', 'day', 'weekday', 'add_days', 'add_months', 'days_between'],
    logic: ['not'],
    text: ['concat', 'join', 'upper', 'lower', 'capitalize', 'trim', 'split', 'replace', 'slice', 'starts_with', 'ends_with', 'find', 'repeat', 'text', 'number'],
};

const SYNTAX = [
    ['ref', '{Chapters}.done'],
    ['arithmetic', '{Pages}.value * 2 - 1'],
    ['compare', '{Exam}.days < 7'],
    ['cons', 'append ([1; 2] + [3]) 4'],
    ['floor', '{Pages}.value // 7'],
    ['logic', 'not ({A}.value > 1 && {B}.value > 1)'],
    ['ifThen', 'if {Chapters}.left == 0 then "Done" else "In progress"'],
    ['let', 'let left = {Chapters}.left in left * 2'],
    ['list', '[1; 2; 3]'],
    ['tuple', 'let (a, b) = (1, "x") in a'],
    ['text', '"Week " + text 3'],
    ['date', 'days_between (today ()) {Exam}.date'],
    ['lambda', 'let double x = x * 2 in map double [1; 2; 3]'],
    ['apply', 'map (fun x -> x * 10) [1; 2; 3]'],
    ['operator', 'fold_left (+) 0 [1; 2; 3]'],
    ['types', 'fun x -> x + 1'],
    ['rec', 'let rec fact n = if n <= 1 then 1 else n * fact (n - 1) in fact 5'],
    ['index', '{Chapters}.left_items[0]'],
    ['slice', 'slice {Chapters}.left_items 0 3'],
    ['comment', '(* hours a day *) {Hours}.value / 7'],
];

const TYPE_LABELS = {
    number: 'number',
    list: 'list',
    date: 'date',
    text: 'string',
    cell: 'number | string',
    header: 'string | number | list',
};

const Code = ({ children }) => (
    <code className="admin-exh-code">
        {highlightTokens(children).map((run, i) => (
            <span key={i} className={`is-${run.kind}`}>
                {run.text}
            </span>
        ))}
    </code>
);

const NoteExpressionsHelp = ({ t, onClose }) => {
    const closeRef = useRef(null);
    const dialogRef = useRef(null);
    const [query, setQuery] = useState('');

    useEffect(() => {
        const previous = document.activeElement;
        closeRef.current?.focus();
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                onClose();
                return;
            }
            // Keep Tab inside the dialog.
            if (event.key === 'Tab' && dialogRef.current) {
                const focusable = dialogRef.current.querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])');
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            if (previous && typeof previous.focus === 'function') previous.focus({ preventScroll: true });
        };
    }, [onClose]);

    const h = (key, params) => t(`admin.notesSection.expressionsHelp.${key}`, params);
    const widgetName = (type) => t(`admin.notesSection.blockTypes.${type}`);
    const typeName = (type) => TYPE_LABELS[type] || type;

    const sections = useMemo(() => {
        const outputs = [
            ...Object.entries(WIDGET_OUTPUTS).flatMap(([widget, list]) =>
                Object.entries(list).map(([name, spec]) => ({
                    key: `${widget}.${name}`,
                    widget: widgetName(widget),
                    code: `{${widgetName(widget)}}.${name}`,
                    type: spec.type,
                    text: h(`outputs.${widget}_${name}`),
                }))
            ),
            { key: 'table.column', widget: widgetName('table'), code: `{${widgetName('table')}}."${h('columnOutput')}"`, type: 'list', text: h('outputs.table_column') },
            { key: 'table.cell', widget: widgetName('table'), code: `{${widgetName('table')}}.B2`, type: 'text', text: h('outputs.table_cell') },
        ];
        const inputs = [
            ...Object.entries(LINKABLE_INPUTS).flatMap(([widget, list]) =>
                Object.entries(list).map(([name, spec]) => ({
                    key: `${widget}.${name}`,
                    widget: widgetName(widget),
                    field: t(`admin.notesSection.links.inputs.${name}`),
                    code: name,
                    type: spec.accepts === 'option' ? 'text' : spec.accepts,
                }))
            ),
            { key: 'table.cell', widget: widgetName('table'), field: t('admin.notesSection.links.cellField', { address: 'B2' }), code: 'B2', type: 'cell' },
            { key: 'table.header', widget: widgetName('table'), field: t('admin.notesSection.links.cellField', { address: 'B1' }), code: 'B1', type: 'header' },
            { key: '*.color', widget: h('anyWidget'), field: t('admin.notesSection.links.inputs.color'), code: 'color', type: COLOR_INPUT.accepts === 'option' ? 'text' : COLOR_INPUT.accepts },
        ];
        const functions = Object.entries(BUILTIN_GROUPS).map(([group, names]) => ({
            group,
            items: names.map((name) => ({ name, spec: BUILTINS[name], text: h(`builtins.${name}`) })),
        }));
        return { outputs, inputs, functions };
        // t changes with the language
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [t]);

    const needle = query.trim().toLowerCase();
    const matches = (...parts) => !needle || parts.some((part) => String(part ?? '').toLowerCase().includes(needle));

    const syntaxRows = SYNTAX.filter(([key, code]) => matches(code, h(`syntax.${key}`)));
    const outputRows = sections.outputs.filter((row) => matches(row.code, row.widget, row.text));
    const inputRows = sections.inputs.filter((row) => matches(row.code, row.widget, row.field));
    const functionGroups = sections.functions
        .map((group) => ({ ...group, items: group.items.filter((item) => matches(item.name, item.spec.signature, item.text)) }))
        .filter((group) => group.items.length);
    const nothing = !syntaxRows.length && !outputRows.length && !inputRows.length && !functionGroups.length;

    // Outside the Options bar, so its own styles (its uppercase label) don't reach in, but
    // inside .admin-page, where the admin theme styles dialogs.
    return createPortal(
        <div className="admin-shortcuts-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div ref={dialogRef} className="admin-shortcuts-dialog admin-exh" role="dialog" aria-modal="true" aria-labelledby="admin-exh-title">
                <header className="admin-shortcuts-header">
                    <h2 id="admin-exh-title">{h('title')}</h2>
                    <button ref={closeRef} type="button" className="admin-shortcuts-close" onClick={onClose} aria-label={h('close')}>
                        ✕
                    </button>
                </header>
                <div className="admin-exh-top">
                    <p className="admin-exh-intro">{h('intro')}</p>
                    <input
                        type="search"
                        className="admin-exh-filter"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={h('filter')}
                        aria-label={h('filter')}
                    />
                </div>
                <div className="admin-shortcuts-body admin-exh-body">
                    {nothing && <p className="admin-exh-empty">{h('noMatches')}</p>}
                    {syntaxRows.length > 0 && (
                        <section className="admin-shortcuts-group" aria-labelledby="admin-exh-syntax">
                            <h3 id="admin-exh-syntax">{h('sections.syntax')}</h3>
                            <dl>
                                {syntaxRows.map(([key, code]) => (
                                    <div className="admin-exh-row" key={key}>
                                        <dt><Code>{code}</Code></dt>
                                        <dd>{h(`syntax.${key}`)}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    )}
                    {outputRows.length > 0 && (
                        <section className="admin-shortcuts-group" aria-labelledby="admin-exh-outputs">
                            <h3 id="admin-exh-outputs">{h('sections.outputs')}</h3>
                            <dl>
                                {outputRows.map((row) => (
                                    <div className="admin-exh-row" key={row.key}>
                                        <dt>
                                            <Code>{row.code}</Code>
                                            <span className="admin-exh-type">{typeName(row.type)}</span>
                                        </dt>
                                        <dd>{row.text}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    )}
                    {inputRows.length > 0 && (
                        <section className="admin-shortcuts-group" aria-labelledby="admin-exh-inputs">
                            <h3 id="admin-exh-inputs">{h('sections.inputs')}</h3>
                            <dl>
                                {inputRows.map((row) => (
                                    <div className="admin-exh-row" key={row.key}>
                                        <dt>
                                            {row.widget} · {row.field}
                                        </dt>
                                        <dd>
                                            <span className="admin-exh-type">{typeName(row.type)}</span>
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    )}
                    {functionGroups.map((group) => (
                        <section key={group.group} className="admin-shortcuts-group" aria-labelledby={`admin-exh-${group.group}`}>
                            <h3 id={`admin-exh-${group.group}`}>{h(`sections.${group.group}`)}</h3>
                            <dl>
                                {group.items.map(({ name, spec, text }) => (
                                    <div className="admin-exh-row is-function" key={name}>
                                        <dt>
                                            {/* OCaml-style types, one line per form; written as types, not code, so not coloured. */}
                                            {spec.signature.split('\n').map((form) => (
                                                <code key={form} className="admin-exh-code">{form}</code>
                                            ))}
                                        </dt>
                                        <dd>
                                            <span>{text}</span>
                                            <span className="admin-exh-example">
                                                <Code>{spec.example}</Code>
                                                <span className="admin-exh-arrow" aria-hidden="true">→</span>
                                                <Code>{spec.result}</Code>
                                            </span>
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    ))}
                </div>
            </div>
        </div>,
        document.querySelector('.admin-page') || document.body
    );
};

export default NoteExpressionsHelp;
