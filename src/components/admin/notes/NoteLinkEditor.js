import React from 'react';
import ReactDOM from 'react-dom';
import { BUILTINS, BUILTIN_ALIASES, BUILTIN_ENUMS, BUILTIN_STRUCTS, formatValue, highlightTokens, typeName, valueType } from './fireScript';
import { 
    displayRef,
    findSourceBlock,
    fieldType,
    getInputSpec,
    listOutputs,
    resolveNoteLinks,
    typeInNote,
    toDisplayExpression,
    upgradeExpression,
    toStoredExpression,
    linkFieldLabel,
    checkNoteDefinitions,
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
    notCallable: 'notCallable',
    unknownField: 'unknownField',
    ambiguous: 'ambiguous',
    noMatch: 'noMatch',
    builtinName: 'builtinName',
};

/** The short message a field shows for an error, in the reader's language. */
export const linkErrorText = (t, error) => {
    if (!error) return '';
    const key = ERROR_KEYS[error.code] || 'syntax';
    const params = {};
    // A type error names both types as FireScript writes them.
    if (error.code === 'typeMismatch') {
        params.expected = typeName(error.expected || 'number');
        params.found = typeName(error.found || 'none');
    }
    if (['unknownName', 'ambiguous', 'builtinName'].includes(error.code)) params.name = error.name || '';
    if (error.code === 'noMatch') params.found = error.found || '';
    if (error.code === 'unknownOutput') params.name = error.output || '';
    if (error.code === 'unknownField') {
        params.name = error.name || '';
        params.found = typeName(error.found || 'none');
    }
    const message = t(`admin.notesSection.links.errors.${key}`, params);
    // An error inside one of the note's definitions says which.
    return error.definition ? t('admin.notesSection.links.errors.inDefinition', { message, name: error.definition }) : message;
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

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const quoteOutput = (name) => (IDENT.test(name) ? name : JSON.stringify(name));

/* ---------- autocomplete ---------- */

const KEYWORD_SUGGESTIONS = ['if', 'then', 'else', 'let', 'rec', 'in', 'fun', 'true', 'false', 'match', 'with'];

// defined: the note's definitions, { name, kind, type } each, offered before the built-ins.
const suggestionsAt = (text, caret, noteBlocks, defined = []) => {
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
        const own = defined
            .filter(({ name }) => name.startsWith(prefix) && name !== prefix)
            .map(({ name, kind, type }) => ({ label: name, detail: ['struct', 'enum', 'type'].includes(kind) ? `${kind} ${type}` : type, insert: `${name} ` }));
        // A function of the note's with a built-in's name is an overload of it: both are offered.
        const names = [...Object.keys(BUILTINS), ...Object.keys(BUILTIN_ALIASES)]
            .filter((name) => name.startsWith(prefix) && name !== prefix)
            .map((name) => ({ label: name, detail: BUILTINS[BUILTIN_ALIASES[name] || name].signature.split('\n')[0], insert: `${name} ` }));
        const structs = Object.entries(BUILTIN_STRUCTS)
            .filter(([name]) => name.startsWith(prefix) && name !== prefix)
            .map(([name, fields]) => ({ label: name, detail: `struct (${Object.entries(fields).map(([field, type]) => `${field} : ${type}`).join(', ')})`, insert: `${name} ` }));
        const keywords = KEYWORD_SUGGESTIONS.filter((word) => word.startsWith(prefix) && word !== prefix).map((word) => ({ label: word, detail: '', insert: `${word} ` }));
        const items = [...own, ...names, ...structs, ...keywords];
        return items.length ? { from: caret - prefix.length, items } : null;
    }
    return null;
};

/* ---------- the editor ---------- */

const POPOVER_WIDTH = 440;
const MAX_ROWS = 8;
// The type each linkable field takes, as the language names it.

