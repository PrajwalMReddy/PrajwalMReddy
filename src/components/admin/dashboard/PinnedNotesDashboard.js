import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContent } from '../../../utils/ContentContext';
import { renderMarkdownWithFootnotes } from '../../../utils/markdownUtils';
import {
    NOTES_API,
    formatUpdatedAt,
    generateNoteContent,
    blocksFromNote,
    BLOCK_TYPES,
} from '../notes/noteUtils';
import { NoteBlock, isWidgetEmpty } from '../notes/NoteWidgets';

const PinnedNotesDashboard = () => {
    const { t, formatNumber, language } = useContent();
    const navigate = useNavigate();
    const [pinnedNotes, setPinnedNotes] = useState([]);
    const [allNotes, setAllNotes] = useState([]);
    const [activeIndex, setActiveIndex] = useState(0);
    const [loading, setLoading] = useState(true);
    const [isExpanded, setIsExpanded] = useState(false);
    const [canExpand, setCanExpand] = useState(false);
    const contentRef = useRef(null);

    const loadPinnedNotes = useCallback(async () => {
        try {
            const response = await fetch(NOTES_API, {
                credentials: 'include',
            });
            if (!response.ok) return;
            const data = await response.json().catch(() => []);
            if (Array.isArray(data)) {
                const pinned = data.filter((n) => n.pinned === true && !n.archived);
                setAllNotes(data);
                setPinnedNotes(pinned);
            }
        } catch (err) {
            console.error(t('logs.pinnedNotesError'), err);
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        loadPinnedNotes();
    }, [loadPinnedNotes]);

    const activeNote = useMemo(() => {
        if (!pinnedNotes.length) return null;
        return pinnedNotes[Math.min(activeIndex, pinnedNotes.length - 1)];
    }, [pinnedNotes, activeIndex]);

    // Widgets with nothing in them are left out of this read-only view, and the grid rows
    // they leave empty are closed up so the note reads without gaps. The note is not changed.
    const blocks = useMemo(() => {
        if (!activeNote) return [];
        const placed = (blocksFromNote(activeNote) || [])
            .map((b, index) => ({
                ...b,
                position: b.position || { col: (index % 3) * 4 + 1, row: Math.floor(index / 3) * 6 + 1 },
            }))
            .filter((b) => b && !isWidgetEmpty(b));
        const usedRows = new Set();
        placed.forEach((b) => {
            const row = b.position.row || 1;
            const height = b.height || BLOCK_TYPES[b.type]?.height || 4;
            for (let r = row; r < row + height; r += 1) usedRows.add(r);
        });
        const rowMap = new Map([...usedRows].sort((a, b) => a - b).map((r, idx) => [r, idx + 1]));
        return placed.map((b) => ({ ...b, position: { ...b.position, row: rowMap.get(b.position.row || 1) || 1 } }));
    }, [activeNote]);

    const lowestRow = useMemo(() => {
        return (blocks || []).reduce((max, b) => {
            const row = b?.position?.row || 1;
            const height = b?.height || BLOCK_TYPES[b?.type]?.height || 4;
            return Math.max(max, row + height - 1);
        }, 1);
    }, [blocks]);

    const noteMarkdown = useMemo(() => {
        if (!activeNote) return '';
        if (Array.isArray(activeNote.blocks) && activeNote.blocks.length > 0) {
            return generateNoteContent(activeNote.blocks);
        }
        return activeNote.content || '';
    }, [activeNote]);

    useEffect(() => {
        const el = contentRef.current;
        if (!el) return;

        const checkOverflow = () => {
            const hasOverflow = el.scrollHeight > 240;
            setCanExpand(hasOverflow);
        };

        checkOverflow();
        const rafId = requestAnimationFrame(checkOverflow);

        let resizeObserver;
        if (typeof ResizeObserver !== 'undefined') {
            resizeObserver = new ResizeObserver(() => {
                checkOverflow();
            });
            resizeObserver.observe(el);
        }

        window.addEventListener('resize', checkOverflow);
        return () => {
            cancelAnimationFrame(rafId);
            if (resizeObserver) resizeObserver.disconnect();
            window.removeEventListener('resize', checkOverflow);
        };
    }, [blocks, noteMarkdown, activeIndex]);

    if (loading || !pinnedNotes.length || !activeNote) {
        return null;
    }

    return (
        <article className={`briefing-memo-document admin-pinned-note-widget ${canExpand && isExpanded ? 'is-expanded' : 'is-compact'}`} aria-label={t('admin.notesSection.pinnedNote')}>
            <header className="memo-masthead admin-pinned-header">
                <div className="memo-header-top admin-pinned-header-top">
                    <div className="admin-pinned-header-left">
                        <h2 className="memo-title" style={{ fontSize: '1.25rem', margin: 0, fontWeight: 700 }}>
                            {t('admin.notesSection.pinnedNotes')}
                        </h2>

                        {pinnedNotes.length === 1 ? (
                            <>
                                <span className="admin-pinned-header-separator" aria-hidden="true">·</span>
                                <span className="admin-pinned-active-title" title={activeNote.title || t('admin.notesSection.untitledNote')}>
                                    {activeNote.title || t('admin.notesSection.untitledNote')}
                                </span>
                            </>
                        ) : (
                            <div className="admin-events-view-toggle admin-pinned-tabs-toggle" data-shortcut="tabs" role="tablist" aria-label={t('admin.ui.pinnedNotesDashboard.pinnedNotesSelector')}>
                                {pinnedNotes.map((note, idx) => (
                                    <button
                                        key={note.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={idx === activeIndex}
                                        className={`admin-view-toggle-btn admin-pinned-tab-btn ${idx === activeIndex ? 'active' : ''}`}
                                        onClick={() => setActiveIndex(idx)}
                                        title={note.title || `${t('admin.notesSection.untitledNote')} ${formatNumber(idx + 1)}`}
                                    >
                                        <span className="admin-pinned-tab-text">
                                            {note.title || `${t('admin.notesSection.untitledNote')} ${formatNumber(idx + 1)}`}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="memo-actions admin-pinned-header-actions">
                        {activeNote.folder && (
                            <span className="admin-pinned-folder-pill" title={`/${activeNote.folder}`}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                                </svg>
                                /{activeNote.folder}
                            </span>
                        )}
                        <span className="admin-pinned-updated-at">
                            {formatUpdatedAt(activeNote.updatedAt, language, formatNumber)}
                        </span>
                        <a
                            href={`/admin/notes/${activeNote.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="admin-view-toggle-btn admin-pinned-action-btn"
                            title={t('admin.notesSection.openInNotes')}
                            aria-label={t('admin.notesSection.openInNotes')}
                        >
                            <span>{t('admin.notesSection.openInNotes')} ↗</span>
                        </a>
                    </div>
                </div>
            </header>

            <div className="admin-pinned-note-body">
                <div className={`admin-pinned-note-content-container ${canExpand ? (isExpanded ? 'is-expanded' : 'is-collapsed') : 'is-auto-fit'}`}>
                    <div className="admin-pinned-note-content" ref={contentRef}>
                        {blocks.length > 0 ? (
                            <div
                                className="admin-note-blocks admin-pinned-blocks"
                                style={{
                                    gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                                    gridTemplateRows: `repeat(${lowestRow}, minmax(28px, auto))`,
                                    gridAutoRows: 'minmax(28px, auto)',
                                }}
                            >
                                {blocks.map((block, index) => (
                                    <NoteBlock
                                        key={block.id || index}
                                        block={block}
                                        index={index}
                                        readOnly={true}
                                        notes={allNotes}
                                        currentTime={Date.now()}
                                    />
                                ))}
                            </div>
                        ) : noteMarkdown.trim() ? (
                            <div
                                className="admin-pinned-rendered-markdown"
                                dangerouslySetInnerHTML={{
                                    __html: renderMarkdownWithFootnotes(noteMarkdown),
                                }}
                            />
                        ) : (
                            <p className="admin-pinned-empty-text">
                                {t('admin.notesSection.widgetsDetail.emptyBlock')}
                            </p>
                        )}
                    </div>
                    {canExpand && !isExpanded && <div className="admin-pinned-note-fade" aria-hidden="true" />}
                </div>

                {canExpand && (
                    <div className="admin-pinned-expand-footer">
                        <button
                            type="button"
                            className="admin-pinned-expand-footer-btn"
                            onClick={() => setIsExpanded((prev) => !prev)}
                        >
                            <span>{isExpanded ? `▴ ${t('admin.notesSection.showLess')}` : `▾ ${t('admin.notesSection.showMore')}`}</span>
                        </button>
                    </div>
                )}
            </div>
        </article>
    );
};

export default PinnedNotesDashboard;
