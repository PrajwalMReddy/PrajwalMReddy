import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useContent } from '../../../utils/ContentContext';
import { renderMarkdownWithFootnotes } from '../../../utils/markdownUtils';
import { formatUpdatedAt, generateNoteContent } from './noteUtils';
import { NoteBlock, layoutReadOnlyBlocks } from './NoteWidgets';

// Waits (briefly) for the note's pictures and fonts so the PDF is not printed half-drawn.
const waitForAssets = (root, timeoutMs = 4000) => {
    const images = Array.from(root.querySelectorAll('img')).filter((img) => !img.complete);
    const imagesReady = Promise.all(
        images.map(
            (img) =>
                new Promise((resolve) => {
                    img.addEventListener('load', resolve, { once: true });
                    img.addEventListener('error', resolve, { once: true });
                })
        )
    );
    const fontsReady = document.fonts?.ready || Promise.resolve();
    const timeout = new Promise((resolve) => setTimeout(resolve, timeoutMs));
    return Promise.race([Promise.all([imagesReady, fontsReady]), timeout]);
};

// Turns a note title into a file name: the browser offers the page title as the PDF's name.
const toFileName = (title) =>
    (title || '')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);

/**
 * Renders a note the way the dashboard's pinned note shows it (read-only, empty widgets
 * left out) into a print-only layer, then opens the browser's print dialog so it can be
 * saved as a PDF. Calls onDone once the dialog closes.
 */
const NotePrintView = ({ note, notes, onDone }) => {
    const { t, language, formatNumber } = useContent();
    const rootRef = useRef(null);
    const onDoneRef = useRef(onDone);
    onDoneRef.current = onDone;

    const host = useMemo(() => {
        const el = document.createElement('div');
        el.className = 'admin-note-print-host';
        return el;
    }, []);

    useLayoutEffect(() => {
        document.body.appendChild(host);
        return () => host.remove();
    }, [host]);

    const { blocks, lowestRow } = useMemo(() => layoutReadOnlyBlocks(note?.blocks), [note]);
    const markdown = useMemo(() => {
        if (blocks.length) return '';
        if (Array.isArray(note?.blocks) && note.blocks.length) return generateNoteContent(note.blocks);
        return note?.content || '';
    }, [blocks.length, note]);

    const title = note?.title?.trim() || t('admin.notesSection.untitledNote');

    useEffect(() => {
        const body = document.body;
        const wasDark = body.classList.contains('dark-mode');
        const previousTitle = document.title;
        let restored = false;
        let cancelled = false;

        const restore = () => {
            if (restored) return;
            restored = true;
            window.removeEventListener('afterprint', finish);
            body.classList.remove('admin-note-printing');
            if (wasDark) body.classList.add('dark-mode');
            document.title = previousTitle;
        };
        const finish = () => {
            restore();
            onDoneRef.current?.();
        };

        // The PDF is always light, like paper, whatever the screen theme.
        body.classList.add('admin-note-printing');
        body.classList.remove('dark-mode');
        document.title = toFileName(title) || previousTitle;

        const root = rootRef.current;
        (root ? waitForAssets(root) : Promise.resolve()).then(() => {
            if (cancelled) return;
            window.addEventListener('afterprint', finish);
            window.print();
        });

        return () => {
            cancelled = true;
            restore();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const updatedLabel = note?.updatedAt ? formatUpdatedAt(note.updatedAt, language, formatNumber) : '';

    return createPortal(
        <div className="admin-page admin-note-print-root" ref={rootRef}>
            <header className="admin-note-print-header">
                <h1 className="admin-note-print-title">{title}</h1>
                {(note?.folder || updatedLabel) && (
                    <p className="admin-note-print-meta">
                        {note?.folder && <span>/{note.folder}</span>}
                        {note?.folder && updatedLabel && <span aria-hidden="true"> · </span>}
                        {updatedLabel && <span>{updatedLabel}</span>}
                    </p>
                )}
            </header>
            {blocks.length > 0 ? (
                <div
                    className="admin-note-blocks admin-pinned-blocks admin-note-print-blocks"
                    style={{
                        gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                        // Rows fit their content on paper: same columns and order as the
                        // pinned view, without the empty space a widget's height leaves.
                        gridTemplateRows: `repeat(${lowestRow}, auto)`,
                        gridAutoRows: 'auto',
                    }}
                >
                    {blocks.map((block, index) => (
                        <NoteBlock
                            key={block.id || index}
                            block={block}
                            index={index}
                            readOnly={true}
                            notes={notes}
                            currentTime={Date.now()}
                        />
                    ))}
                </div>
            ) : markdown.trim() ? (
                <div
                    className="admin-pinned-rendered-markdown"
                    dangerouslySetInnerHTML={{ __html: renderMarkdownWithFootnotes(markdown) }}
                />
            ) : (
                <p className="admin-pinned-empty-text">{t('admin.notesSection.widgetsDetail.emptyBlock')}</p>
            )}
        </div>,
        host
    );
};

export default NotePrintView;