const NoteLinkEditor = ({ block, input, inputs = [], onSwitchInput, noteBlocks, noteDefinitions = '', currentTime, anchorEl, onApply, onUnlink, onClose, t, formatNumber }) => {
    const spec = getInputSpec(block, input);
    const accepts = spec?.accepts || 'number';
    // The values a field with a fixed set takes, as they are written in a formula.
    const options = accepts === 'option' ? (spec.options || []).map((option) => JSON.stringify(option)) : accepts === 'color' ? BUILTIN_ENUMS.Color.map((name) => `Color.${name}`) : [];
    const stored = block.links?.[input] || '';
    // A saved formula naming a removed output opens in its current form.
    const initialText = toDisplayExpression(noteBlocks, upgradeExpression(noteBlocks, stored, input));
    const [text, setText] = React.useState(initialText);
    const [caret, setCaret] = React.useState(initialText.length);
    const [suggest, setSuggest] = React.useState(null);
    const [activeSuggestion, setActiveSuggestion] = React.useState(0);
    const [position, setPosition] = React.useState(null);
    const popRef = React.useRef(null);
    const textRef = React.useRef(null);
    const mirrorRef = React.useRef(null);
    const ids = React.useMemo(() => `nle-${block.id}-${input}`.replace(/[^A-Za-z0-9_-]/g, ''), [block.id, input]);

    const expression = text;

    // Live preview: the whole note worked out as if this expression were saved, again each
    // second the editor's clock ticks, so a value that reads the time keeps up.
    const preview = React.useMemo(() => {
        if (!expression.trim()) return null;
        const trial = noteBlocks.map((b) => (b.id === block.id ? { ...b, links: { ...(b.links || {}), [input]: expression } } : b));
        return resolveNoteLinks(trial, { now: currentTime || Date.now(), definitions: noteDefinitions, asTyped: `${block.id}:${input}` }).results[block.id]?.[input] || null;
    }, [expression, noteBlocks, noteDefinitions, block.id, input, currentTime]);
    // The expression's FireScript type ("number list"), shown beside its value.
    const inferredType = React.useMemo(() => {
        if (!expression.trim()) return null;
        return typeInNote(noteBlocks, toStoredExpression(noteBlocks, expression), { definitions: noteDefinitions }).type || null;
    }, [expression, noteBlocks, noteDefinitions]);
    // What the note's definitions name, for the suggestions.
    const defined = React.useMemo(() => (noteDefinitions.trim() ? checkNoteDefinitions(noteBlocks, noteDefinitions).names : []), [noteBlocks, noteDefinitions]);

    // An option in the reader's language, as the widget names it.
    const optionLabel = (option) => (spec?.optionKey ? t(spec.optionKey(option)) : String(option));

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
        setPosition((was) => (was && was.top === top && was.left === left && was.width === width ? was : { top, left, width }));
    }, [anchorEl]);

    React.useLayoutEffect(() => {
        place();
    }, [place, suggest, preview]);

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
        const first = popRef.current?.querySelector('textarea');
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

    // Switching field keeps what was written for this one.
    const switchTo = (name) => {
        if (name === input) return;
        const trimmed = expression.trim();
        if (trimmed && trimmed !== (block.links?.[input] ? toDisplayExpression(noteBlocks, block.links[input]).trim() : '')) {
            onApply(toStoredExpression(noteBlocks, trimmed));
        }
        onSwitchInput?.(name);
    };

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

    const updateSuggestions = (value, at) => {
        setCaret(at);
        const found = suggestionsAt(value, at, noteBlocks, defined);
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
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            apply();
            return;
        }
        if (event.key === 'Enter' && !event.shiftKey && (event.target.tagName === 'TEXTAREA' || event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) {
            event.preventDefault();
            apply();
        }
    };

    const gutterRef = React.useRef(null);
    const syncScroll = () => {
        const area = textRef.current;
        if (!area) return;
        if (mirrorRef.current) {
            mirrorRef.current.scrollTop = area.scrollTop;
            mirrorRef.current.scrollLeft = area.scrollLeft;
        }
        if (gutterRef.current) gutterRef.current.scrollTop = area.scrollTop;
    };
    const lineCount = text.split('\n').length;
    // A horizontal scrollbar takes room from the bottom of the box: make the box that much taller
    // and keep the coloured copy and the line numbers clear of it, so they line up with the text.
    // The sizes are written straight onto the box, not kept in state: a re-render on every measure
    // could feed back (the extra room changes whether a scrollbar shows) and loop without end.
    const editorRef = React.useRef(null);
    const measureScrollbars = () => {
        const area = textRef.current;
        const box = editorRef.current;
        if (!area || !box) return;
        const style = window.getComputedStyle(area);
        const across = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
        const down = (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0);
        const bottom = `${Math.max(0, area.offsetHeight - area.clientHeight - across)}px`;
        const right = `${Math.max(0, area.offsetWidth - area.clientWidth - down)}px`;
        if (box.style.getPropertyValue('--nle-scrollbar') !== bottom) box.style.setProperty('--nle-scrollbar', bottom);
        if (box.style.getPropertyValue('--nle-scrollbar-right') !== right) box.style.setProperty('--nle-scrollbar-right', right);
        syncScroll();
    };
    // Text changes can add or remove a scrollbar without resizing the box.
    React.useLayoutEffect(measureScrollbars, [text]); // eslint-disable-line react-hooks/exhaustive-deps
    React.useLayoutEffect(() => {
        const area = textRef.current;
        if (!area || typeof ResizeObserver === 'undefined') return undefined;
        // Measured on the next frame, so a change it makes is never seen in the same frame.
        let frame = 0;
        const observer = new ResizeObserver(() => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(measureScrollbars);
        });
        observer.observe(area);
        return () => {
            window.cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    // Where an error is, as line:column.
    const errorPlace = (err) => {
        const before = text.slice(0, Math.min(err.start ?? 0, text.length)).split('\n');
        return `${before.length}:${before[before.length - 1].length + 1}`;
    };

    // Syntax colouring, with the error's span underlined.
    const error = preview?.error;
    const mirror = React.useMemo(() => {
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
    }, [text, error]);

    const previewValue = (value) => {
        if (typeof value === 'number') return formatNumber(Math.round(value * 100) / 100);
        if (accepts === 'color' && value?.kind === 'enum') return optionLabel(value.name.toLowerCase());
        if (accepts === 'option') {
            const option = (spec.options || []).find((o) => o.toLowerCase() === String(value).trim().toLowerCase());
            return option ? optionLabel(option) : formatValue(value);
        }
        if (Array.isArray(value)) return `[${value.map((v) => (typeof v === 'number' ? formatNumber(Math.round(v * 100) / 100) : formatValue(v))).join(', ')}]`;
        return formatValue(value);
    };

    const fieldName = linkFieldLabel(t, input);
    // An example of what the field takes, when there is a short one for its type.
    const placeholderKind = accepts === 'color' ? 'color' : accepts === 'option' ? 'state' : ['cell', 'header'].includes(accepts) ? 'text' : accepts;
    const placeholder = ['number', 'text', 'color', 'state', 'date', 'boolean'].includes(placeholderKind) ? t(`admin.notesSection.links.expressionPlaceholder.${placeholderKind}`) : '';
    // The editor is given the block with linked values applied; name it as the note stores it.
    const selfRef = displayRef(noteBlocks, noteBlocks.find((b) => b.id === block.id) || block);
    const titled = !selfRef.startsWith('#');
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
                {inputs.length > 1 ? (
                    <span className="admin-nle-fields" role="tablist" aria-label={t('admin.notesSection.links.fields')}>
                        <LinkGlyph />
                        {inputs.map(({ name, label, linked }) => (
                            <button
                                key={name}
                                type="button"
                                role="tab"
                                aria-selected={name === input}
                                className={`admin-nle-field${name === input ? ' is-active' : ''}`}
                                onClick={() => switchTo(name)}
                            >
                                {label || linkFieldLabel(t, name)}
                                {linked && <span className="admin-nle-field-dot" aria-label={t('admin.notesSection.links.linked')} />}
                            </button>
                        ))}
                    </span>
                ) : (
                    <span className="admin-nle-title">
                        <LinkGlyph />
                        {fieldName}
                    </span>
                )}
                {/* An untitled widget is shown by field alone: its id means nothing to read. */}
                <code className="admin-nle-sig" title={`${titled ? `{${selfRef}}.` : ''}${input} : ${fieldType(spec)}`}>
                    {titled && (
                        <>
                            <span className="is-ref">{`{${selfRef}}`}</span>
                            <span className="is-punct">.</span>
                        </>
                    )}
                    <span className="is-field">{input}</span>
                    <span className="is-punct">{' : '}</span>
                    <span className="is-type">{fieldType(spec)}</span>
                </code>
            </div>

            <div className="admin-nle-panel">
                    <div className="admin-nle-code">
                        <div
                            className={`admin-nle-editor${error ? ' has-error' : ''}`}
                            ref={editorRef}
                            style={{ '--nle-digits': String(Math.max(lineCount, 1)).length }}
                        >
                            <div className="admin-nle-gutter" ref={gutterRef} aria-hidden="true">
                                {Array.from({ length: Math.max(lineCount, 1) }, (_, i) => (
                                    <span key={i} className={error && errorPlace(error).startsWith(`${i + 1}:`) ? 'is-error' : ''}>
                                        {i + 1}
                                    </span>
                                ))}
                            </div>
                            <div className="admin-nle-code-area">
                            <div className="admin-nle-mirror" ref={mirrorRef} aria-hidden="true">
                                {mirror}
                                {'\n'}
                            </div>
                            <textarea
                                ref={textRef}
                                value={text}
                                rows={Math.min(Math.max(lineCount, 1), MAX_ROWS)}
                                wrap="off"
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
                                placeholder={placeholder}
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
                {options.length > 0 && (
                    <p className="admin-nle-allowed">
                        <span className="admin-nle-label">{t('admin.notesSection.links.allowed')}</span>
                        <code>
                            {options.map((option, i) => (
                                <React.Fragment key={option}>
                                    {i > 0 && <span className="is-punct">{' | '}</span>}
                                    <span className={accepts === 'color' ? 'is-name' : 'is-text'}>{option}</span>
                                </React.Fragment>
                            ))}
                        </code>
                    </p>
                )}
                <div className={`admin-nle-preview${error ? ' is-error' : ''}`} id={`${ids}-preview`} aria-live="polite">
                    <span className="admin-nle-prompt" aria-hidden="true">{error ? '✕' : '→'}</span>
                    {!preview ? (
                        <span className="admin-nle-muted">{t('admin.notesSection.links.previewEmpty')}</span>
                    ) : error ? (
                        <>
                            <code className="admin-nle-place">{errorPlace(error)}</code>
                            <span className="admin-nle-out">{linkErrorText(t, error)}</span>
                        </>
                    ) : (
                        <>
                            <span className="admin-nle-sr">{t('admin.notesSection.links.result')}</span>
                            <code className="admin-nle-out">{previewValue(preview.value)}</code>
                            <code className="admin-nle-type">{inferredType || valueType(preview.value)}</code>
                        </>
                    )}
                </div>
            </div>

            <div className="admin-nle-foot">
                <span className="admin-nle-keys" aria-hidden="true">
                    <span><kbd>Tab</kbd> {t('admin.notesSection.links.keys.complete')}</span>
                    <span><kbd>⇧</kbd><kbd>↵</kbd> {t('admin.notesSection.links.keys.newline')}</span>
                    <span><kbd>↵</kbd> {t('admin.notesSection.links.keys.apply')}</span>
                </span>
                <div className="admin-nle-foot-actions">
                    {stored && (
                        <button type="button" className="admin-nw-btn is-quiet is-danger" onClick={onUnlink}>
                            {t('admin.notesSection.links.unlink')}
                        </button>
                    )}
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
