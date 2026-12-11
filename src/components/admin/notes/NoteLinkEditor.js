import React from 'react';
import ReactDOM from 'react-dom';
import { BUILTINS, BUILTIN_ALIASES, formatValue, highlightTokens } from './noteExpressions';
import {
    COLOR_OPTIONS,
    STATUS_OPTIONS,
    displayRef,
    findSourceBlock,
    getInputSpec,
    listOutputs,
    resolveNoteLinks,
    toDisplayExpression,
    toStoredExpression,
} from './noteLinks';

/* ---------- shared helpers for linked fields ---------- */

const ERROR_KEYS = {
    syntax: 'syntax',
    unknownName: 'unknownName',
    unknownOutput: 'unknownOutput',
    sourceMissing: 'sourceMissing',
    circular: 'circular',
    typeMismatch: 'typeMismatch',
    invalidValue: 'invalidValue',
    noValue: 'noValue',
    divideByZero: 'divideByZero',
    wrongArgs: 'wrongArgs',
    stepLimit: 'stepLimit',
    functionPlacement: 'functionPlacement',
    notCallable: 'notCallable',
};

/** The short message a field shows for an error, in the reader's language. */
export const linkErrorText = (t, error) => {
    if (!error) return '';
    const key = ERROR_KEYS[error.code] || 'syntax';
    const params = {};
    if (error.code === 'typeMismatch') params.type = t(`admin.notesSection.links.types.${error.expected || 'number'}`);
    if (error.code === 'unknownName') params.name = error.name || '';
    if (error.code === 'unknownOutput') params.name = error.output || '';
    return t(`admin.notesSection.links.errors.${key}`, params);
};

/** Briefly outlines the widgets an expression reads from. */
export const flashSources = (noteBlocks, expression) => {
    const ids = new Set();
    String(expression || '').replace(/\{([^}]*)\}/g, (match, source) => {
        const block = findSourceBlock(noteBlocks, source);
        if (block) ids.add(block.id);
        return match;
    });
    ids.forEach((id) => {
        const el = document.querySelector(`.admin-note-block[data-block-id="${CSS.escape(id)}"]`);
        if (!el) return;
        el.classList.remove('is-link-source');
        // Restart the animation when flashed twice in a row.
        void el.offsetWidth; // eslint-disable-line no-void
        el.classList.add('is-link-source');
        window.setTimeout(() => el.classList.remove('is-link-source'), 1600);
    });
};

