import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { highlightTokens } from './fireScript';
import { checkNoteDefinitions, toDisplayExpression, toStoredExpression, upgradeExpression } from './noteLinks';
import { linkErrorText } from './NoteLinkEditor';

/**
 * The note's definitions: constants, functions and named structs written once and usable in
 * every linked field of the note. Opened from the note's Options bar; kept with the note, not in
 * a widget. Checked as they are typed: what each name is, and where anything is wrong.
 */

const MIN_ROWS = 8;
const MAX_ROWS = 18;

const NoteDefinitions = ({ t, noteBlocks, definitions, onApply, onClose }) => {
    const d = (key, params) => t(`admin.notesSection.definitions.${key}`, params);
    const dialogRef = useRef(null);
    const textRef = useRef(null);
    const mirrorRef = useRef(null);
    const gutterRef = useRef(null);
    const editorRef = useRef(null);
    const [text, setText] = useState(() => toDisplayExpression(noteBlocks, upgradeExpression(noteBlocks, definitions || '')));

    const checked = useMemo(() => checkNoteDefinitions(noteBlocks, text), [noteBlocks, text]);
    const firstError = checked.errors[0]?.error || null;

    const apply = () => {
        onApply(toStoredExpression(noteBlocks, text.replace(/\s+$/, '')));
        onClose();
    };

    useEffect(() => {
        const previous = document.activeElement;
        textRef.current?.focus();
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                onClose();
                return;
            }
            if (event.key === 'Tab' && dialogRef.current) {
                // Tab in the text writes four spaces; elsewhere it stays inside the dialog.
                if (event.target === textRef.current && !event.shiftKey) return;
                const focusable = dialogRef.current.querySelectorAll('button:not([disabled]), textarea');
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

    const onTextKeyDown = (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            apply();
            return;
        }
        if (event.key === 'Tab' && !event.shiftKey) {
            event.preventDefault();
            const area = event.target;
            const { selectionStart: from, selectionEnd: to } = area;
            const next = `${text.slice(0, from)}    ${text.slice(to)}`;
            setText(next);
            window.requestAnimationFrame(() => area.setSelectionRange(from + 4, from + 4));
        }
    };

    /* the coloured copy behind the text, the error underlined */
    const syncScroll = () => {
        const area = textRef.current;
        if (!area) return;
        if (mirrorRef.current) {
            mirrorRef.current.scrollTop = area.scrollTop;
            mirrorRef.current.scrollLeft = area.scrollLeft;
        }
        if (gutterRef.current) gutterRef.current.scrollTop = area.scrollTop;
    };
    // A scrollbar takes room from the text box; the copy and the numbers keep clear of it.
    const measureScrollbars = () => {
        const area = textRef.current;
        const box = editorRef.current;
        if (!area || !box) return;
        const bottom = `${Math.max(0, area.offsetHeight - area.clientHeight)}px`;
        const right = `${Math.max(0, area.offsetWidth - area.clientWidth)}px`;
        if (box.style.getPropertyValue('--nle-scrollbar') !== bottom) box.style.setProperty('--nle-scrollbar', bottom);
        if (box.style.getPropertyValue('--nle-scrollbar-right') !== right) box.style.setProperty('--nle-scrollbar-right', right);
        syncScroll();
    };
    React.useLayoutEffect(measureScrollbars, [text]); // eslint-disable-line react-hooks/exhaustive-deps

    const place = (error) => {
        const before = text.slice(0, Math.min(error.start ?? 0, text.length)).split('\n');
        return { line: before.length, text: `${before.length}:${before[before.length - 1].length + 1}` };
    };
    const errorLines = new Set(checked.errors.map(({ error }) => place(error).line));

    const mirror = useMemo(() => {
        const spans = checked.errors.map(({ error }) => [Math.min(error.start ?? 0, text.length), Math.max(error.end ?? 0, (error.start ?? 0) + 1)]);
        const inError = (from, to) => spans.some(([a, b]) => from < b && to > a);
        const pieces = [];
        let at = 0;
        highlightTokens(text).forEach((run, i) => {
            const from = at;
            at += run.text.length;
            pieces.push(
                <span key={i} className={`is-${run.kind}${inError(from, at) ? ' is-error-span' : ''}`}>
                    {run.text}
                </span>
            );
        });
        if (spans.some(([a]) => a >= text.length)) pieces.push(<span key="end" className="is-error-span is-at-end">{' '}</span>);
        return pieces;
    }, [text, checked.errors]);

    const lineCount = text.split('\n').length;

    return createPortal(
        <div className="admin-shortcuts-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div ref={dialogRef} className="admin-shortcuts-dialog admin-ndef" role="dialog" aria-modal="true" aria-labelledby="admin-ndef-title">
                <header className="admin-shortcuts-header">
                    <h2 id="admin-ndef-title">{d('title')}</h2>
                    <button type="button" className="admin-shortcuts-close" onClick={onClose} aria-label={d('close')}>
                        ✕
                    </button>
                </header>
                <div className="admin-ndef-body">
                    <p className="admin-ndef-intro">{d('intro')}</p>
                    <div className={`admin-nle-editor${firstError ? ' has-error' : ''}`} ref={editorRef} style={{ '--nle-digits': String(Math.max(lineCount, 1)).length }}>
                        <div className="admin-nle-gutter" ref={gutterRef} aria-hidden="true">
                            {Array.from({ length: Math.max(lineCount, 1) }, (_, i) => (
                                <span key={i} className={errorLines.has(i + 1) ? 'is-error' : ''}>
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
                                rows={Math.min(Math.max(lineCount, MIN_ROWS), MAX_ROWS)}
                                wrap="off"
                                spellCheck={false}
                                autoCapitalize="off"
                                autoComplete="off"
                                aria-label={d('title')}
                                aria-invalid={Boolean(firstError)}
                                aria-describedby="admin-ndef-check"
                                placeholder={d('placeholder')}
                                onChange={(event) => setText(event.target.value)}
                                onKeyDown={onTextKeyDown}
                                onScroll={syncScroll}
                            />
                        </div>
                    </div>
                    <div className="admin-ndef-check" id="admin-ndef-check" aria-live="polite">
                        {checked.errors.map(({ name, error }, i) => (
                            <p key={`e-${i}`} className="admin-nle-preview is-error">
                                <span className="admin-nle-prompt" aria-hidden="true">✕</span>
                                <code className="admin-nle-place">{place(error).text}</code>
                                <span className="admin-nle-out">
                                    {name ? <code className="admin-ndef-name">{name}</code> : null}
                                    {name ? ': ' : null}
                                    {linkErrorText(t, error)}
                                </span>
                            </p>
                        ))}
                        {checked.names.length > 0 ? (
                            <>
                                <h3 className="admin-ndef-label">{d('defined')}</h3>
                                <dl className="admin-ndef-names">
                                    {checked.names.map(({ name, kind, type }, i) => (
                                        // A name may be listed more than once: a function's overloads.
                                        <div key={`${name}-${i}`} className="admin-ndef-row">
                                            <dt>
                                                <code>
                                                    {['struct', 'enum', 'type'].includes(kind) && <span className="is-keyword">{`${kind} `}</span>}
                                                    <span className="is-name">{name}</span>
                                                </code>
                                            </dt>
                                            <dd>
                                                <code className="admin-nle-type">{type}</code>
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </>
                        ) : (
                            !checked.errors.length && <p className="admin-ndef-empty">{d('empty')}</p>
                        )}
                    </div>
                </div>
                <div className="admin-ndef-foot">
                    <span className="admin-nle-keys" aria-hidden="true">
                        <span><kbd>Ctrl</kbd><kbd>↵</kbd> {d('keys.apply')}</span>
                    </span>
                    <div className="admin-nle-foot-actions">
                        <button type="button" className="admin-nw-btn is-quiet" onClick={onClose}>
                            {t('admin.actions.cancel')}
                        </button>
                        <button type="button" className="admin-nw-btn is-primary" onClick={apply}>
                            {d('apply')}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.querySelector('.admin-page') || document.body
    );
};

export default NoteDefinitions;