export const LinkGlyph = ({ size = 12 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
        <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
    </svg>
);

export const WarnGlyph = ({ size = 12 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 2 20h20L12 3z" />
        <path d="M12 10v4" />
        <path d="M12 17.5v.01" />
    </svg>
);

/* ---------- the simple tab's patterns ---------- */

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const quoteOutput = (name) => (IDENT.test(name) ? name : JSON.stringify(name));
const NUM = '(-?\\d+(?:\\.\\d+)?)';
const REF = '\\{([^}]*)\\}\\.([A-Za-z_][A-Za-z0-9_]*|"(?:[^"\\\\]|\\\\.)*")';
const unquote = (output) => (output.startsWith('"') ? JSON.parse(output) : output);
const OPS = ['*', '/', '+', '-'];
const COMPARISONS = ['<', '<=', '>', '>=', '=', '!='];
const COMPARISON_GLYPHS = { '<': '<', '<=': '≤', '>': '>', '>=': '≥', '=': '=', '!=': '≠' };
const OP_GLYPHS = { '*': '×', '/': '÷', '+': '+', '-': '−' };

const buildSimple = (accepts, simple) => {
    if (!simple.source) return '';
    const [sourceRef, output] = [simple.source.slice(0, simple.source.indexOf('|')), simple.source.slice(simple.source.indexOf('|') + 1)];
    const ref = `{${sourceRef}}.${quoteOutput(output)}`;
    if (accepts === 'option') {
        return `if ${ref} ${simple.comparison} ${Number(simple.threshold) || 0} then ${JSON.stringify(simple.then)} else ${JSON.stringify(simple.otherwise)}`;
    }
    if (accepts === 'number' && simple.op) return `${ref} ${simple.op} ${Number(simple.operand) || 0}`;
    return ref;
};

const readSimple = (accepts, text, defaults) => {
    const trimmed = String(text || '').trim();
    if (!trimmed) return { ...defaults };
    let m;
    if (accepts === 'option') {
        m = trimmed.match(new RegExp(`^if ${REF} (<=|>=|!=|<|>|=) ${NUM} then "([^"]*)" else "([^"]*)"$`));
        if (!m) return null;
        return { ...defaults, source: `${m[1]}|${unquote(m[2])}`, comparison: m[3], threshold: m[4], then: m[5], otherwise: m[6] };
    }
    m = trimmed.match(new RegExp(`^${REF}(?: ([*/+-]) ${NUM})?$`));
    if (!m || (accepts === 'list' && m[3])) return null;
    return { ...defaults, source: `${m[1]}|${unquote(m[2])}`, op: m[3] || '', operand: m[4] || '' };
};

/* ---------- autocomplete ---------- */

const KEYWORD_SUGGESTIONS = ['if', 'then', 'else', 'let', 'in', 'and', 'or', 'not', 'true', 'false'];

const suggestionsAt = (text, caret, noteBlocks) => {
    const before = text.slice(0, caret);
    if ((before.match(/"/g) || []).length % 2 === 1) return null;
    let m = before.match(/\{([^{}]*)\}\.([A-Za-z0-9_]*)$/);
    if (m) {
        const block = findSourceBlock(noteBlocks, m[1]);
        if (!block) return null;
        const prefix = m[2].toLowerCase();
        const items = listOutputs(block)
            .filter((out) => out.name.toLowerCase().startsWith(prefix) && out.name.toLowerCase() !== prefix)
            .map((out) => ({ label: out.name, detail: out.type, insert: quoteOutput(out.name) }));
        return items.length ? { from: caret - m[2].length, items } : null;
    }
    m = before.match(/\{([^{}]*)$/);
    if (m) {
        const prefix = m[1].toLowerCase();
        const items = noteBlocks
            .filter((block) => listOutputs(block).length)
            .map((block) => ({ block, name: displayRef(noteBlocks, block) }))
            .filter(({ name }) => name.toLowerCase().includes(prefix))
            .map(({ block, name }) => ({ label: name, detail: block.type, insert: `${name}}.`, blockType: block.type }));
        return items.length ? { from: caret - m[1].length, items } : null;
    }
    m = before.match(/(^|[^A-Za-z0-9_.}"])([A-Za-z_][A-Za-z0-9_]*)$/);
    if (m) {
        const prefix = m[2];
        const names = [...Object.keys(BUILTINS), ...Object.keys(BUILTIN_ALIASES)]
            .filter((name) => name.startsWith(prefix) && name !== prefix)
            .map((name) => ({ label: name, detail: BUILTINS[BUILTIN_ALIASES[name] || name].signature, insert: `${name}(` }));
        const keywords = KEYWORD_SUGGESTIONS.filter((word) => word.startsWith(prefix) && word !== prefix).map((word) => ({ label: word, detail: '', insert: `${word} ` }));
        const items = [...names, ...keywords];
        return items.length ? { from: caret - prefix.length, items } : null;
    }
    return null;
};

/* ---------- the editor ---------- */

const POPOVER_WIDTH = 380;

const NoteLinkEditor = ({ block, input, noteBlocks, anchorEl, onApply, onUnlink, onClose, t, formatNumber }) => {
    const spec = getInputSpec(block, input);
    const accepts = spec?.accepts || 'number';
    const options = accepts === 'option' ? (input === 'color' ? COLOR_OPTIONS : STATUS_OPTIONS) : [];
    const stored = block.links?.[input] || '';
    const initialText = toDisplayExpression(noteBlocks, stored);
    const defaults = React.useMemo(
        () => ({
            source: '',
            op: '',
            operand: '',
            comparison: '<',
            threshold: '3',
            then: options[1] || options[0] || '',
            otherwise: input === 'color' ? 'default' : options[0] || '',
        }),
        [] // eslint-disable-line react-hooks/exhaustive-deps
    );
    const parsedSimple = readSimple(accepts, initialText, defaults);
    const [tab, setTab] = React.useState(parsedSimple ? 'simple' : 'expression');
    const [simple, setSimple] = React.useState(parsedSimple || defaults);
    const [text, setText] = React.useState(initialText);
    const [caret, setCaret] = React.useState(initialText.length);
    const [suggest, setSuggest] = React.useState(null);
    const [activeSuggestion, setActiveSuggestion] = React.useState(0);
    const [position, setPosition] = React.useState(null);
    const popRef = React.useRef(null);
    const textRef = React.useRef(null);
    const mirrorRef = React.useRef(null);
    const ids = React.useMemo(() => `nle-${block.id}-${input}`.replace(/[^A-Za-z0-9_-]/g, ''), [block.id, input]);

    const expression = tab === 'simple' ? buildSimple(accepts, simple) : text;

    // Live preview: the whole note worked out as if this expression were saved.
    const preview = React.useMemo(() => {
        if (!expression.trim()) return null;
        const trial = noteBlocks.map((b) => (b.id === block.id ? { ...b, links: { ...(b.links || {}), [input]: expression } } : b));
        return resolveNoteLinks(trial, { now: Date.now() }).results[block.id]?.[input] || null;
    }, [expression, noteBlocks, block.id, input]);

    // Sources the simple tab can pick from.
    const sourceGroups = React.useMemo(
        () =>
            noteBlocks
                .map((b) => ({
                    block: b,
                    name: displayRef(noteBlocks, b),
                    outputs: listOutputs(b).filter((out) => (accepts === 'list' ? out.type === 'list' : out.type === 'number')),
                }))
                .filter((group) => group.outputs.length),
        [noteBlocks, accepts]
    );

    const groupLabel = (group) => {
        const title = String(group.block.label || '').trim();
        const typeName = t(`admin.notesSection.blockTypes.${group.block.type}`);
        return title ? `${title} · ${typeName}` : `${typeName} · ${t('admin.notesSection.links.untitled')}`;
    };
    const outputLabel = (b, name) =>
        b.type === 'table' ? name : t(`admin.notesSection.links.outputs.${b.type}_${name}`);
    const optionLabel = (option) =>
        input === 'color'
            ? t(`admin.notesSection.widgetColors.${option}`)
            : t(`admin.notesSection.widgetsDetail.${{ 'Not started': 'notStarted', 'In progress': 'inProgress', Blocked: 'blocked', Done: 'done' }[option]}`);

    /* positioning: under the field, flipped above when there is no room */
    const place = React.useCallback(() => {
        if (!anchorEl || !popRef.current) return;
        const rect = anchorEl.getBoundingClientRect();
        const viewport = document.documentElement.clientWidth || window.innerWidth;
        const width = Math.min(POPOVER_WIDTH, viewport - 16);
        const height = popRef.current.offsetHeight;
        let top = rect.bottom + 6;
        if (top + height > window.innerHeight - 8 && rect.top - height - 6 > 8) top = rect.top - height - 6;
        top = Math.max(8, Math.min(top, window.innerHeight - height - 8));
        const left = Math.max(8, Math.min(rect.left, viewport - width - 8));
        setPosition({ top, left, width });
    }, [anchorEl]);

    React.useLayoutEffect(() => {
        place();
    }, [place, tab, suggest, preview]);

    React.useEffect(() => {
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [place]);

    /* open: focus the first control; close: back to the field */
    React.useEffect(() => {
        const first = popRef.current?.querySelector(tab === 'simple' ? 'select' : 'textarea');
        (first || popRef.current)?.focus();
        return () => {
            if (anchorEl && document.contains(anchorEl)) anchorEl.focus();
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const apply = React.useCallback(() => {
        const trimmed = expression.trim();
        if (trimmed) onApply(toStoredExpression(noteBlocks, trimmed));
        onClose();
    }, [expression, noteBlocks, onApply, onClose]);

    // Clicking away keeps what was written, like the widgets' other edit forms.
    React.useEffect(() => {
        const away = (event) => {
            if (popRef.current?.contains(event.target)) return;
            if (anchorEl?.contains(event.target)) return;
            apply();
        };
        document.addEventListener('pointerdown', away, true);
        return () => document.removeEventListener('pointerdown', away, true);
    }, [apply, anchorEl]);

    const switchTab = (next) => {
        if (next === tab) return;
        if (next === 'expression') {
            setText(buildSimple(accepts, simple) || text);
        } else {
            const parsed = readSimple(accepts, text, defaults);
            if (parsed) setSimple(parsed);
        }
        setTab(next);
        setSuggest(null);
    };

    const updateSuggestions = (value, at) => {
        setCaret(at);
        const found = suggestionsAt(value, at, noteBlocks);
        setSuggest(found);
        setActiveSuggestion(0);
    };

    const acceptSuggestion = (item) => {
        if (!suggest) return;
        const before = text.slice(0, suggest.from);
        const after = text.slice(caret).replace(/^[A-Za-z0-9_]*/, '');
        const next = before + item.insert + after;
        const at = (before + item.insert).length;
        setText(next);
        window.requestAnimationFrame(() => {
            // Typing since then wins; don't move the caret back.
            if (!textRef.current || textRef.current.value !== next) return;
            textRef.current.focus();
            textRef.current?.setSelectionRange(at, at);
            updateSuggestions(next, at);
        });
    };

    const onKeyDown = (event) => {
        if (event.key === 'Tab') {
            // Keep focus inside the editor.
            const focusables = [...popRef.current.querySelectorAll('button:not([disabled]), select, input, textarea, [tabindex="0"]')].filter((el) => el.offsetParent !== null);
            if (!focusables.length) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (suggest && event.target === textRef.current && !event.shiftKey) {
                event.preventDefault();
                acceptSuggestion(suggest.items[activeSuggestion]);
                return;
            }
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
            return;
        }
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            if (suggest) setSuggest(null);
            else onClose();
            return;
        }
        if (suggest && event.target === textRef.current) {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const step = event.key === 'ArrowDown' ? 1 : -1;
                setActiveSuggestion((i) => (i + step + suggest.items.length) % suggest.items.length);
                return;
            }
            if (event.key === 'Enter') {
                event.preventDefault();
                acceptSuggestion(suggest.items[activeSuggestion]);
                return;
            }
        }
        if (event.key === 'Enter' && !event.shiftKey && (event.target.tagName === 'TEXTAREA' || event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) {
            event.preventDefault();
            apply();
        }
    };

    const syncScroll = () => {
        if (mirrorRef.current && textRef.current) mirrorRef.current.scrollTop = textRef.current.scrollTop;
    };

    // Syntax colouring, with the error's span underlined.
    const error = preview?.error;
    const mirror = React.useMemo(() => {
        if (tab !== 'expression') return null;
        const runs = highlightTokens(text);
        const errStart = error ? Math.min(error.start, text.length) : -1;
        const errEnd = error ? Math.max(error.end, errStart + 1) : -1;
        const pieces = [];
        let at = 0;
        runs.forEach((run, i) => {
            const runStart = at;
            const runEnd = at + run.text.length;
            at = runEnd;
            if (!error || runEnd <= errStart || runStart >= errEnd) {
                pieces.push(<span key={i} className={`is-${run.kind}`}>{run.text}</span>);
                return;
            }
            const a = Math.max(errStart, runStart) - runStart;
            const b = Math.min(errEnd, runEnd) - runStart;
            pieces.push(
                <span key={i} className={`is-${run.kind}`}>
                    {run.text.slice(0, a)}
                    <span className="is-error-span">{run.text.slice(a, b)}</span>
                    {run.text.slice(b)}
                </span>
            );
        });
        if (error && errStart >= text.length) pieces.push(<span key="end" className="is-error-span is-at-end">{' '}</span>);
        return pieces;
    }, [tab, text, error]);

    const previewValue = (value) => {
        if (typeof value === 'number') return formatNumber(Math.round(value * 100) / 100);
        if (accepts === 'option') return optionLabel(input === 'color' ? COLOR_OPTIONS.find((o) => o === String(value).toLowerCase()) || value : STATUS_OPTIONS.find((o) => o.toLowerCase() === String(value).toLowerCase()) || value);
        if (Array.isArray(value)) return `[${value.map((v) => (typeof v === 'number' ? formatNumber(Math.round(v * 100) / 100) : formatValue(v))).join(', ')}]`;
        return formatValue(value);
    };

    const fieldName = t(`admin.notesSection.links.inputs.${input}`);
    const sourceSelect = (
        <select
            className="admin-nw-select"
            value={simple.source}
            aria-label={t('admin.notesSection.links.source')}
            onChange={(event) => setSimple((s) => ({ ...s, source: event.target.value }))}
        >
            <option value="">{t('admin.notesSection.links.chooseSource')}</option>
            {sourceGroups.map((group) => (
                <optgroup key={group.block.id} label={groupLabel(group)}>
                    {group.outputs.map((out) => (
                        <option key={out.name} value={`${group.name}|${out.name}`}>
                            {outputLabel(group.block, out.name)}
                        </option>
                    ))}
                </optgroup>
            ))}
        </select>
    );
    const optionSelect = (field, label) => (
        <select
            className="admin-nw-select"
            value={simple[field]}
            aria-label={label}
            onChange={(event) => setSimple((s) => ({ ...s, [field]: event.target.value }))}
        >
            {options.map((option) => (
                <option key={option} value={option}>
                    {optionLabel(option)}
                </option>
            ))}
        </select>
    );

    const content = (
        <div
            ref={popRef}
            className="admin-nle"
            role="dialog"
            aria-modal="false"
            aria-label={t('admin.notesSection.links.editorLabel', { field: fieldName })}
            style={position ? { top: position.top, left: position.left, width: position.width } : { opacity: 0, top: 0, left: 0, width: Math.min(POPOVER_WIDTH, window.innerWidth - 16) }}
            onKeyDown={onKeyDown}
            onPointerDown={(event) => event.stopPropagation()}
            data-no-drag
        >
            <div className="admin-nle-head">
                <span className="admin-nle-title">
                    <LinkGlyph />
                    {fieldName}
                </span>
                <div className="admin-nle-tabs" role="tablist" aria-label={t('admin.notesSection.links.mode')}>
                    {['simple', 'expression'].map((name) => (
                        <button
                            type="button"
                            key={name}
                            role="tab"
                            id={`${ids}-tab-${name}`}
                            aria-selected={tab === name}
                            aria-controls={`${ids}-panel`}
                            className={tab === name ? 'is-active' : ''}
                            onClick={() => switchTab(name)}
                        >
                            {t(`admin.notesSection.links.tabs.${name}`)}
                        </button>
                    ))}
                </div>
            </div>

            <div className="admin-nle-panel" id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-tab-${tab}`}>
                {tab === 'simple' ? (
                    sourceGroups.length === 0 ? (
                        <p className="admin-nle-hint">{t(accepts === 'list' ? 'admin.notesSection.links.noTables' : 'admin.notesSection.links.noSources')}</p>
                    ) : accepts === 'option' ? (
                        <div className="admin-nle-simple">
                            <span className="admin-nle-word">{t('admin.notesSection.links.when')}</span>
                            {sourceSelect}
                            <div className="admin-nle-row">
                                <select
                                    className="admin-nw-select is-narrow"
                                    value={simple.comparison}
                                    aria-label={t('admin.notesSection.links.comparison')}
                                    onChange={(event) => setSimple((s) => ({ ...s, comparison: event.target.value }))}
                                >
                                    {COMPARISONS.map((op) => (
                                        <option key={op} value={op}>
                                            {COMPARISON_GLYPHS[op]}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    className="admin-nw-input is-number"
                                    type="number"
                                    value={simple.threshold}
                                    aria-label={t('admin.notesSection.links.threshold')}
                                    onChange={(event) => setSimple((s) => ({ ...s, threshold: event.target.value }))}
                                />
                            </div>
                            <span className="admin-nle-word">{t('admin.notesSection.links.then')}</span>
                            {optionSelect('then', t('admin.notesSection.links.thenValue'))}
                            <span className="admin-nle-word">{t('admin.notesSection.links.otherwise')}</span>
                            {optionSelect('otherwise', t('admin.notesSection.links.otherwiseValue'))}
                        </div>
                    ) : (
                        <div className="admin-nle-simple">
                            <span className="admin-nle-word">{t('admin.notesSection.links.from')}</span>
                            {sourceSelect}
                            {accepts === 'number' && (
                                <div className="admin-nle-row">
                                    <select
                                        className="admin-nw-select is-narrow"
                                        value={simple.op}
                                        aria-label={t('admin.notesSection.links.adjust')}
                                        onChange={(event) => setSimple((s) => ({ ...s, op: event.target.value, operand: s.operand || (event.target.value === '*' || event.target.value === '/' ? '1' : '0') }))}
                                    >
                                        <option value="">{t('admin.notesSection.links.asIs')}</option>
                                        {OPS.map((op) => (
                                            <option key={op} value={op}>
                                                {OP_GLYPHS[op]}
                                            </option>
                                        ))}
                                    </select>
                                    {simple.op && (
                                        <input
                                            className="admin-nw-input is-number"
                                            type="number"
                                            value={simple.operand}
                                            aria-label={t('admin.notesSection.links.adjustBy')}
                                            onChange={(event) => setSimple((s) => ({ ...s, operand: event.target.value }))}
                                        />
                                    )}
                                </div>
                            )}
                        </div>
                    )
                ) : (
                    <div className="admin-nle-code">
                        <div className={`admin-nle-editor${error ? ' has-error' : ''}`}>
                            <div className="admin-nle-mirror" ref={mirrorRef} aria-hidden="true">
                                {mirror}
                                {'\n'}
                            </div>
                            <textarea
                                ref={textRef}
                                value={text}
                                rows={3}
                                spellCheck={false}
                                autoCapitalize="off"
                                autoComplete="off"
                                aria-label={t('admin.notesSection.links.expression')}
                                aria-autocomplete="list"
                                aria-expanded={Boolean(suggest)}
                                aria-controls={suggest ? `${ids}-suggest` : undefined}
                                aria-activedescendant={suggest ? `${ids}-opt-${activeSuggestion}` : undefined}
                                aria-invalid={Boolean(error)}
                                aria-describedby={`${ids}-preview`}
                                placeholder={t('admin.notesSection.links.expressionPlaceholder')}
                                onChange={(event) => {
                                    setText(event.target.value);
                                    updateSuggestions(event.target.value, event.target.selectionStart);
                                }}
                                onClick={(event) => updateSuggestions(event.target.value, event.target.selectionStart)}
                                onKeyUp={(event) => {
                                    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) updateSuggestions(event.target.value, event.target.selectionStart);
                                }}
                                onBlur={() => window.setTimeout(() => setSuggest(null), 120)}
                                onScroll={syncScroll}
                            />
                        </div>
                        {suggest && (
                            <ul className="admin-nle-suggest" id={`${ids}-suggest`} role="listbox" aria-label={t('admin.notesSection.links.suggestions')}>
                                {suggest.items.slice(0, 8).map((item, i) => (
                                    <li
                                        key={`${item.label}-${i}`}
                                        id={`${ids}-opt-${i}`}
                                        role="option"
                                        aria-selected={i === activeSuggestion}
                                        className={i === activeSuggestion ? 'is-active' : ''}
                                        onPointerDown={(event) => {
                                            event.preventDefault();
                                            acceptSuggestion(item);
                                        }}
                                        onPointerEnter={() => setActiveSuggestion(i)}
                                    >
                                        <code>{item.label}</code>
                                        {item.detail && (
                                            <small>{item.blockType ? t(`admin.notesSection.blockTypes.${item.blockType}`) : item.detail}</small>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
                <div className={`admin-nle-preview${error ? ' is-error' : ''}`} id={`${ids}-preview`} aria-live="polite">
                    {!preview ? (
                        <span className="admin-nle-muted">{t('admin.notesSection.links.previewEmpty')}</span>
                    ) : error ? (
                        <>
                            <WarnGlyph />
                            <span>{linkErrorText(t, error)}</span>
                        </>
                    ) : (
                        <>
                            <span className="admin-nle-muted">{t('admin.notesSection.links.result')}</span>
                            <strong>{previewValue(preview.value)}</strong>
                        </>
                    )}
                </div>
            </div>

            <div className="admin-nle-foot">
                {stored ? (
                    <button type="button" className="admin-nw-btn is-quiet" onClick={onUnlink}>
                        {t('admin.notesSection.links.unlink')}
                    </button>
                ) : (
                    <span />
                )}
                <div className="admin-nle-foot-actions">
                    <button type="button" className="admin-nw-btn is-quiet" onClick={onClose}>
                        {t('admin.actions.cancel')}
                    </button>
                    <button type="button" className="admin-nw-btn is-primary" onClick={apply} disabled={!expression.trim()}>
                        {t('admin.notesSection.links.apply')}
                    </button>
                </div>
            </div>
        </div>
    );

    return ReactDOM.createPortal(content, document.body);
};

export default NoteLinkEditor;
