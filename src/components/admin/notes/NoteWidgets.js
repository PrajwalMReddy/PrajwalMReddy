import React from 'react';
import { notePath } from '../../../utils/noteSlug';
import { siteHref } from '../../../utils/siteUrls';
import { createPortal } from 'react-dom';
import { useContent } from '../../../utils/ContentContext';
import {
    BLOCK_TYPES,
    CALLOUT_VARIANTS,
    CODE_LANGUAGES,
    getStatusKey,
    getCurrentMonthValue,
    getHabitCalendarDays,
    escapeHtml,
    getRichFieldHtml,
    getWidgetColor,
    readRichField,
    RICH_FIELD_KINDS,
    WIDGET_COLORS,
    getLinkHref,
    getNotePreview,
    getTextEditorHtml,
    highlightCode,
    katex,
    normalizeBlockSpan,
    STATUS_LABEL_KEYS,
    stripHtml,
} from './noteUtils';
import { MapWidget, SketchWidget, VoiceMemoWidget, WorldClockWidget } from './NoteMediaWidgets';
import NoteLinkEditor, { LinkGlyph, WarnGlyph, flashSources, linkErrorText } from './NoteLinkEditor';
import { CHART_MAX_POINTS, chartHtml, chartPoints, chartStyle, chartSummary, splitChartList } from './noteChart';
import { habitDays, habitDoneKeys, habitNote, isHabitDone, withHabitDay } from './noteHabits';
import { clockText, removeSession, sessionDay, setSessionNote, startTimeLog, stopTimeLog, timeLogRunningMs, timeLogSessions, timeLogStartedAt, timeLogTodayMs, timeLogWeekMs } from './noteTimeLog';
import { MAX_TABLE_COLUMNS, MAX_TABLE_ROWS, MIN_TABLE_ROWS, cellColor, changeTableShape, columnFormat, formatCellNumber } from './noteTables';
import { cellAddress, getInputSpec, isColumnFilled, linkFieldLabel, listInputs, parseCellAddress, resolveNoteLinks, tableCellInput, tableRows, toDisplayExpression } from './noteLinks';

export const CalloutIcon = ({ type = 'info', size = 15, className = '' }) => {
    switch (type) {
        case 'tip':
            return (
                <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    <path d="M12 8v3" />
                    <path d="M12 15h.01" />
                </svg>
            );
        case 'warning':
            return (
                <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
            );
        case 'danger':
            return (
                <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
            );
        case 'idea':
            return (
                <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
                    <path d="M9 18h6" />
                    <path d="M10 22h4" />
                </svg>
            );
        default:
            return (
                <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                </svg>
            );
    }
};

export const fitTextareaValue = (event) => {
    const textarea = event.currentTarget;
    const value = textarea.value;
    let low = 0;
    let high = value.length;
    let fitted = value;

    textarea.value = value;
    if (textarea.scrollHeight <= textarea.clientHeight) return value;

    while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        textarea.value = value.slice(0, middle);
        if (textarea.scrollHeight <= textarea.clientHeight) {
            fitted = textarea.value;
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }

    textarea.value = fitted;
    return fitted;
};

export const getTableRowCapacity = (block) => Math.max(2, (block.height || 3) - 2);
export const getTableColumnCount = (block) => Math.max(1, block.rows?.[0]?.length || 1);

export const resizeTableColumns = (block, columnCount, updateBlock) => {
    const nextColumnCount = Math.max(1, Math.min(8, Number(columnCount)));
    const rows = block.rows.map((row) =>
        Array.from({ length: nextColumnCount }, (_, index) => row[index] || '')
    );
    updateBlock(block.id, { rows });
};

export const resizeTableRows = (block, rowCount, updateBlock) => {
    const nextRowCount = Math.max(2, Math.min(getTableRowCapacity(block), Number(rowCount)));
    const columnCount = getTableColumnCount(block);
    const rows = Array.from(
        { length: nextRowCount },
        (_, index) => block.rows[index] || Array.from({ length: columnCount }, () => '')
    ).map((row) => Array.from({ length: columnCount }, (_, index) => row[index] || ''));
    updateBlock(block.id, { rows });
};

export const getFlashcards = (block) =>
    block.cards?.length ? block.cards : [{ front: block.label || '', back: block.text || '' }];

export const renderEquation = (value) =>
    katex.renderToString(value || '', {
        displayMode: true,
        throwOnError: false,
    });

// Checklist items: the `todos` array, or (for older notes) one item per line of `text`.
export const getTodoItems = (block) => {
    if (Array.isArray(block.todos)) return block.todos;
    const lines = String(block.text || '').split('\n');
    const isAllChecked = Boolean(block.checked || block.completed);
    const items = lines
        .map((line, idx) => {
            const match = line.match(/^\s*-\s*\[([ xX])\]\s*(.*)$/);
            if (match) return { id: `legacy-${idx}`, text: match[2], checked: match[1].toLowerCase() === 'x' };
            return { id: `legacy-${idx}`, text: line.replace(/^\s*-\s*/, ''), checked: isAllChecked };
        })
        .filter((item, idx, all) => item.text.trim() || all.length === 1);
    return items.length ? items : [{ id: 'legacy-0', text: '', checked: false }];
};

const hasText = (value) => Boolean(String(value ?? '').trim());

// True when a widget holds nothing worth showing on a read-only page (the pinned-note
// dashboard), so it can be left out instead of rendering empty boxes and placeholders.
export const isWidgetEmpty = (block) => {
    switch (block.type) {
        case 'divider':
        case 'status':
            return false;
        case 'text':
            return !hasText(stripHtml(block.text || ''));
        case 'heading':
            return !hasText(block.text) && !hasText(block.label);
        case 'quote':
        case 'code':
        case 'equation':
            return !hasText(block.text);
        case 'callout':
            return !hasText(block.text) && !hasText(block.label);
        case 'list':
            return !hasText(block.label) && !String(block.text || '').split('\n').some(hasText);
        case 'todo':
            return !hasText(block.label) && !getTodoItems(block).some((item) => hasText(item.text));
        case 'link':
            return !hasText(block.label) && !hasText(block.url);
        case 'note_link':
            return !hasText(block.linkedNote);
        case 'image':
            return !hasText(block.url);
        case 'table':
            return !hasText(block.label) && !(block.rows || []).some((row) => (row || []).some(hasText));
        case 'date':
            return !hasText(block.date);
        case 'countdown':
            return !hasText(block.dateTime);
        case 'chart':
            return chartPoints(block).length === 0;
        case 'picker':
            return !hasText(block.pickerChoice) && !hasText(block.pickerOptions);
        case 'flashcards':
            return !getFlashcards(block).some((card) => hasText(card.front) || hasText(card.back));
        case 'timeline':
            return !(block.timelineEvents || []).some((ev) => ev && (hasText(ev.title) || hasText(ev.date) || hasText(ev.desc)));
        case 'habit':
            return !hasText(block.label) && !Object.keys(habitDays(block)).length;
        case 'time_log':
            return !hasText(block.label) && !timeLogSessions(block).length && !timeLogStartedAt(block);
        case 'toggle':
            return !hasText(block.label) && !block.toggleOn;
        case 'progress':
            return !hasText(block.label) && !Number(block.value);
        case 'counter':
            return !hasText(block.label) && !Number(block.counterValue);
        case 'rating':
            return !hasText(block.label) && !Number(block.rating);
        case 'world_clock':
            return !(block.clocks || []).some((clock) => clock && hasText(clock.zone));
        case 'voice':
            return !hasText(block.mediaId);
        case 'sketch':
            return !(block.strokes || []).some((stroke) => Array.isArray(stroke?.p) && stroke.p.length >= 2);
        case 'map':
            return !(block.pins || []).some((pin) => pin && Number.isFinite(Number(pin.lat)) && Number.isFinite(Number(pin.lng)));
        default:
            return !hasText(block.text) && !hasText(block.label);
    }
};

const newItemId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

// Focuses the input at `index` inside a widget once React has rendered it.
const focusItem = (blockId, selector, index) => {
    window.requestAnimationFrame(() => {
        const block = document.querySelector(`.admin-note-block[data-block-id="${blockId}"]`);
        const inputs = block ? block.querySelectorAll(selector) : [];
        const target = inputs[Math.max(0, Math.min(index, inputs.length - 1))];
        if (target) {
            target.focus();
            const end = target.value?.length || 0;
            try {
                target.setSelectionRange(end, end);
            } catch (error) {
                // Inputs such as type=date have no selection range.
            }
        }
    });
};

const getHostLabel = (url) => {
    const value = String(url || '').trim();
    if (!value) return '';
    try {
        const parsed = new URL(getLinkHref(value));
        return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname !== '/' ? parsed.pathname : ''}`;
    } catch (error) {
        return value;
    }
};

// Widgets whose look changes as time passes, with no edit: they show the time (countdown,
// world clock, the habit tracker's today, a running time log) or have linked values, which may read it.
const TIME_WIDGET_TYPES = new Set(['countdown', 'world_clock', 'habit', 'time_log']);
export const isTimeDependentBlock = (block) =>
    Boolean(block) && (TIME_WIDGET_TYPES.has(block.type) || (block.links && Object.keys(block.links).length > 0));

// Lays a note's widgets out for a read-only view (the pinned note on the dashboard, the PDF):
// empty widgets are left out and the grid rows they leave empty are closed up. The note is not changed.
export const layoutReadOnlyBlocks = (sourceBlocks, { now = Date.now(), definitions = '' } = {}) => {
    // Linked fields show their computed values; a broken link shows its error instead.
    const { blocks: linkedBlocks, results: linkResults } = resolveNoteLinks(sourceBlocks || [], { now, definitions });
    const placed = linkedBlocks
        .map((b, index) => ({
            ...b,
            position: b.position || { col: (index % 3) * 4 + 1, row: Math.floor(index / 3) * 6 + 1 },
        }))
        .filter((b) => b && !isWidgetEmpty(b));
    // Read-only views (pinned card, PDF) use the editor's grid: same columns, row
    // height and widget sizes. Only rows no widget touches are dropped.
    const usedRows = new Set();
    placed.forEach((b) => {
        const row = b.position.row || 1;
        const height = b.height || BLOCK_TYPES[b.type]?.height || 4;
        for (let r = row; r < row + height; r += 1) usedRows.add(r);
    });
    const rowMap = new Map([...usedRows].sort((a, b) => a - b).map((r, idx) => [r, idx + 1]));
    const blocks = placed.map((b) => ({ ...b, position: { ...b.position, row: rowMap.get(b.position.row || 1) || 1 } }));
    return { blocks, lowestRow: Math.max(1, usedRows.size), linkResults };
};

const TIMELINE_STATUS_CYCLE = { pending: 'in-progress', 'in-progress': 'completed', completed: 'pending' };
const TIMELINE_STATUS_LABEL = { pending: 'notStarted', 'in-progress': 'inProgress', completed: 'done' };

// Read-only views (the pinned note, PDFs) turn web addresses in widget text into links that
// open in a new tab. Matches http(s):// and www. addresses, leaving off trailing punctuation.
const URL_PATTERN = /\b((?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)\]'])/gi;
const externalHref = (url) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

// For plain-text fields (list items, milestones, captions, flashcards).
export const LinkifiedText = ({ text }) => {
    const value = String(text ?? '');
    const parts = [];
    let last = 0;
    value.replace(URL_PATTERN, (match, url, offset) => {
        if (offset > last) parts.push(value.slice(last, offset));
        parts.push(
            <a
                key={offset}
                className="admin-nw-autolink"
                href={externalHref(url)}
                target="_blank"
                rel="noopener noreferrer"
                // A link inside something clickable (a flashcard) only opens the link
                onClick={(event) => event.stopPropagation()}
            >
                {url}
            </a>
        );
        last = offset + match.length;
        return match;
    });
    if (!parts.length) return value;
    if (last < value.length) parts.push(value.slice(last));
    return <>{parts}</>;
};

// For stored HTML (text, callout, quote, table cells): links found in the text are wrapped,
// and links already there open in a new tab.
export const linkifyHtml = (html) => {
    if (!html || typeof document === 'undefined') return html;
    const box = document.createElement('div');
    box.innerHTML = html;
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.parentElement?.closest('a, code, pre') && URL_PATTERN.test(node.textContent)) textNodes.push(node);
        URL_PATTERN.lastIndex = 0;
    }
    textNodes.forEach((node) => {
        const fragment = document.createDocumentFragment();
        const value = node.textContent;
        let last = 0;
        value.replace(URL_PATTERN, (match, url, offset) => {
            if (offset > last) fragment.appendChild(document.createTextNode(value.slice(last, offset)));
            const link = document.createElement('a');
            link.href = externalHref(url);
            link.textContent = url;
            link.className = 'admin-nw-autolink';
            fragment.appendChild(link);
            last = offset + match.length;
            return match;
        });
        if (last < value.length) fragment.appendChild(document.createTextNode(value.slice(last)));
        node.replaceWith(fragment);
    });
    box.querySelectorAll('a[href]').forEach((link) => {
        if (/^(https?:|mailto:|tel:)/i.test(link.getAttribute('href'))) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
    });
    return box.innerHTML;
};

export const NoteBlock = ({
    block,
    index,
    updateBlock,
    removeBlock,
    startBlockDrag,
    updateDropPreview,
    finishBlockDrag,
    startBlockResize,
    updateBlockResize,
    finishBlockResize,
    draggingBlockId,
    isGrouped = false,
    notes = [],
    selectedId,
    selectNote,
    editingLinkId,
    setEditingLinkId = () => {},
    linkClickTimerRef,
    editingFlashcardId,
    setEditingFlashcardId = () => {},
    editingImageId,
    setEditingImageId = () => {},
    imageErrors = {},
    setImageErrors = () => {},
    editingEquationId,
    setEditingEquationId = () => {},
    editingNoteLinkId,
    setEditingNoteLinkId = () => {},
    currentTime = Date.now(),
    unlockCountdownAudio,
    setActiveTextBlockId,
    saveTextSelection,
    tableToolsSlot = null,
    readOnly = false,
    // Linked fields: this widget's link results, and the note's (stored) widgets to pick from.
    linkResults = null,
    noteBlocks = [],
    noteDefinitions = '',
}) => {
    const { t, formatNumber, formatDate, formatTime, language } = useContent();
    const localTimerRef = React.useRef(null);
    const clickTimerRef = linkClickTimerRef || localTimerRef;
    // Read-only views (the pinned-note dashboard) flip and page flashcards locally, without saving.
    const [localCard, setLocalCard] = React.useState({ index: 0, flipped: false });
    // Widgets with an edit form (link, image, note link, flashcards, equation) go back to their
    // resting view as soon as the user clicks anywhere outside the widget, focused or not.
    // A chart's data form is open in this widget only, so its state lives here.
    const [editingChart, setEditingChart] = React.useState(false);
    // The day a habit widget shows the note of (clicking a day selects it; Shift- or Alt-click
    // selects it without ticking it).
    const [selectedHabitDay, setSelectedHabitDay] = React.useState('');
    // A running time log ticks on its own, each tick on a whole second since Start, so the clock
    // turns over exactly a second after Start instead of whenever the note's shared clock ticks.
    const timeLogStart = block.type === 'time_log' ? timeLogStartedAt(block) : null;
    const [timeLogNow, setTimeLogNow] = React.useState(() => Date.now());
    React.useEffect(() => {
        if (!timeLogStart) return undefined;
        let timer;
        const tick = () => {
            const now = Date.now();
            setTimeLogNow(now);
            timer = window.setTimeout(tick, 1000 - ((now - timeLogStart) % 1000) + 5);
        };
        tick();
        return () => window.clearTimeout(timer);
    }, [timeLogStart]);
    // A chart is drawn at the size of its box, in pixels, so its text keeps one size however big
    // the widget is. (clientWidth ignores the canvas zoom, which scales the drawing as a whole.)
    const [chartSize, setChartSize] = React.useState(null);
    const chartObserver = React.useRef(null);
    const chartBoxRef = React.useCallback((node) => {
        chartObserver.current?.disconnect();
        chartObserver.current = null;
        if (!node || typeof ResizeObserver === 'undefined') return;
        const measure = () => {
            const width = node.clientWidth;
            const height = node.clientHeight;
            setChartSize((cur) => (cur && Math.abs(cur.width - width) < 1 && Math.abs(cur.height - height) < 1 ? cur : { width, height }));
        };
        chartObserver.current = new ResizeObserver(measure);
        chartObserver.current.observe(node);
        measure();
    }, []);
    const isEditingHere =
        !readOnly &&
        (editingChart || [editingLinkId, editingImageId, editingNoteLinkId, editingFlashcardId, editingEquationId].includes(block.id));
    React.useEffect(() => {
        if (!isEditingHere) return undefined;
        const closeIfOutside = (event) => {
            const own = document.querySelector(`.admin-note-block[data-block-id="${block.id}"]`);
            if (own && own.contains(event.target)) return;
            setEditingLinkId((cur) => (cur === block.id ? null : cur));
            setEditingImageId((cur) => (cur === block.id ? null : cur));
            setEditingNoteLinkId((cur) => (cur === block.id ? null : cur));
            setEditingFlashcardId((cur) => (cur === block.id ? null : cur));
            setEditingEquationId((cur) => (cur === block.id ? null : cur));
            setEditingChart(false);
        };
        document.addEventListener('pointerdown', closeIfOutside);
        return () => document.removeEventListener('pointerdown', closeIfOutside);
    }, [isEditingHere, block.id]); // eslint-disable-line react-hooks/exhaustive-deps
    // A widget's body scrolls only when something in it is really cut off. A pixel or two of
    // overflow (a large number's glyphs, rounding) hides nothing, so it gets no scrollbar.
    React.useEffect(() => {
        const root = document.querySelector(`.admin-note-block[data-block-id="${block.id}"]`);
        if (!root || typeof ResizeObserver === 'undefined') return undefined;
        let frame = 0;
        const watched = new WeakSet();
        let resize = null;
        const check = () => {
            frame = 0;
            root.querySelectorAll('.admin-nw-body').forEach((body) => {
                // The body and what it holds: content can grow (an image loading) inside a body
                // whose own size stays put.
                [body, ...body.children].forEach((el) => {
                    if (watched.has(el)) return;
                    watched.add(el);
                    resize.observe(el);
                });
                const fits = body.scrollHeight - body.clientHeight <= 2 && body.scrollWidth - body.clientWidth <= 2;
                if (fits) body.dataset.fits = '';
                else delete body.dataset.fits;
            });
        };
        const schedule = () => {
            if (!frame) frame = window.requestAnimationFrame(check);
        };
        resize = new ResizeObserver(schedule);
        const mutation = new MutationObserver(schedule);
        resize.observe(root);
        mutation.observe(root, { childList: true, subtree: true, characterData: true });
        schedule();
        return () => {
            window.cancelAnimationFrame(frame);
            resize.disconnect();
            mutation.disconnect();
        };
    }, [block.id]);
    const type = BLOCK_TYPES[block.type] || BLOCK_TYPES.text;
    const blockPlaceholder = t(`admin.notesSection.placeholders.${block.type}`);
    const typeName = t(`admin.notesSection.blockTypes.${block.type}`);
    const position = block.position || {
        col: (index % 3) * 4 + 1,
        row: Math.floor(index / 3) * 6 + 1,
    };
    const statusKey = block.type === 'status' ? getStatusKey(block.status) : '';
    const set = (changes) => updateBlock?.(block.id, changes);

    /* ---------- shared building blocks ---------- */

    const renderTitle = (placeholder, { value = block.label, field = 'label', ariaLabel } = {}) => {
        if (readOnly) {
            return String(value || '').trim() ? <div className="admin-nw-title">{value}</div> : null;
        }
        return (
            <input
                className="admin-nw-title"
                value={value || ''}
                placeholder={placeholder}
                aria-label={ariaLabel || placeholder}
                onChange={(event) => set({ [field]: event.target.value })}
            />
        );
    };

    const renderShell = ({ title = null, actions = null, body = null, footer = null, className = '', bodyClassName = '' }) => (
        <div className={`admin-nw admin-nw-type-${block.type}${className ? ` ${className}` : ''}`}>
            {(title || actions) && (
                <div className="admin-nw-head">
                    {title || <span className="admin-nw-head-spacer" />}
                    {actions && <div className="admin-nw-actions">{actions}</div>}
                </div>
            )}
            {body !== null && body !== false && (
                <div className={`admin-nw-body${bodyClassName ? ` ${bodyClassName}` : ''}`}>{body}</div>
            )}
            {footer && <div className="admin-nw-foot">{footer}</div>}
        </div>
    );

    const iconButton = (label, glyph, onClick, { disabled = false, className = '' } = {}) => (
        <button
            type="button"
            className={`admin-nw-icon-btn${className ? ` ${className}` : ''}`}
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            title={label}
        >
            {glyph}
        </button>
    );

    const emptyHint = (text) => <div className="admin-nw-empty">{text}</div>;

    /* ---------- linked fields ---------- */

    const [linkEditor, setLinkEditor] = React.useState(null); // { input, anchor }
    // A table's last selected cell ("B2", or a header such as "B1"): the link button opens at it.
    const [selectedCell, setSelectedCell] = React.useState(null);
    // The cell to edit once a row or column change has been drawn ([row, col]). The edited cell is
    // left first: a focused cell isn't redrawn, so it would keep showing what used to be there.
    const pendingCellFocus = React.useRef(null);
    React.useLayoutEffect(() => {
        if (!pendingCellFocus.current) return;
        const [r, c] = pendingCellFocus.current;
        const target = document.querySelector(`.admin-note-block[data-block-id="${block.id}"] .admin-nw-table`)?.rows[r]?.cells[c]?.querySelector('.admin-nw-table-cell');
        if (!target) return;
        pendingCellFocus.current = null;
        placeCaret(target, true);
    });
    const linkableInputs = listInputs(block);
    const linkOf = (input) => (block.links?.[input] ? linkResults?.[input] || { expression: block.links[input] } : null);
    const linkFieldName = (input) => linkFieldLabel(t, input);
    const linkTip = (link) => {
        const shown = toDisplayExpression(noteBlocks, link.expression);
        return link.error ? `${linkErrorText(t, link.error)} · ${shown}` : shown;
    };
    const inputNames = Object.keys(linkableInputs);
    // A table lists its linked cells; the selected cell joins them, first, before it is linked.
    const selectedCellInput = selectedCell && tableCellInput(block, selectedCell) === selectedCell ? selectedCell : null;
    if (selectedCellInput && !inputNames.includes(selectedCellInput)) inputNames.unshift(selectedCellInput);
    const linkedNames = inputNames.filter((input) => block.links?.[input]);
    const firstLinkField = selectedCellInput || linkedNames[0] || inputNames[0];
    const openLinkEditor = (input, anchor) => {
        if (block.links?.[input]) flashSources(noteBlocks, block.links[input]);
        setLinkEditor({ input, anchor });
    };
    const unlinkField = (input) => {
        const result = linkResults?.[input];
        const { [input]: removed, ...rest } = block.links || {};
        const spec = getInputSpec(block, input);
        // The field keeps the last value the link gave it.
        // Applied to the stored widget, so other linked fields' computed values aren't saved with it.
        const stored = noteBlocks?.find((b) => b.id === block.id) || block;
        set({ links: Object.keys(rest).length ? rest : undefined, ...(result && !result.error && spec ? spec.apply(result.value, stored) : {}) });
        setLinkEditor(null);
    };
    // One link button per widget, beside its colour dot. The editor it opens switches between
    // the widget's linkable fields, starting at the first linked one.
    const widgetLinkButton = () => {
        const label = linkedNames.length
            ? t('admin.notesSection.links.editLinks', { fields: linkedNames.map(linkFieldName).join(', ') })
            : t('admin.notesSection.links.linkWidget');
        return (
            <button
                type="button"
                className={`admin-nw-link-btn${linkedNames.length ? ' is-on' : ''}`}
                aria-label={label}
                title={label}
                aria-haspopup="dialog"
                aria-expanded={Boolean(linkEditor)}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => (linkEditor ? setLinkEditor(null) : openLinkEditor(firstLinkField, event.currentTarget))}
                data-no-drag
            >
                <LinkGlyph size={11} />
            </button>
        );
    };
    // A linked field shows its computed value (or the error), with the expression on hover.
    // The widget's one link button is the only link icon; editing goes through it.
    const renderLinkable = (input, control, linkedDisplay = control) => {
        const link = linkOf(input);
        if (readOnly) {
            return link?.error ? (
                <span className="admin-nw-linked is-error">
                    <WarnGlyph />
                    <span>{linkErrorText(t, link.error)}</span>
                </span>
            ) : (
                control
            );
        }
        if (!linkableInputs[input] || !link) return control;
        return (
            <span className={`admin-nw-linked${link.error ? ' is-error' : ''}`} title={linkTip(link)}>
                {link.error ? (
                    <>
                        <WarnGlyph />
                        <span className="admin-nw-linked-error">{linkErrorText(t, link.error)}</span>
                    </>
                ) : (
                    linkedDisplay
                )}
            </span>
        );
    };
    const isLinked = (input) => Boolean(block.links?.[input]);
    // A field given by a link shows the computed value and can't be typed in; a broken link
    // shows its error in place of the field.
    const lockedBy = (input) => !readOnly && isLinked(input);
    const linkError = (input) => (linkOf(input)?.error ? renderLinkable(input, null) : null);
    const lockedTitle = (input) => (lockedBy(input) ? linkTip(linkOf(input)) : undefined);

    // A field that takes the toolbar's formatting. Its editor id is "<block id>::<field>", and
    // data-rich-kind tells the toolbar which tools apply: inline (bold, italic, underline,
    // strike) or block (those plus lists and alignment).
    // `shown(value)` gives the text to show while the field isn't being edited (a table cell's
    // number format, "$40.00"), or null to show the value as typed. Editing shows what was typed.
    const renderRichField = ({ field, value, onChange, kind = RICH_FIELD_KINDS.block, className = '', placeholder = '', ariaLabel = '', as: Tag = 'div', locked = false, title, shown }) => {
        const displayHtml = (raw) => {
            const text = shown ? shown(raw) : null;
            return text === null || text === undefined ? getRichFieldHtml(raw) : escapeHtml(text);
        };
        if (readOnly || locked) {
            return <Tag className={className} title={title} dangerouslySetInnerHTML={{ __html: linkifyHtml(displayHtml(value)) }} />;
        }
        const editorId = `${block.id}::${field}`;
        const select = () => saveTextSelection?.(editorId);
        return (
            <div
                className={`admin-nw-rich ${className}`}
                contentEditable
                suppressContentEditableWarning
                ref={(element) => {
                    if (!element || document.activeElement === element) return;
                    const html = displayHtml(value);
                    if (element.innerHTML !== html) element.innerHTML = html;
                }}
                data-text-editor-id={editorId}
                data-rich-kind={kind}
                role="textbox"
                aria-multiline="true"
                aria-label={ariaLabel || placeholder}
                data-placeholder={placeholder}
                onFocus={(event) => {
                    const element = event.currentTarget;
                    const typed = getRichFieldHtml(value);
                    if (shown && element.innerHTML !== typed) {
                        element.innerHTML = typed;
                        const range = document.createRange();
                        range.selectNodeContents(element);
                        range.collapse(false);
                        window.getSelection().removeAllRanges();
                        window.getSelection().addRange(range);
                    }
                    setActiveTextBlockId?.(editorId);
                    select();
                }}
                onBlur={shown ? (event) => {
                    const element = event.currentTarget;
                    const html = displayHtml(readRichField(element));
                    if (element.innerHTML !== html) element.innerHTML = html;
                } : undefined}
                // A one-line field (a table cell) takes a new line only with Shift+Enter.
                onKeyDown={kind === RICH_FIELD_KINDS.inline ? (event) => {
                    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    if (event.shiftKey) document.execCommand('insertLineBreak');
                } : undefined}
                onKeyUp={select}
                onMouseUp={select}
                onInput={(event) => onChange(readRichField(event.currentTarget))}
            />
        );
    };

    /* ---------- helpers for individual widgets ---------- */

    const getCountdownParts = (dateTime) => {
        if (!dateTime) return null;
        const target = new Date(dateTime).getTime();
        if (Number.isNaN(target)) return null;
        const totalSeconds = Math.max(0, Math.floor((target - currentTime) / 1000));
        return {
            days: Math.floor(totalSeconds / 86400),
            hours: String(Math.floor((totalSeconds % 86400) / 3600)).padStart(2, '0'),
            minutes: String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0'),
            seconds: String(totalSeconds % 60).padStart(2, '0'),
            isExpired: totalSeconds === 0,
        };
    };

    const openLink = (event, url) => {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (!url) return;
        window.clearTimeout(clickTimerRef.current);
        clickTimerRef.current = window.setTimeout(() => {
            window.open(getLinkHref(url), '_blank', 'noopener,noreferrer');
        }, 250);
    };

    // Lists and checklists: Enter adds an item below, Backspace on an empty item removes it.
    const handleItemKeys = (event, itemIndex, count, { add, remove, selector }) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            add(itemIndex + 1);
            focusItem(block.id, selector, itemIndex + 1);
        } else if (event.key === 'Backspace' && event.currentTarget.value === '' && count > 1) {
            event.preventDefault();
            remove(itemIndex);
            focusItem(block.id, selector, itemIndex - 1);
        }
    };

    // Edit forms (link, image, note link, flashcard, equation) all close the same way:
    // Enter or Escape, or clicking away.
    const closeOnKeys = (close) => (event) => {
        if ((event.key === 'Enter' && !event.nativeEvent.isComposing) || event.key === 'Escape') {
            event.preventDefault();
            close();
        }
    };

    /* ---------- widgets ---------- */

    // A number as a widget shows it: at most that many decimal places, without trailing zeros,
    // so 39.2 stays 39.2, 40 stays 40 and 0.1 + 0.2 shows 0.3.
    const shownNumber = (value, places) => formatNumber(String(Math.round((Number(value) || 0) * 10 ** places) / 10 ** places));
    const decimalsOf = (value) => (String(value).split('.')[1] || '').length;
    // A counter shows 2 decimal places, or as many as its step has (up to 6).
    const counterPlaces = Math.min(6, Math.max(2, decimalsOf(block.counterStep ?? 1)));
    const stepCounter = (direction) =>
        set({ counterValue: Math.round(((Number(block.counterValue) || 0) + direction * (Number(block.counterStep) || 1)) * 1e6) / 1e6 });

    const renderCounter = () =>
        renderShell({
            title: renderTitle(blockPlaceholder),
            body: (
                <div className="admin-nw-counter" aria-label={t('admin.ui.noteWidgets.counterControls')}>
                    {!readOnly && !isLinked('value') &&
                        iconButton(t('admin.ui.noteWidgets.decreaseCounter'), '−', () => stepCounter(-1),
                            { className: 'is-round' }
                        )}
                    {renderLinkable(
                        'value',
                        <div className="admin-nw-counter-value" aria-live="polite">
                            {shownNumber(block.counterValue ?? 0, counterPlaces)}
                        </div>
                    )}
                    {!readOnly && !isLinked('value') &&
                        iconButton(t('admin.ui.noteWidgets.increaseCounter'), '+', () => stepCounter(1),
                            { className: 'is-round' }
                        )}
                </div>
            ),
            bodyClassName: 'is-centered',
            footer: readOnly || isLinked('value') ? null : (
                <>
                    <label className="admin-nw-inline-field">
                        <span>{t('admin.notesSection.widgetsDetail.stepSize')}</span>
                        <input
                            type="number"
                            min="0"
                            step="any"
                            className="admin-nw-input is-number"
                            value={block.counterStep || 1}
                            aria-label={t('admin.ui.noteWidgets.counterStepSize')}
                            onChange={(event) => {
                                const step = Number(event.target.value);
                                set({ counterStep: step > 0 ? step : 1 });
                            }}
                        />
                    </label>
                    <button
                        type="button"
                        className="admin-nw-btn"
                        onClick={() => set({ counterValue: 0 })}
                        disabled={!block.counterValue}
                    >
                        {t('admin.notesSection.widgetsDetail.reset')}
                    </button>
                </>
            ),
        });

    const renderPicker = () => {
        const options = String(block.pickerOptions || '')
            .split('\n')
            .map((opt) => opt.trim())
            .filter(Boolean);
        const optionRows = block.pickerOptions ? String(block.pickerOptions).split('\n') : [''];
        const writeOptions = (next) => set({ pickerOptions: next.join('\n') });
        const addOption = (at) => writeOptions([...optionRows.slice(0, at), '', ...optionRows.slice(at)]);
        const removeOption = (at) =>
            writeOptions(optionRows.length === 1 ? [''] : optionRows.filter((_, idx) => idx !== at));
        // Linked options show as chips: Pick still works, but they can't be typed in.
        const fixed = readOnly || isLinked('options');
        return renderShell({
            title: renderTitle(blockPlaceholder),
            actions: readOnly ? null : (
                <>
                    <button
                        type="button"
                        className="admin-nw-btn is-primary"
                        disabled={!options.length}
                        onClick={() => set({ pickerChoice: options[Math.floor(Math.random() * options.length)] })}
                    >
                        {t('admin.notesSection.widgetsDetail.pick')}
                    </button>
                    {!fixed && iconButton(t('admin.notesSection.widgetsDetail.addOption'), '+', () => {
                        addOption(optionRows.length);
                        focusItem(block.id, '.admin-nw-option-input', optionRows.length);
                    })}
                </>
            ),
            body: (
                <>
                    <div className="admin-nw-caption">{t('admin.notesSection.widgetsDetail.result')}</div>
                    <div className={`admin-nw-picker-result${block.pickerChoice ? '' : ' is-empty'}`} aria-live="polite">
                        {block.pickerChoice || t('admin.notesSection.widgetsDetail.noChoiceYet')}
                    </div>
                    {(!fixed || options.length > 0) && (
                        <div className="admin-nw-caption">{t('admin.notesSection.widgetsDetail.options')}</div>
                    )}
                    {linkError('options') || (fixed ? (
                        options.length > 0 && (
                            <div className="admin-nw-chips" title={lockedTitle('options')}>
                                {options.map((opt, idx) => (
                                    <span key={`${opt}-${idx}`} className={`admin-nw-chip${opt === block.pickerChoice ? ' is-active' : ''}`}>
                                        {opt}
                                    </span>
                                ))}
                            </div>
                        )
                    ) : (
                        // Options are edited like list items: Enter adds one, Backspace on an
                        // empty one removes it, × removes it. Stored one per line, as before.
                        <ul className="admin-nw-items" aria-label={t('admin.ui.noteWidgets.pickerOptions')}>
                            {optionRows.map((opt, idx) => (
                                <li className="admin-nw-item" key={`${block.id}-opt-${idx}`}>
                                    <span className="admin-nw-item-marker" aria-hidden="true">•</span>
                                    <input
                                        className="admin-nw-item-input admin-nw-option-input"
                                        value={opt}
                                        placeholder={t('admin.notesSection.widgetsDetail.option')}
                                        aria-label={`${t('admin.notesSection.widgetsDetail.option')} ${formatNumber(idx + 1)}`}
                                        onChange={(event) => {
                                            const next = [...optionRows];
                                            next[idx] = event.target.value;
                                            writeOptions(next);
                                        }}
                                        onKeyDown={(event) =>
                                            handleItemKeys(event, idx, optionRows.length, {
                                                add: addOption,
                                                remove: removeOption,
                                                selector: '.admin-nw-option-input',
                                            })
                                        }
                                    />
                                    {iconButton(
                                        `${t('admin.notesSection.widgetsDetail.removeOption')} ${formatNumber(idx + 1)}`,
                                        '×',
                                        () => removeOption(idx),
                                        { className: 'admin-nw-item-remove' }
                                    )}
                                </li>
                            ))}
                        </ul>
                    ))}
                </>
            ),
        });
    };

    const renderProgress = () => {
        const value = Math.max(0, Math.min(100, Number(block.value) || 0));
        // One decimal place: 39.2%, and 40% for a whole number.
        const shown = shownNumber(value, 1);
        return renderShell({
            title: renderTitle(blockPlaceholder),
            actions: renderLinkable(
                'percent',
                readOnly ? (
                    <span className="admin-nw-meta is-strong">{shown}%</span>
                ) : (
                    <label className="admin-nw-inline-field">
                        <input
                            className="admin-nw-input is-number"
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            value={block.value ?? 0}
                            aria-label={t('admin.ui.noteWidgets.progressPercentage')}
                            onChange={(event) => set({ value: Math.max(0, Math.min(100, Number(event.target.value) || 0)) })}
                        />
                        <span>%</span>
                    </label>
                ),
                <span className="admin-nw-meta is-strong">{shown}%</span>
            ),
            body: (
                <div
                    className={`admin-nw-progress${value >= 100 ? ' is-complete' : ''}`}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={value}
                    aria-label={`${block.label || typeName}: ${shown}%`}
                >
                    <div className="admin-nw-progress-fill" style={{ width: `${value}%` }} />
                </div>
            ),
            bodyClassName: 'is-centered',
        });
    };

    const renderLink = () => {
        const hasContent = Boolean(String(block.label || '').trim() || String(block.url || '').trim());
        const isEditing = !readOnly && (editingLinkId === block.id || !hasContent);
        if (isEditing) {
            return (
                <div
                    className="admin-nw admin-nw-type-link"
                    onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setEditingLinkId(null);
                    }}
                >
                    <div className="admin-nw-body admin-nw-stack">
                        {renderLinkable(
                            'text',
                            <input
                                autoFocus={editingLinkId === block.id}
                                className="admin-nw-input"
                                value={block.label || ''}
                                placeholder={blockPlaceholder}
                                aria-label={blockPlaceholder}
                                onChange={(event) => {
                                    setEditingLinkId(block.id);
                                    set({ label: event.target.value });
                                }}
                                onKeyDown={closeOnKeys(() => setEditingLinkId(null))}
                            />,
                            <span className="admin-nw-linked-value">{block.label}</span>
                        )}
                        {renderLinkable(
                            'url',
                            <input
                            className="admin-nw-input"
                            type="url"
                            value={block.url || ''}
                            placeholder="https://example.com"
                            aria-label={t('admin.ui.noteWidgets.linkUrl')}
                            onChange={(event) => {
                                setEditingLinkId(block.id);
                                set({ url: event.target.value });
                            }}
                            onKeyDown={closeOnKeys(() => setEditingLinkId(null))}
                        />,
                            <span className="admin-nw-linked-value">{block.url}</span>
                        )}
                    </div>
                </div>
            );
        }
        if (!hasContent) return renderShell({ body: emptyHint(typeName) });
        const title = String(block.label || '').trim() || getHostLabel(block.url);
        const subtitle = String(block.label || '').trim() ? getHostLabel(block.url) : '';
        return renderShell({
            body: (
                <div className="admin-nw-card">
                    <span className="admin-nw-card-icon" aria-hidden="true">↗</span>
                    <div className="admin-nw-card-text">
                        {block.url ? (
                            <a
                                className="admin-nw-card-title"
                                href={getLinkHref(block.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={readOnly ? undefined : (event) => openLink(event, block.url)}
                                onDoubleClick={
                                    readOnly
                                        ? undefined
                                        : (event) => {
                                            event.preventDefault();
                                            window.clearTimeout(clickTimerRef.current);
                                            setEditingLinkId(block.id);
                                        }
                                }
                                title={block.url}
                            >
                                {title}
                            </a>
                        ) : (
                            <span className="admin-nw-card-title">{title}</span>
                        )}
                        {subtitle && <span className="admin-nw-card-sub">{subtitle}</span>}
                    </div>
                    {!readOnly &&
                        iconButton(t('admin.actions.edit'), '✎', () => setEditingLinkId(block.id), { className: 'admin-nw-card-edit' })}
                </div>
            ),
            bodyClassName: 'is-centered',
        });
    };

    const renderDate = () => {
        const shown = block.date ? <div className="admin-nw-big-text">{formatDate(block.date, { month: 'long' })}</div> : emptyHint('—');
        return renderShell({
            title: renderTitle(blockPlaceholder),
            body: renderLinkable(
                'date',
                readOnly ? (
                    shown
                ) : (
                    <input
                        className="admin-nw-input"
                        type="date"
                        value={block.date || ''}
                        aria-label={t('admin.ui.noteWidgets.noteDate')}
                        onChange={(event) => set({ date: event.target.value })}
                    />
                ),
                shown
            ),
            bodyClassName: 'is-centered',
        });
    };

    const renderList = () => {
        const numbered = block.listStyle === 'numbered';
        const items = block.text ? String(block.text).split('\n') : [''];
        const writeItems = (next) => set({ text: next.join('\n') });
        const addItem = (at) => writeItems([...items.slice(0, at), '', ...items.slice(at)]);
        const removeItem = (at) => (items.length === 1 ? writeItems(['']) : writeItems(items.filter((_, idx) => idx !== at)));
        // Linked items show as they come and can't be typed in, added or removed.
        const fixed = readOnly || isLinked('items');
        const visible = fixed ? items.filter((item) => item.trim()) : items;
        const marker = (idx) => (numbered ? `${formatNumber(idx + 1)}.` : '•');
        return renderShell({
            title: renderTitle(t('admin.notesSection.widgetsDetail.listLabel')),
            actions: readOnly ? null : (
                <>
                    <select
                        className="admin-nw-select"
                        value={block.listStyle || 'bulleted'}
                        aria-label={t('admin.ui.noteWidgets.listStyle')}
                        onChange={(event) => set({ listStyle: event.target.value })}
                    >
                        <option value="bulleted">{t('admin.notesSection.widgetsDetail.bulleted')}</option>
                        <option value="numbered">{t('admin.notesSection.widgetsDetail.numbered')}</option>
                    </select>
                    {!fixed && iconButton(t('admin.notesSection.widgetsDetail.addListItem'), '+', () => {
                        addItem(items.length);
                        focusItem(block.id, '.admin-nw-item-input', items.length);
                    })}
                </>
            ),
            body: linkError('items') || (visible.length ? (
                <ul className={`admin-nw-items${numbered ? ' is-numbered' : ''}`} title={lockedTitle('items')}>
                    {visible.map((item, itemIndex) => (
                        <li className="admin-nw-item" key={`${block.id}-item-${itemIndex}`}>
                            <span className="admin-nw-item-marker" aria-hidden="true">{marker(itemIndex)}</span>
                            {fixed ? (
                                <span className="admin-nw-item-text"><LinkifiedText text={item} /></span>
                            ) : (
                                <>
                                    <input
                                        className="admin-nw-item-input"
                                        value={item}
                                        placeholder={itemIndex === 0 ? blockPlaceholder : t('admin.notesSection.widgetsDetail.listItem')}
                                        aria-label={`${t('admin.notesSection.widgetsDetail.listItem')} ${formatNumber(itemIndex + 1)}`}
                                        onChange={(event) => {
                                            const next = [...items];
                                            next[itemIndex] = event.target.value;
                                            writeItems(next);
                                        }}
                                        onKeyDown={(event) =>
                                            handleItemKeys(event, itemIndex, items.length, {
                                                add: addItem,
                                                remove: removeItem,
                                                selector: '.admin-nw-item-input',
                                            })
                                        }
                                    />
                                    {iconButton(
                                        `${t('admin.notesSection.widgetsDetail.removeListItem')} ${formatNumber(itemIndex + 1)}`,
                                        '×',
                                        () => removeItem(itemIndex),
                                        { className: 'admin-nw-item-remove' }
                                    )}
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            ) : null),
            bodyClassName: 'is-scroll',
        });
    };

    const renderTodo = () => {
        const items = getTodoItems(block);
        const writeItems = (next) => set({ todos: next });
        const addItem = (at) =>
            writeItems([...items.slice(0, at), { id: newItemId('todo'), text: '', checked: false }, ...items.slice(at)]);
        const removeItem = (at) =>
            writeItems(items.length === 1 ? [{ ...items[0], text: '', checked: false }] : items.filter((_, idx) => idx !== at));
        // Linked items can still be ticked, but not typed in, added or removed.
        const fixed = readOnly || isLinked('items');
        const visible = fixed ? items.filter((item) => String(item.text || '').trim()) : items;
        const doneCount = items.filter((item) => item.checked && String(item.text || '').trim()).length;
        const totalCount = items.filter((item) => String(item.text || '').trim()).length;
        return renderShell({
            title: renderTitle(t('admin.notesSection.widgetsDetail.checklistTitle')),
            actions: (
                <>
                    {totalCount > 0 && (
                        <span className="admin-nw-meta">
                            {formatNumber(doneCount)}/{formatNumber(totalCount)}
                        </span>
                    )}
                    {!fixed &&
                        iconButton(t('admin.notesSection.widgetsDetail.addListItem'), '+', () => {
                            addItem(items.length);
                            focusItem(block.id, '.admin-nw-item-input', items.length);
                        })}
                </>
            ),
            body: linkError('items') || (visible.length ? (
                <ul className="admin-nw-items is-checklist" title={lockedTitle('items')}>
                    {visible.map((item, idx) => (
                        <li key={item.id || idx} className={`admin-nw-item${item.checked ? ' is-checked' : ''}`}>
                            <input
                                type="checkbox"
                                className="admin-nw-check"
                                checked={Boolean(item.checked)}
                                disabled={readOnly}
                                aria-label={item.text || blockPlaceholder}
                                onChange={(event) => {
                                    // Linked items are the shown ones, so the ticks are saved by them.
                                    const next = fixed ? [...visible] : [...items];
                                    next[idx] = { ...item, checked: event.target.checked };
                                    writeItems(next);
                                }}
                            />
                            {fixed ? (
                                <span className="admin-nw-item-text"><LinkifiedText text={item.text} /></span>
                            ) : (
                                <>
                                    <input
                                        className="admin-nw-item-input"
                                        value={item.text || ''}
                                        placeholder={blockPlaceholder}
                                        aria-label={`${t('admin.notesSection.widgetsDetail.listItem')} ${formatNumber(idx + 1)}`}
                                        onChange={(event) => {
                                            const next = [...items];
                                            next[idx] = { ...item, text: event.target.value };
                                            writeItems(next);
                                        }}
                                        onKeyDown={(event) =>
                                            handleItemKeys(event, idx, items.length, {
                                                add: addItem,
                                                remove: removeItem,
                                                selector: '.admin-nw-item-input',
                                            })
                                        }
                                    />
                                    {iconButton(
                                        `${t('admin.notesSection.widgetsDetail.removeListItem')} ${formatNumber(idx + 1)}`,
                                        '×',
                                        () => removeItem(idx),
                                        { className: 'admin-nw-item-remove' }
                                    )}
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            ) : null),
            bodyClassName: 'is-scroll',
        });
    };

    // A time log: one row of controls (Start or Stop, the clock, today's and the week's time) and
    // the latest sessions under it, each with a short note. A linked log shows the sessions its
    // link gives and can't be started, stopped or edited by hand.
    const renderTimeLog = () => {
        const fixed = readOnly || isLinked('sessions');
        const running = Boolean(timeLogStartedAt(block));
        const sessions = timeLogSessions(block);
        const clockNow = running ? Math.max(timeLogNow, timeLogStartedAt(block)) : currentTime;
        const shownMs = running ? timeLogRunningMs(block, clockNow) : timeLogTodayMs(block, clockNow);
        // Every session, newest first; past five the list scrolls.
        const recent = sessions.map((session, index) => ({ session, index })).reverse();
        const detail = (key, params) => t(`admin.notesSection.widgetsDetail.${key}`, params);
        const toggleLabel = detail(running ? 'timeLogStop' : 'timeLogStart');
        // A new log is two rows tall. Stopping grows it, like a table gaining a row, until five
        // sessions show; more scroll. It never shrinks: a size set by hand stays.
        const stop = () => {
            const changes = stopTimeLog(block, Date.now());
            const shown = Math.min(5, changes.timeLog.sessions.length);
            const needed = shown ? 2 + Math.ceil((shown * 24 + 10) / 48) : 2;
            set((block.height || 2) < needed ? { ...changes, height: needed } : changes);
        };
        return renderShell({
            title: renderTitle(blockPlaceholder),
            className: running ? 'is-running' : '',
            body: linkError('sessions') || (
                <div className="admin-nw-timelog" title={lockedTitle('sessions')}>
                    <div className="admin-nw-timelog-now">
                        {!fixed && (
                            <button
                                type="button"
                                className="admin-nw-timelog-go"
                                aria-pressed={running}
                                aria-label={toggleLabel}
                                title={toggleLabel}
                                onClick={() => (running ? stop() : set(startTimeLog(block, Date.now())))}
                            >
                                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                                    {running ? <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" /> : <path d="M5 3.2v9.6L12.8 8z" fill="currentColor" />}
                                </svg>
                            </button>
                        )}
                        <span className="admin-nw-timelog-clock">{formatNumber(clockText(shownMs))}</span>
                        <span className="admin-nw-timelog-caption">
                            <span className="admin-nw-timelog-state">{detail(running ? 'timeLogRunning' : 'timeLogToday')}</span>
                            <span>{detail('timeLogWeek', { time: formatNumber(clockText(timeLogWeekMs(block, clockNow))) })}</span>
                        </span>
                    </div>
                    {recent.length > 0 && (
                        <ul className="admin-nw-timelog-sessions" aria-label={detail('timeLogSessions')}>
                            {recent.map(({ session, index }) => (
                                <li key={`${session.start}-${index}`}>
                                    <span className="admin-nw-timelog-day">{formatDate(sessionDay(session), { year: false, month: 'short' })}</span>
                                    <span className="admin-nw-timelog-length">{formatNumber(clockText(session.ms))}</span>
                                    {fixed ? (
                                        <span className="admin-nw-timelog-note" title={session.note}>{session.note}</span>
                                    ) : (
                                        <>
                                            <input
                                                type="text"
                                                className="admin-nw-timelog-note"
                                                value={session.note}
                                                maxLength={120}
                                                placeholder={detail('timeLogNotePlaceholder')}
                                                aria-label={`${formatDate(sessionDay(session), { month: 'long' })}, ${clockText(session.ms)}: ${detail('timeLogNotePlaceholder')}`}
                                                onChange={(event) => set(setSessionNote(block, index, event.target.value))}
                                            />
                                            {iconButton(detail('timeLogRemove'), '×', () => set(removeSession(block, index)), { className: 'admin-nw-item-remove' })}
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ),
        });
    };

    // A toggle: one switch, on or off. While linked, it shows the linked value and can't be flipped.
    const renderToggle = () => {
        const on = Boolean(block.toggleOn);
        const fixed = readOnly || isLinked('on');
        // Each state has a name, Off and On unless renamed (Home / Away, Light / Dark …).
        const stateName = (state) => {
            const field = state ? 'toggleOnLabel' : 'toggleOffLabel';
            const fallback = t(`admin.notesSection.widgetsDetail.${state ? 'toggleOn' : 'toggleOff'}`);
            const shown = String(block[field] || '').trim() || fallback;
            const className = `admin-nw-toggle-name${on === state ? ' is-active' : ''}`;
            if (readOnly) return <span className={className}>{shown}</span>;
            return (
                <input
                    className={className}
                    value={block[field] || ''}
                    placeholder={fallback}
                    style={{ width: `calc(${Math.max(2, Math.min(14, shown.length)) + 1}ch + 0.7rem)` }}
                    maxLength={30}
                    aria-label={t(`admin.notesSection.widgetsDetail.${state ? 'toggleOnName' : 'toggleOffName'}`)}
                    onChange={(event) => set({ [field]: event.target.value })}
                />
            );
        };
        const switchLabel = `${String(block.label || '').trim() || t('admin.notesSection.blockTypes.toggle')}: ${String(block[on ? 'toggleOnLabel' : 'toggleOffLabel'] || '').trim() || t(`admin.notesSection.widgetsDetail.${on ? 'toggleOn' : 'toggleOff'}`)}`;
        return renderShell({
            title: renderTitle(blockPlaceholder),
            body: (
                <div className="admin-nw-toggle-row">
                    {stateName(false)}
                    {renderLinkable(
                        'on',
                        <button
                            type="button"
                            role="switch"
                            aria-checked={on}
                            aria-label={switchLabel}
                            title={lockedTitle('on')}
                            className={`admin-nw-toggle${on ? ' is-on' : ''}`}
                            disabled={fixed}
                            onClick={() => set({ toggleOn: !on })}
                        >
                            <span className="admin-nw-toggle-track" aria-hidden="true"><span className="admin-nw-toggle-knob" /></span>
                        </button>
                    )}
                    {stateName(true)}
                </div>
            ),
            bodyClassName: 'is-centered',
        });
    };

    const renderHabit = () => {
        const month = block.habitMonth || getCurrentMonthValue();
        const today = new Date();
        const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        const defaultDay = todayKey.startsWith(`${month}-`) ? todayKey : `${month}-01`;
        const activeDay = selectedHabitDay && selectedHabitDay.startsWith(`${month}-`) ? selectedHabitDay : defaultDay;
        const [yearNum, monthNum] = month.split('-').map(Number);
        const daysInMonth = yearNum && monthNum ? new Date(yearNum, monthNum, 0).getDate() : 31;
        const activeDayNum = Math.max(1, Math.min(daysInMonth, Number(activeDay.slice(8, 10)) || 1));
        const activeKey = `${month}-${String(activeDayNum).padStart(2, '0')}`;
        const stepDay = (delta) => {
            const next = Math.max(1, Math.min(daysInMonth, activeDayNum + delta));
            setSelectedHabitDay(`${month}-${String(next).padStart(2, '0')}`);
        };
        // A linked habit shows the days its link gives and can't be ticked or noted by hand.
        const fixed = readOnly || isLinked('history');
        const days = habitDays(block);
        const activeNote = habitNote(days, activeKey);
        const activeNoteTrimmed = activeNote.trim();
        const completedCount = habitDoneKeys(days).filter((key) => key.startsWith(`${month}-`)).length;
        return renderShell({
            title: renderTitle(blockPlaceholder),
            actions: readOnly ? (
                <span className="admin-nw-meta">{formatDate(month, { month: 'long', day: false })}</span>
            ) : (
                <input
                    className="admin-nw-input is-compact"
                    type="month"
                    value={month}
                    aria-label={t('admin.ui.noteWidgets.habitMonth')}
                    onChange={(event) => set({ habitMonth: event.target.value })}
                />
            ),
            body: linkError('history') || (
                <div className="admin-nw-habit" title={lockedTitle('history')}>
                    <div className="admin-nw-habit-weekdays" aria-hidden="true">
                        {['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((dayKey) => (
                            <span key={dayKey}>{t(`admin.todoSection.modal.weekdays.${dayKey}`)}</span>
                        ))}
                    </div>
                    <div className="admin-nw-habit-grid" aria-label={t('admin.ui.noteWidgets.habitCalendar')}>
                        {getHabitCalendarDays(block.habitMonth).map((day, dayIndex) => {
                            if (!day) return <span className="admin-nw-habit-blank" key={`blank-${dayIndex}`} />;
                            const completionKey = `${month}-${String(day).padStart(2, '0')}`;
                            const completed = isHabitDone(days, completionKey);
                            const dayNote = habitNote(days, completionKey).trim();
                            const dateLabel = formatDate(completionKey, { month: 'long' });
                            const statusLabel = t(completed ? 'admin.notesSection.widgetsDetail.done' : 'admin.notesSection.widgetsDetail.notStarted');
                            return (
                                <button
                                    type="button"
                                    key={completionKey}
                                    className={`admin-nw-habit-day${completed ? ' is-done' : ''}${completionKey === todayKey ? ' is-today' : ''}${!readOnly && completionKey === activeKey ? ' is-selected' : ''}${dayNote ? ' has-note' : ''}`}
                                    disabled={readOnly}
                                    title={dayNote ? `${dateLabel} · ${dayNote}` : dateLabel}
                                    aria-pressed={completed}
                                    aria-label={dayNote ? `${dateLabel}: ${statusLabel}, ${dayNote}` : `${dateLabel}: ${statusLabel}`}
                                    onClick={(event) => {
                                        setSelectedHabitDay(completionKey);
                                        if (fixed || event.shiftKey || event.altKey) return;
                                        set(withHabitDay(block, completionKey, { done: !completed }));
                                    }}
                                >
                                    {formatNumber(day)}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ),
            footer: (
                <>
                    {readOnly ? (
                        activeNoteTrimmed ? (
                            <span className="admin-nw-habit-note-text" title={activeNoteTrimmed}>
                                {formatDate(activeKey, { year: false, month: 'short' })}: {activeNoteTrimmed}
                            </span>
                        ) : (
                            <span className="admin-nw-foot-spacer" />
                        )
                    ) : (
                        <div className="admin-nw-habit-note-bar">
                            <span className="admin-nw-habit-day-nav">
                                <button
                                    type="button"
                                    className="admin-nw-habit-step"
                                    disabled={activeDayNum <= 1}
                                    aria-label={t('admin.notesSection.widgetsDetail.previousDay')}
                                    title={t('admin.notesSection.widgetsDetail.previousDay')}
                                    onClick={() => stepDay(-1)}
                                >
                                    ‹
                                </button>
                                <span className="admin-nw-habit-day-label">
                                    {formatDate(activeKey, { year: false, month: 'short' })}
                                </span>
                                <button
                                    type="button"
                                    className="admin-nw-habit-step"
                                    disabled={activeDayNum >= daysInMonth}
                                    aria-label={t('admin.notesSection.widgetsDetail.nextDay')}
                                    title={t('admin.notesSection.widgetsDetail.nextDay')}
                                    onClick={() => stepDay(1)}
                                >
                                    ›
                                </button>
                            </span>
                            <input
                                type="text"
                                className="admin-nw-habit-note"
                                value={activeNote}
                                readOnly={fixed}
                                title={lockedTitle('history')}
                                maxLength={120}
                                placeholder={t('admin.notesSection.widgetsDetail.habitDayNotePlaceholder')}
                                aria-label={`${formatDate(activeKey, { month: 'long' })}: ${t('admin.notesSection.widgetsDetail.habitDayNotePlaceholder')}`}
                                onChange={(event) => set(withHabitDay(block, activeKey, { note: event.target.value }))}
                            />
                        </div>
                    )}
                    <span className="admin-nw-meta admin-nw-habit-count">
                        {formatNumber(completedCount)} {t('admin.notesSection.widgetsDetail.daysComplete')}
                    </span>
                </>
            ),
        });
    };

    const renderStatus = () => {
        const pill = (
            <span className={`admin-nw-pill is-${statusKey}`}>
                {t(`admin.notesSection.widgetsDetail.${STATUS_LABEL_KEYS[statusKey]}`)}
            </span>
        );
        return renderShell({
            title: renderTitle(blockPlaceholder),
            actions: renderLinkable('state', readOnly ? pill : (
                <select
                    className={`admin-nw-pill is-${statusKey}`}
                    value={block.status || 'In progress'}
                    aria-label={t('admin.notesSection.placeholders.status')}
                    onChange={(event) => set({ status: event.target.value })}
                >
                    <option value="Not started">{t('admin.notesSection.widgetsDetail.notStarted')}</option>
                    <option value="In progress">{t('admin.notesSection.widgetsDetail.inProgress')}</option>
                    <option value="Blocked">{t('admin.notesSection.widgetsDetail.blocked')}</option>
                    <option value="Done">{t('admin.notesSection.widgetsDetail.done')}</option>
                </select>
            ), pill),
            className: 'is-single-row',
        });
    };

    const renderCountdown = () => {
        const parts = getCountdownParts(block.dateTime);
        const target = block.dateTime ? new Date(block.dateTime) : null;
        const hasTarget = target && !Number.isNaN(target.getTime());
        return renderShell({
            title: renderTitle(blockPlaceholder),
            body: parts ? (
                <strong className={`admin-nw-countdown${parts.isExpired ? ' is-expired' : ''}`} aria-live="off">
                    {parts.days > 0 && (
                        <span className="admin-nw-countdown-days">
                            {formatNumber(parts.days)}
                            <small>{t('admin.notesSection.widgetsDetail.daysShort')}</small>
                        </span>
                    )}
                    {formatNumber(parts.hours)}:{formatNumber(parts.minutes)}:{formatNumber(parts.seconds)}
                </strong>
            ) : (
                emptyHint(t('admin.notesSection.widgetsDetail.chooseDateTime'))
            ),
            bodyClassName: 'is-centered',
            footer: (() => {
                const when = hasTarget ? (
                    <span className="admin-nw-meta">
                        {formatDate(target, { month: 'long' })} · {formatTime(target)}
                    </span>
                ) : null;
                if (readOnly) return renderLinkable('date', when);
                return renderLinkable(
                    'date',
                    <input
                        className="admin-nw-input is-compact"
                        type="datetime-local"
                        value={block.dateTime || ''}
                        aria-label={t('admin.ui.noteWidgets.countdownDateAndTime')}
                        onFocus={unlockCountdownAudio}
                        onChange={(event) => set({ dateTime: event.target.value })}
                    />,
                    when
                );
            })(),
        });
    };

    const renderRating = () => {
        // While linked, the stars show the computed value and can't be clicked.
        // A part star (3.5) fills that share of the star.
        const rating = Math.max(0, Math.min(5, Number(block.rating) || 0));
        const fillOf = (idx) => Math.max(0, Math.min(1, rating - idx));
        const stars = (locked) => (
            <div className="admin-nw-stars" aria-label={`${shownNumber(rating, 1)} / ${formatNumber(5)}`}>
                {Array.from({ length: 5 }, (_, idx) => (
                    <button
                        type="button"
                        key={idx}
                        className={fillOf(idx) >= 1 ? 'is-on' : fillOf(idx) > 0 ? 'is-part' : ''}
                        style={fillOf(idx) > 0 && fillOf(idx) < 1 ? { '--star-fill': `${fillOf(idx) * 100}%` } : undefined}
                        disabled={locked}
                        onClick={() => set({ rating: block.rating === idx + 1 ? 0 : idx + 1 })}
                        aria-label={`${formatNumber(idx + 1)} / ${formatNumber(5)}`}
                    >
                        ★
                    </button>
                ))}
            </div>
        );
        return renderShell({
            title: renderTitle(blockPlaceholder),
            actions: renderLinkable('stars', stars(readOnly), stars(true)),
            className: 'is-single-row',
        });
    };

    const renderFlashcards = () => {
        const cards = getFlashcards(block);
        const savedIndex = Math.min(block.cardIndex || 0, cards.length - 1);
        const cardIndex = readOnly ? Math.min(localCard.index, cards.length - 1) : savedIndex;
        const flipped = readOnly ? localCard.flipped : Boolean(block.flipped);
        const card = cards[cardIndex] || { front: '', back: '' };
        const goTo = (next) =>
            readOnly ? setLocalCard({ index: next, flipped: false }) : set({ cardIndex: next, flipped: false });
        const flip = () => (readOnly ? setLocalCard((cur) => ({ ...cur, flipped: !cur.flipped })) : set({ flipped: !block.flipped }));
        const updateCard = (changes) =>
            set({ cards: cards.map((c, idx) => (idx === cardIndex ? { ...c, ...changes } : c)) });
        // A linked deck can be flipped and stepped through, but not edited.
        const fixed = readOnly || isLinked('pairs');
        const isEditing = !fixed && editingFlashcardId === block.id;
        if (linkError('pairs')) return renderShell({ title: renderTitle(t('admin.notesSection.widgetsDetail.flashcardTitle')), body: linkError('pairs') });
        return renderShell({
            title: renderTitle(t('admin.notesSection.widgetsDetail.flashcardTitle')),
            actions: (
                <span className="admin-nw-meta">
                    {formatNumber(cardIndex + 1)} {t('admin.notesSection.widgetsDetail.of')} {formatNumber(cards.length)}
                </span>
            ),
            body: isEditing ? (
                <div
                    className="admin-nw-stack"
                    onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setEditingFlashcardId(null);
                    }}
                >
                    <label className="admin-nw-field">
                        <span>{t('admin.notesSection.widgetsDetail.front')}</span>
                        <input
                            autoFocus
                            className="admin-nw-input"
                            value={card.front || ''}
                            placeholder={blockPlaceholder}
                            aria-label={t('admin.ui.noteWidgets.flashcardFront')}
                            onChange={(event) => updateCard({ front: event.target.value })}
                            onKeyDown={(event) => {
                                // Enter moves on to the answer, as in a form
                                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                                    event.preventDefault();
                                    focusItem(block.id, '.admin-nw-flashcard-back', 0);
                                } else if (event.key === 'Escape') {
                                    setEditingFlashcardId(null);
                                }
                            }}
                        />
                    </label>
                    <label className="admin-nw-field">
                        <span>{t('admin.notesSection.widgetsDetail.back')}</span>
                        <input
                            className="admin-nw-input admin-nw-flashcard-back"
                            value={card.back || ''}
                            placeholder={t('admin.notesSection.widgetsDetail.addAnswerBelow')}
                            aria-label={t('admin.ui.noteWidgets.flashcardBack')}
                            onChange={(event) => updateCard({ back: event.target.value })}
                            onKeyDown={closeOnKeys(() => setEditingFlashcardId(null))}
                        />
                    </label>
                </div>
            ) : (
                <div
                    className={`admin-nw-flashcard${flipped ? ' is-flipped' : ''}`}
                    role="button"
                    tabIndex="0"
                    onClick={flip}
                    onDoubleClick={fixed ? undefined : () => setEditingFlashcardId(block.id)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            flip();
                        }
                    }}
                    title={t('admin.notesSection.widgetsDetail.clickToFlip')}
                    aria-label={`${t('admin.notesSection.widgetsDetail.clickToFlip')}${fixed ? '' : `; ${t('admin.notesSection.widgetsDetail.doubleClickToEdit')}`}`}
                >
                    <span className="admin-nw-caption">
                        {t(`admin.notesSection.widgetsDetail.${flipped ? 'back' : 'front'}`)}
                    </span>
                    <span className={`admin-nw-flashcard-text${(flipped ? card.back : card.front) ? '' : ' is-empty'}`}>
                        {(() => {
                            const shown = flipped
                                ? card.back || t('admin.notesSection.widgetsDetail.addAnswerBelow')
                                : card.front || blockPlaceholder;
                            return readOnly ? <LinkifiedText text={shown} /> : shown;
                        })()}
                    </span>
                </div>
            ),
            footer: (
                <>
                    {iconButton(t('admin.notesSection.widgetsDetail.previous'), '‹', () => goTo(Math.max(0, cardIndex - 1)), {
                        disabled: cardIndex === 0,
                    })}
                    {iconButton(t('admin.notesSection.widgetsDetail.next'), '›', () => goTo(Math.min(cards.length - 1, cardIndex + 1)), {
                        disabled: cardIndex >= cards.length - 1,
                    })}
                    {!fixed && (
                        <>
                            <span className="admin-nw-foot-spacer" />
                            {isEditing && (
                                <button
                                    type="button"
                                    className="admin-nw-btn is-danger"
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={() => {
                                        // The last card is cleared rather than removed, like the last list item
                                        if (cards.length === 1) {
                                            set({ cards: [{ front: '', back: '' }], cardIndex: 0, flipped: false });
                                        } else {
                                            set({
                                                cards: cards.filter((_, idx) => idx !== cardIndex),
                                                cardIndex: Math.max(0, cardIndex - 1),
                                                flipped: false,
                                            });
                                        }
                                    }}
                                >
                                    {t('admin.notesSection.widgetsDetail.deleteCard')}
                                </button>
                            )}
                            <button type="button" className="admin-nw-btn" onClick={() => setEditingFlashcardId(isEditing ? null : block.id)}>
                                {isEditing ? t('admin.actions.done') : t('admin.actions.edit')}
                            </button>
                            <button
                                type="button"
                                className="admin-nw-btn"
                                onClick={() => {
                                    set({ cards: [...cards, { front: '', back: '' }], cardIndex: cards.length, flipped: false });
                                    setEditingFlashcardId(block.id);
                                }}
                            >
                                + {t('admin.notesSection.widgetsDetail.newCard')}
                            </button>
                        </>
                    )}
                </>
            ),
        });
    };

    const renderChartWidget = () => {
        const style = chartStyle(block);
        const points = chartPoints(block);
        const summary = chartSummary(points);
        const valuesLink = linkOf('values');
        const labelsLink = linkOf('labels');
        const caption = (key) => t(`admin.notesSection.widgetsDetail.${key}`);
        const styleName = caption(style);
        const html = chartHtml(block, {
            fmt: (n) => formatNumber(n),
            size: chartSize,
            labels: { total: caption('total'), target: caption('target'), aria: `${block.label || styleName} · ${t('admin.notesSection.blockTypes.chart')}` },
        });
        // An empty chart opens straight to its form, like an empty image.
        const editing = !readOnly && (editingChart || (!points.length && !valuesLink));
        const closeChartEditor = closeOnKeys(() => setEditingChart(false));
        const linkError = valuesLink?.error || labelsLink?.error;

        const typeSelect = readOnly ? null : (
            <select
                className={`admin-nw-select${editing ? '' : ' admin-nw-hover-only'}`}
                value={style}
                aria-label={t('admin.ui.noteWidgets.chartType')}
                onChange={(event) => set({ chartStyle: event.target.value })}
            >
                {['bar', 'hbar', 'line', 'area', 'pie'].map((name) => (
                    <option key={name} value={name}>
                        {caption(name)}
                    </option>
                ))}
            </select>
        );

        if (editing) {
            // Rows are written to the stored widget, so a linked column's computed values are never saved.
            const stored = noteBlocks?.find((b) => b.id === block.id) || block;
            const values = splitChartList(valuesLink ? block.chartValues : stored.chartValues);
            const labels = splitChartList(labelsLink ? block.chartLabels : stored.chartLabels);
            const count = Math.max(values.length, labels.length, 1);
            const pad = (list) => Array.from({ length: count }, (_, i) => list[i] ?? '');
            const rowValues = pad(values);
            const rowLabels = pad(labels);
            const write = (nextLabels, nextValues) =>
                set({
                    ...(labelsLink ? {} : { chartLabels: nextLabels.join(', ') }),
                    ...(valuesLink ? {} : { chartValues: nextValues.join(', ') }),
                });
            const noCommas = (text) => text.replace(/,/g, '');
            const editRow = (index, label, value) => {
                const nextLabels = [...rowLabels];
                const nextValues = [...rowValues];
                if (label !== null) nextLabels[index] = noCommas(label);
                if (value !== null) nextValues[index] = noCommas(value).trim();
                write(nextLabels, nextValues);
            };
            const removeRow = (index) => write(rowLabels.filter((_, i) => i !== index), rowValues.filter((_, i) => i !== index));
            const addRow = () => write([...rowLabels, ''], [...rowValues, '']);
            const linkedCell = (link, text) => (
                <span className={`admin-nw-linked admin-nw-chart-linked${link.error ? ' is-error' : ''}`} title={linkTip(link)}>
                    {text}
                </span>
            );
            const field = (key, labelKey, value, placeholder, onChange, inputMode) => (
                <label className="admin-nw-field" key={key}>
                    <span>{t(labelKey)}</span>
                    <input
                        className="admin-nw-input"
                        value={value ?? ''}
                        placeholder={placeholder}
                        inputMode={inputMode}
                        onChange={(event) => onChange(event.target.value)}
                        onKeyDown={closeChartEditor}
                    />
                </label>
            );
            return renderShell({
                title: renderTitle(blockPlaceholder),
                actions: (
                    <>
                        {typeSelect}
                        {iconButton(t('admin.notesSection.widgetsDetail.doneEditing'), '✓', () => setEditingChart(false))}
                    </>
                ),
                className: 'is-editing',
                bodyClassName: 'is-scroll',
                body: (
                    <div className="admin-nw-chart-editor">
                        <div className="admin-nw-chart-rows" role="group" aria-label={t('admin.ui.noteWidgets.chartValues')}>
                            <span className="admin-nw-caption">{caption('categories')}</span>
                            <span className="admin-nw-caption">{caption('values')}</span>
                            <span />
                            {rowLabels.map((label, index) => (
                                <React.Fragment key={index}>
                                    {labelsLink ? (
                                        linkedCell(labelsLink, label)
                                    ) : (
                                        <input
                                            className="admin-nw-input"
                                            value={label}
                                            placeholder={formatNumber(index + 1)}
                                            aria-label={`${caption('categories')} ${formatNumber(index + 1)}`}
                                            onChange={(event) => editRow(index, event.target.value, null)}
                                            onKeyDown={closeChartEditor}
                                        />
                                    )}
                                    {valuesLink ? (
                                        linkedCell(valuesLink, rowValues[index])
                                    ) : (
                                        <input
                                            className={`admin-nw-input is-number${rowValues[index] !== '' && !Number.isFinite(Number(rowValues[index])) ? ' is-invalid' : ''}`}
                                            value={rowValues[index]}
                                            inputMode="decimal"
                                            placeholder="0"
                                            aria-label={`${caption('values')} ${formatNumber(index + 1)}`}
                                            onChange={(event) => editRow(index, null, event.target.value)}
                                            onKeyDown={closeChartEditor}
                                        />
                                    )}
                                    {labelsLink && valuesLink ? (
                                        <span />
                                    ) : (
                                        <button
                                            type="button"
                                            className="admin-nw-item-remove"
                                            aria-label={`${caption('removePoint')} ${formatNumber(index + 1)}`}
                                            title={caption('removePoint')}
                                            disabled={count <= 1}
                                            onClick={() => removeRow(index)}
                                        >
                                            ×
                                        </button>
                                    )}
                                </React.Fragment>
                            ))}
                        </div>
                        {!(labelsLink && valuesLink) && (
                            <button type="button" className="admin-nw-btn admin-nw-chart-add" onClick={addRow} disabled={count >= CHART_MAX_POINTS}>
                                + {caption('addPoint')}
                            </button>
                        )}
                        {style !== 'pie' && (
                            <div className="admin-nw-field-grid">
                                {field('x', 'admin.notesSection.widgetsDetail.xAxis', block.chartXAxis, caption('category'), (v) => set({ chartXAxis: v }))}
                                {field('y', 'admin.notesSection.widgetsDetail.yAxis', block.chartYAxis, caption('value'), (v) => set({ chartYAxis: v }))}
                                {linkOf('target') ? (
                                    <label className="admin-nw-field">
                                        <span>{caption('target')}</span>
                                        {renderLinkable('target', null, <span className="admin-nw-linked-value">{formatNumber(block.chartTarget)}</span>)}
                                    </label>
                                ) : (
                                    field('target', 'admin.notesSection.widgetsDetail.target', block.chartTarget, '—', (v) => set({ chartTarget: noCommas(v).trim() }), 'decimal')
                                )}
                            </div>
                        )}
                    </div>
                ),
            });
        }

        const meta =
            summary && style !== 'pie' ? (
                <span className="admin-nw-meta">
                    {caption('total')} {formatNumber(Math.round(summary.total * 100) / 100)} · {caption('average')} {formatNumber(Math.round(summary.average * 100) / 100)}
                </span>
            ) : null;
        return renderShell({
            title: renderTitle(blockPlaceholder),
            actions: readOnly ? null : (
                <>
                    {typeSelect}
                    {iconButton(t('admin.actions.edit'), '✎', () => setEditingChart(true), { className: 'admin-nw-hover-only' })}
                </>
            ),
            body: linkError ? (
                <span className="admin-nw-linked is-error" title={linkTip(valuesLink?.error ? valuesLink : labelsLink)}>
                    <WarnGlyph />
                    <span>{linkErrorText(t, linkError)}</span>
                </span>
            ) : html ? (
                <div className={`admin-nw-chart is-${style}`} ref={chartBoxRef} onDoubleClick={readOnly ? undefined : () => setEditingChart(true)}>
                    <div className="admin-nw-chart-draw" dangerouslySetInnerHTML={{ __html: html }} />
                </div>
            ) : (
                emptyHint(t('admin.notesSection.widgetsDetail.chartNeedsValues'))
            ),
            bodyClassName: 'is-centered',
            footer: meta,
        });
    };

    const renderEquationWidget = () => {
        // A linked equation shows what its link gives and can't be typed in.
        const fixed = readOnly || isLinked('text');
        const isEditing = !fixed && editingEquationId === block.id;
        const hasText = Boolean(String(block.text || '').trim());
        const rendered = hasText ? (
            <span className="admin-nw-equation" dangerouslySetInnerHTML={{ __html: renderEquation(block.text) }} />
        ) : (
            emptyHint(blockPlaceholder)
        );
        return renderShell({
            title: renderTitle(t('admin.notesSection.widgetsDetail.equationLabel')),
            body: linkError('text') || (fixed ? (
                <span title={lockedTitle('text')}>{rendered}</span>
            ) : (
                <button
                    type="button"
                    className="admin-nw-equation-button"
                    onClick={() => setEditingEquationId(block.id)}
                    title={t('admin.actions.edit')}
                    aria-label={`${typeName}: ${t('admin.actions.edit')}`}
                >
                    {rendered}
                </button>
            )),
            bodyClassName: 'is-centered',
            footer: isEditing ? (
                <input
                    autoFocus
                    className="admin-nw-input is-mono"
                    value={block.text || ''}
                    placeholder="\frac{a}{b}"
                    aria-label={t('admin.ui.noteWidgets.equationLatex')}
                    onChange={(event) => set({ text: event.target.value })}
                    onBlur={() => setEditingEquationId(null)}
                    onKeyDown={closeOnKeys(() => setEditingEquationId(null))}
                />
            ) : null,
        });
    };

    const renderNoteLink = () => {
        const linkedNote = block.linkedNote ? (notes || []).find((n) => n.id === block.linkedNote) : null;
        const isPicking = !readOnly && (!block.linkedNote || editingNoteLinkId === block.id);
        if (isPicking) {
            return (
                <div
                    className="admin-nw admin-nw-type-note_link"
                    onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setEditingNoteLinkId(null);
                    }}
                >
                    <div className="admin-nw-body is-centered">
                        <label className="admin-nw-field">
                            <span>{t('admin.notesSection.widgetsDetail.linkToNote')}</span>
                            <select
                                autoFocus={editingNoteLinkId === block.id}
                                className="admin-nw-input"
                                value={block.linkedNote || ''}
                                onChange={(event) => {
                                    set({ linkedNote: event.target.value });
                                    if (event.target.value) setEditingNoteLinkId(null);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Escape') setEditingNoteLinkId(null);
                                }}
                            >
                                <option value="">{t('admin.notesSection.widgetsDetail.chooseNote')}</option>
                                {(notes || [])
                                    .filter((n) => n.id !== selectedId)
                                    .map((note) => (
                                        <option key={note.id} value={note.id}>
                                            {note.title || t('admin.notesSection.untitledNote')}
                                            {note.folder ? ` · /${note.folder}` : ''}
                                        </option>
                                    ))}
                            </select>
                        </label>
                    </div>
                </div>
            );
        }
        if (!block.linkedNote) return renderShell({ body: emptyHint(typeName) });
        if (!linkedNote) {
            return renderShell({
                body: (
                    <div className="admin-nw-stack">
                        {emptyHint(t('admin.notesSection.widgetsDetail.linkedUnavailable'))}
                        {!readOnly && (
                            <button type="button" className="admin-nw-btn" onClick={() => setEditingNoteLinkId(block.id)}>
                                {t('admin.notesSection.widgetsDetail.chooseAnother')}
                            </button>
                        )}
                    </div>
                ),
                bodyClassName: 'is-centered',
            });
        }
        const preview = getNotePreview(linkedNote);
        const open = (event) => {
            event.preventDefault();
            event.stopPropagation();
            window.clearTimeout(clickTimerRef.current);
            clickTimerRef.current = window.setTimeout(() => selectNote?.(linkedNote), 250);
        };
        return renderShell({
            body: (
                <div className="admin-nw-card">
                    <span className="admin-nw-card-icon" aria-hidden="true">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                    </span>
                    <div className="admin-nw-card-text">
                        <a
                            className="admin-nw-card-title"
                            href={siteHref(notePath(linkedNote))}
                            onClick={readOnly ? undefined : open}
                            onDoubleClick={
                                readOnly
                                    ? undefined
                                    : (event) => {
                                        event.preventDefault();
                                        window.clearTimeout(clickTimerRef.current);
                                        setEditingNoteLinkId(block.id);
                                    }
                            }
                            title={t('admin.notesSection.widgetsDetail.openLinkedNote')}
                        >
                            {linkedNote.title || t('admin.notesSection.untitledNote')}
                        </a>
                        <span className="admin-nw-card-sub">
                            {linkedNote.folder ? `/${linkedNote.folder}` : t('admin.notesSection.rootFolder')}
                            {preview ? ` · ${preview}` : ''}
                        </span>
                    </div>
                    {!readOnly &&
                        iconButton(t('admin.actions.edit'), '✎', () => setEditingNoteLinkId(block.id), { className: 'admin-nw-card-edit' })}
                </div>
            ),
            bodyClassName: 'is-centered',
        });
    };

    const renderText = () => {
        const fixed = readOnly || isLinked('text');
        return renderShell({
            body: linkError('text') || (
                <div
                    key={fixed ? 'fixed' : 'editable'}
                    className={`admin-note-text-editor${fixed ? ' is-readonly' : ''}`}
                    contentEditable={!fixed}
                    suppressContentEditableWarning
                    title={lockedTitle('text')}
                    ref={(element) => {
                        if (!element || (!fixed && document.activeElement === element)) return;
                        const html = fixed ? linkifyHtml(getTextEditorHtml(block.text)) : getTextEditorHtml(block.text);
                        if (element.innerHTML !== html) element.innerHTML = html;
                    }}
                    data-text-editor-id={fixed ? undefined : block.id}
                    onFocus={fixed ? undefined : () => {
                        setActiveTextBlockId?.(block.id);
                        saveTextSelection?.(block.id);
                    }}
                    onKeyUp={fixed ? undefined : saveTextSelection}
                    onMouseUp={fixed ? undefined : saveTextSelection}
                    onInput={fixed ? undefined : (event) => set({ text: event.currentTarget.innerHTML })}
                    role="textbox"
                    aria-readonly={fixed || undefined}
                    aria-label={typeName}
                    data-placeholder={fixed ? '' : blockPlaceholder}
                />
            ),
        });
    };

    const renderQuote = () =>
        renderShell({
            body: linkError('text') || renderRichField({
                field: 'text',
                value: block.text,
                onChange: (text) => set({ text }),
                className: 'admin-nw-quote-text',
                placeholder: blockPlaceholder,
                ariaLabel: typeName,
                as: 'blockquote',
                locked: lockedBy('text'),
                title: lockedTitle('text'),
            }),
            bodyClassName: 'is-scroll',
            // A linked author shows what its link gives and can't be typed in.
            footer: readOnly || lockedBy('author') ? (
                linkError('author') || (String(block.author || '').trim() ? renderLinkable('author', <cite className="admin-nw-quote-author">— {block.author}</cite>) : null)
            ) : (
                <label className="admin-nw-quote-author">
                    <span aria-hidden="true">—</span>
                    <input
                        value={block.author || ''}
                        placeholder={t('admin.notesSection.widgetsDetail.authorship')}
                        aria-label={t('admin.notesSection.widgetsDetail.authorship')}
                        onChange={(event) => set({ author: event.target.value })}
                    />
                </label>
            ),
        });

    const renderImage = () => {
        // Like the link and note-link widgets, an empty image opens straight to its form
        const isEditing = !readOnly && (editingImageId === block.id || !String(block.url || '').trim());
        const closeImageEditor = closeOnKeys(() => setEditingImageId(null));
        if (isEditing) {
            return (
                <div
                    className="admin-nw admin-nw-type-image"
                    onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setEditingImageId(null);
                    }}
                >
                    <div className="admin-nw-body admin-nw-stack is-centered">
                        <label className="admin-nw-field">
                            <span>{t('admin.notesSection.widgetsDetail.imageUrl')}</span>
                            {renderLinkable(
                                'url',
                                <input
                                autoFocus={editingImageId === block.id}
                                className="admin-nw-input"
                                type="url"
                                value={block.url || ''}
                                placeholder="https://example.com/image.jpg"
                                aria-label={t('admin.ui.noteWidgets.imageUrl')}
                                onChange={(event) => {
                                    setImageErrors((current) => ({ ...current, [block.id]: false }));
                                    setEditingImageId(block.id);
                                    set({ url: event.target.value });
                                }}
                                onKeyDown={closeImageEditor}
                            />,
                                <span className="admin-nw-linked-value">{block.url}</span>
                            )}
                        </label>
                        <label className="admin-nw-field">
                            <span>{t('admin.notesSection.widgetsDetail.caption')}</span>
                            {renderLinkable(
                                'caption',
                                <input
                                className="admin-nw-input"
                                value={block.alt || ''}
                                placeholder={t('admin.notesSection.widgetsDetail.caption')}
                                aria-label={t('admin.ui.noteWidgets.imageLabel')}
                                onChange={(event) => set({ alt: event.target.value })}
                                onKeyDown={closeImageEditor}
                            />,
                                <span className="admin-nw-linked-value">{block.alt}</span>
                            )}
                        </label>
                    </div>
                </div>
            );
        }
        const showImage = block.url && !imageErrors[block.id];
        return renderShell({
            actions: readOnly ? null : iconButton(t('admin.actions.edit'), '✎', () => setEditingImageId(block.id), { className: 'admin-nw-hover-only' }),
            className: 'has-floating-actions',
            body: (
                <div
                    className="admin-note-image-display"
                    role={readOnly ? undefined : 'button'}
                    tabIndex={readOnly ? undefined : '0'}
                    onDoubleClick={readOnly ? undefined : () => setEditingImageId(block.id)}
                    onKeyDown={readOnly ? undefined : (event) => {
                        if (event.key === 'Enter') setEditingImageId(block.id);
                    }}
                    aria-label={readOnly ? undefined : `${typeName}; ${t('admin.notesSection.widgetsDetail.doubleClickToEdit')}`}
                >
                    {showImage ? (
                        <img
                            src={block.url}
                            alt={block.alt || typeName}
                            referrerPolicy="no-referrer"
                            onLoad={() => setImageErrors((current) => (current[block.id] ? { ...current, [block.id]: false } : current))}
                            onError={() => setImageErrors((current) => ({ ...current, [block.id]: true }))}
                        />
                    ) : (
                        emptyHint(
                            imageErrors[block.id] ? t('admin.notesSection.widgetsDetail.couldNotLoadImage') : typeName
                        )
                    )}
                </div>
            ),
            footer: String(block.alt || '').trim() ? <figcaption className="admin-nw-caption is-center">{readOnly ? <LinkifiedText text={block.alt} /> : block.alt}</figcaption> : null,
        });
    };

    const renderCode = () => {
        const language = block.language || 'plain';
        return renderShell({
            title: renderTitle(t('admin.notesSection.widgetsDetail.codeTitle')),
            actions: readOnly || lockedBy('language') ? (
                linkError('language') || (language !== 'plain' || lockedBy('language') ? renderLinkable('language', <span className="admin-nw-meta">{t(`admin.notesSection.codeLanguages.${language}`)}</span>) : null)
            ) : (
                <select
                    className="admin-nw-select"
                    value={language}
                    aria-label={t('admin.ui.noteWidgets.codeLanguage')}
                    onChange={(event) => set({ language: event.target.value })}
                >
                    {CODE_LANGUAGES.map((value) => (
                        <option key={value} value={value}>
                            {t(`admin.notesSection.codeLanguages.${value}`)}
                        </option>
                    ))}
                </select>
            ),
            body: linkError('text') || (
                <div className="admin-note-code-editor" title={lockedTitle('text')}>
                    <pre className="admin-note-code-highlight" aria-hidden={!readOnly && !isLinked('text')}>
                        <code dangerouslySetInnerHTML={{ __html: `${highlightCode(block.text, language)}\n` }} />
                    </pre>
                    {!readOnly && !isLinked('text') && (
                        <textarea
                            value={block.text || ''}
                            placeholder={blockPlaceholder}
                            aria-label={typeName}
                            spellCheck="false"
                            onChange={(event) => set({ text: event.target.value })}
                            onKeyDown={(event) => {
                                // Tab inserts four spaces instead of leaving the editor.
                                if (event.key !== 'Tab' || event.shiftKey) return;
                                event.preventDefault();
                                const el = event.currentTarget;
                                const { selectionStart, selectionEnd, value } = el;
                                const next = `${value.slice(0, selectionStart)}    ${value.slice(selectionEnd)}`;
                                set({ text: next });
                                window.requestAnimationFrame(() => el.setSelectionRange(selectionStart + 4, selectionStart + 4));
                            }}
                            onScroll={(event) => {
                                const highlight = event.currentTarget.previousElementSibling;
                                if (!highlight) return;
                                highlight.scrollTop = event.currentTarget.scrollTop;
                                highlight.scrollLeft = event.currentTarget.scrollLeft;
                            }}
                        />
                    )}
                </div>
            ),
        });
    };

    // A row can be taller than its text; a click anywhere in the cell edits it, caret at the end.
    const focusCellFromPadding = (event) => {
        if (event.target !== event.currentTarget) return;
        const editor = event.currentTarget.querySelector('.admin-nw-table-cell');
        if (!editor) return;
        event.preventDefault();
        editor.focus();
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    };

    // Arrow keys move between table cells: left and right once the caret is at the start or end
    // of the cell's text, up and down once it is on the first or last line. A cell that can't be
    // typed in (a linked cell) moves at once.
    const placeCaret = (editor, atEnd) => {
        editor.focus();
        if (editor.getAttribute('contenteditable') !== 'true') return;
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(!atEnd);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    };
    // Where a collapsed caret sits on screen. A caret between nodes has no box of its own, so the
    // character (or node) beside it stands in.
    const caretRect = (caret) => {
        const own = caret.getClientRects()[0];
        if (own) return own;
        const { startContainer: node, startOffset: offset } = caret;
        const probe = document.createRange();
        let last = true;
        if (node.nodeType === Node.TEXT_NODE) {
            if (!node.length) return null;
            last = offset > 0;
            probe.setStart(node, last ? offset - 1 : 0);
            probe.setEnd(node, last ? offset : 1);
        } else {
            const before = node.childNodes[offset - 1];
            const after = node.childNodes[offset];
            const beside = before && before.nodeName !== 'BR' ? before : after && after.nodeName !== 'BR' ? after : null;
            if (!beside) return null;
            last = beside === before;
            probe.selectNodeContents(beside);
        }
        const rects = probe.getClientRects();
        return rects.length ? rects[last ? rects.length - 1 : 0] : null;
    };
    const caretEdge = (editor, key) => {
        if (editor.getAttribute('contenteditable') !== 'true') return true;
        const selection = window.getSelection();
        if (!selection.rangeCount || !selection.isCollapsed) return false;
        const caret = selection.getRangeAt(0);
        const toEdge = document.createRange();
        toEdge.selectNodeContents(editor);
        if (key === 'ArrowLeft' || key === 'ArrowUp') toEdge.setEnd(caret.startContainer, caret.startOffset);
        else toEdge.setStart(caret.endContainer, caret.endOffset);
        if (key === 'ArrowLeft' || key === 'ArrowRight') return toEdge.toString() === '';
        // Up and down: no line between the caret and the cell's top (or bottom) edge.
        const box = editor.getBoundingClientRect();
        const style = window.getComputedStyle(editor);
        const lineHeight = parseFloat(style.lineHeight) || 18;
        const caretBox = caretRect(caret);
        if (!caretBox) return box.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) < lineHeight * 1.5;
        const line = caretBox.height || lineHeight;
        return key === 'ArrowUp'
            ? caretBox.top - box.top - parseFloat(style.paddingTop) < line * 0.75
            : box.bottom - parseFloat(style.paddingBottom) - caretBox.bottom < line * 0.75;
    };
    const moveBetweenCells = (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
        const editor = event.target.closest?.('.admin-nw-table-cell');
        const cell = editor?.closest('td');
        if (!cell || !caretEdge(editor, event.key)) return;
        const row = cell.parentElement;
        const rows = [...row.parentElement.children];
        const rowIndex = rows.indexOf(row);
        const colIndex = [...row.children].indexOf(cell);
        const [r, c] = {
            ArrowLeft: [rowIndex, colIndex - 1],
            ArrowRight: [rowIndex, colIndex + 1],
            ArrowUp: [rowIndex - 1, colIndex],
            ArrowDown: [rowIndex + 1, colIndex],
        }[event.key];
        const target = rows[r]?.children[c]?.querySelector('.admin-nw-table-cell');
        if (!target) return;
        event.preventDefault();
        placeCaret(target, event.key === 'ArrowLeft' || event.key === 'ArrowUp');
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    const renderTable = () => {
        const rows = tableRows(block);
        const columnCount = Math.max(1, rows[0]?.length || 1);
        // A linked header whose link gives a list fills its column; its heading stays typed.
        const fillsColumn = (cellIndex) => Array.isArray(linkResults?.[cellAddress(0, cellIndex)]?.value);
        // Linked cells, and the cells a linked header fills, keep what was stored in them (their
        // computed values are never saved), and a link to a cell the table no longer has is dropped.
        const storedRows = tableRows(noteBlocks?.find((b) => b.id === block.id) || block);
        const setRows = (nextRows, extra = {}) => {
            const kept = nextRows.map((row) => [...row]);
            const links = { ...(block.links || {}) };
            const keepStored = (r, c) => {
                if (r < kept.length && c < (kept[0]?.length || 0)) kept[r][c] = storedRows[r]?.[c] ?? '';
            };
            let dropped = false;
            Object.keys(links).forEach((input) => {
                const cell = parseCellAddress(input);
                if (!cell || input === 'color') return;
                if (cell.row < kept.length && cell.col < (kept[0]?.length || 0)) {
                    if (cell.row > 0 || !fillsColumn(cell.col)) keepStored(cell.row, cell.col);
                    if (cell.row === 0 && fillsColumn(cell.col)) for (let r = 1; r < Math.min(kept.length, storedRows.length); r += 1) if (!links[cellAddress(r, cell.col)]) keepStored(r, cell.col);
                } else {
                    delete links[input];
                    dropped = true;
                }
            });
            set({ rows: kept, ...(dropped ? { links: Object.keys(links).length ? links : undefined } : {}), ...extra });
        };
        // Inserting, deleting and moving rows and columns works on the stored table (linked cells
        // keep their formulas, not their computed values) and carries colours, formats and links
        // along; formulas elsewhere that name a moved cell follow it. `focus` is the cell to edit next.
        const storedBlock = noteBlocks?.find((b) => b.id === block.id) || block;
        const reshape = (op, focus) => {
            const result = changeTableShape(storedBlock, noteBlocks || [], op);
            if (!result) return;
            const nextHeight = result.changes.rows.length + 2;
            const grow = (block.height || type.height || 4) < nextHeight ? { height: Math.min(30, nextHeight) } : {};
            const editing = document.activeElement;
            if (editing?.closest?.('.admin-nw-table') && editing.closest('.admin-note-block')?.dataset.blockId === block.id) editing.blur();
            pendingCellFocus.current = focus || null;
            if (focus) setSelectedCell(cellAddress(focus[0], focus[1]));
            updateBlock?.(block.id, { ...result.changes, ...grow }, Object.keys(result.others).length ? result.others : null);
        };
        const changeColumns = (count) => {
            if (count > columnCount) reshape({ axis: 'column', kind: 'insert', at: columnCount });
            else if (count < columnCount) reshape({ axis: 'column', kind: 'delete', at: columnCount - 1 });
        };
        const changeRows = (count) => {
            if (count > rows.length) reshape({ axis: 'row', kind: 'insert', at: rows.length });
            else if (count < rows.length) reshape({ axis: 'row', kind: 'delete', at: rows.length - 1 });
        };
        const selected = selectedCell ? parseCellAddress(selectedCell) : null;
        const current = selected && selected.row < rows.length && selected.col < columnCount ? selected : null;
        const formatOf = (col) => columnFormat(block, col);
        const shownIn = (col) => (formatOf(col).number ? (value) => formatCellNumber(value, formatOf(col)) : undefined);
        // The link that gives a cell its value: its own, or its column's linked header's list.
        const cellLink = (rowIndex, cellIndex) => {
            const own = linkOf(cellAddress(rowIndex, cellIndex));
            if (own) return { link: own, input: cellAddress(rowIndex, cellIndex) };
            if (isColumnFilled(block, rowIndex, cellIndex, linkResults)) return { link: linkOf(cellAddress(0, cellIndex)), input: cellAddress(0, cellIndex) };
            return null;
        };
        // A header whose link fills its column keeps its typed heading, which can still be edited.
        const shownLink = (rowIndex, cellIndex) => {
            const found = cellLink(rowIndex, cellIndex);
            return found && !(rowIndex === 0 && fillsColumn(cellIndex)) ? found : null;
        };
        const tableCellClass = (rowIndex, cellIndex) => {
            const found = cellLink(rowIndex, cellIndex);
            const target = !readOnly && found && linkEditor?.input === found.input;
            const format = formatOf(cellIndex);
            const color = cellColor(block, rowIndex, cellIndex);
            return [
                found && 'is-linked',
                found?.link.error && 'is-error',
                target && 'is-link-target',
                format.align && `is-align-${format.align}`,
                format.number && rowIndex > 0 && 'is-number',
                color && `is-color-${color}`,
                block.headerColumn && cellIndex === 0 && rowIndex > 0 && 'is-header-cell',
            ].filter(Boolean).join(' ') || undefined;
        };
        // A linked cell: its computed value (already in the rows), or the link's error. Not editable.
        const linkedCell = (rowIndex, cellIndex, cell) => {
            const found = shownLink(rowIndex, cellIndex);
            if (!found) return null;
            const { link } = found;
            const label = `${linkFieldName(found.input)}: ${linkTip(link)}`;
            if (link.error) {
                return (
                    <span className="admin-nw-table-cell is-linked is-error" tabIndex={readOnly ? undefined : 0} title={label}>
                        <WarnGlyph />
                        <span>{linkErrorText(t, link.error)}</span>
                    </span>
                );
            }
            const formatted = rowIndex > 0 ? formatCellNumber(cell, formatOf(cellIndex)) : null;
            return <span className="admin-nw-table-cell is-linked" tabIndex={readOnly ? undefined : 0} title={label} dangerouslySetInnerHTML={{ __html: formatted === null ? cell : escapeHtml(formatted) }} />;
        };
        // Alt+arrows move the selected row (up, down) or column (left, right); arrows alone move
        // between cells.
        const moveSelected = (axis, by) => {
            if (!current) return;
            const from = axis === 'row' ? current.row : current.col;
            const to = from + by;
            reshape({ axis, kind: 'move', from, to }, axis === 'row' ? [to, current.col] : [current.row, to]);
        };
        const tableKeyDown = (event) => {
            if (event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey && event.key.startsWith('Arrow')) {
                const target = event.target.closest?.('td');
                if (!target) return;
                event.preventDefault();
                const { key } = event;
                if (key === 'ArrowUp' || key === 'ArrowDown') moveSelected('row', key === 'ArrowUp' ? -1 : 1);
                else moveSelected('column', key === 'ArrowLeft' ? -1 : 1);
                return;
            }
            moveBetweenCells(event);
        };
        const detail = (key) => t(`admin.notesSection.widgetsDetail.${key}`);
        // Buttons keep the cell's caret: a mouse press on them doesn't take the focus.
        const keepFocus = (event) => event.preventDefault();
        const toolButton = (labelKey, glyph, onClick, { disabled = false, pressed } = {}) => (
            <button
                type="button"
                className={`admin-note-table-tool${pressed ? ' is-active' : ''}`}
                onMouseDown={keepFocus}
                onClick={onClick}
                disabled={disabled || !current}
                aria-label={detail(labelKey)}
                aria-pressed={pressed === undefined ? undefined : pressed}
                title={detail(labelKey)}
            >
                {glyph}
            </button>
        );
        // 16px line icons, drawn in the text colour, for the table tools.
        const toolIcon = (children) => (
            <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {children}
            </svg>
        );
        const plusAt = (x, y) => <path d={`M${x - 2.5} ${y}h5M${x} ${y - 2.5}v5`} />;
        const TOOL_ICONS = {
            insertRowAbove: toolIcon(<>{plusAt(8, 3.5)}<rect x="2" y="8.5" width="12" height="5.5" rx="1.2" /></>),
            insertRowBelow: toolIcon(<><rect x="2" y="2" width="12" height="5.5" rx="1.2" />{plusAt(8, 12.5)}</>),
            insertColumnLeft: toolIcon(<>{plusAt(3.5, 8)}<rect x="8.5" y="2" width="5.5" height="12" rx="1.2" /></>),
            insertColumnRight: toolIcon(<><rect x="2" y="2" width="5.5" height="12" rx="1.2" />{plusAt(12.5, 8)}</>),
            moveUp: toolIcon(<path d="M8 13V3M4 7l4-4 4 4" />),
            moveDown: toolIcon(<path d="M8 3v10M4 9l4 4 4-4" />),
            moveLeft: toolIcon(<path d="M13 8H3M7 4L3 8l4 4" />),
            moveRight: toolIcon(<path d="M3 8h10M9 4l4 4-4 4" />),
            remove: toolIcon(<path d="M2.5 4.5h11M6.5 4.5V3h3v1.5M4 4.5l.7 8.6c.1.8.6 1.4 1.4 1.4h3.8c.8 0 1.3-.6 1.4-1.4l.7-8.6M6.8 7.3v4.4M9.2 7.3v4.4" />),
        };
        const stopDrag = {
            onPointerDown: (event) => event.stopPropagation(),
            onPointerMove: (event) => event.stopPropagation(),
            onPointerUp: (event) => event.stopPropagation(),
        };
        const toolGroup = (labelKey, children) => (
            <span className="admin-note-table-group" role="group" aria-label={detail(labelKey)}>
                <span className="admin-note-table-group-label" aria-hidden="true">{detail(labelKey)}</span>
                {children}
            </span>
        );
        const tableTools = () => {
            const row = current?.row ?? 0;
            const col = current?.col ?? 0;
            const deleteButton = (labelKey, onClick, options) => (
                <span className="admin-note-table-danger">{toolButton(labelKey, TOOL_ICONS.remove, onClick, options)}</span>
            );
            return (
                // Drawn in the Options row, but React still passes its events up to this widget: keep
                // presses there from starting a widget drag.
                <div className="admin-note-table-tools is-inline" role="toolbar" aria-label={detail('tableTools')} {...stopDrag}>
                    <div className="admin-note-table-tools-row">
                        {toolGroup('row', <>
                            {toolButton('insertRowAbove', TOOL_ICONS.insertRowAbove, () => reshape({ axis: 'row', kind: 'insert', at: row }, [row, col]), { disabled: row < 1 || rows.length >= MAX_TABLE_ROWS })}
                            {toolButton('insertRowBelow', TOOL_ICONS.insertRowBelow, () => reshape({ axis: 'row', kind: 'insert', at: row + 1 }, [row + 1, col]), { disabled: rows.length >= MAX_TABLE_ROWS })}
                            {toolButton('moveRowUp', TOOL_ICONS.moveUp, () => moveSelected('row', -1), { disabled: row < 2 })}
                            {toolButton('moveRowDown', TOOL_ICONS.moveDown, () => moveSelected('row', 1), { disabled: row < 1 || row >= rows.length - 1 })}
                            {deleteButton('deleteRow', () => reshape({ axis: 'row', kind: 'delete', at: row }, [Math.min(row, rows.length - 2), col]), { disabled: row < 1 || rows.length <= MIN_TABLE_ROWS })}
                        </>)}
                        {toolGroup('column', <>
                            {toolButton('insertColumnLeft', TOOL_ICONS.insertColumnLeft, () => reshape({ axis: 'column', kind: 'insert', at: col }, [row, col]), { disabled: columnCount >= MAX_TABLE_COLUMNS })}
                            {toolButton('insertColumnRight', TOOL_ICONS.insertColumnRight, () => reshape({ axis: 'column', kind: 'insert', at: col + 1 }, [row, col + 1]), { disabled: columnCount >= MAX_TABLE_COLUMNS })}
                            {toolButton('moveColumnLeft', TOOL_ICONS.moveLeft, () => moveSelected('column', -1), { disabled: col < 1 })}
                            {toolButton('moveColumnRight', TOOL_ICONS.moveRight, () => moveSelected('column', 1), { disabled: col >= columnCount - 1 })}
                            {deleteButton('deleteColumn', () => reshape({ axis: 'column', kind: 'delete', at: col }, [row, Math.min(col, columnCount - 2)]), { disabled: columnCount <= 1 })}
                        </>)}
                    </div>
                </div>
            );
        };
        const stepper = (labelKey, value, onMinus, onPlus, minusLabel, plusLabel, min, max) => (
            <span className="admin-nw-stepper">
                <span className="admin-nw-stepper-label">{t(labelKey)}</span>
                {iconButton(t(minusLabel), '−', onMinus, { disabled: value <= min })}
                <strong>{formatNumber(value)}</strong>
                {iconButton(t(plusLabel), '+', onPlus, { disabled: value >= max })}
            </span>
        );
        return renderShell({
            title: renderTitle(t('admin.notesSection.widgetsDetail.tableTitle')),
            actions: readOnly ? null : (
                <>
                    {stepper('admin.notesSection.widgetsDetail.columns', columnCount, () => changeColumns(columnCount - 1), () => changeColumns(columnCount + 1), 'admin.notesSection.widgetsDetail.removeColumn', 'admin.notesSection.widgetsDetail.addColumn', 1, 8)}
                    {stepper('admin.notesSection.widgetsDetail.rows', rows.length, () => changeRows(rows.length - 1), () => changeRows(rows.length + 1), 'admin.notesSection.widgetsDetail.removeRow', 'admin.notesSection.widgetsDetail.addRow', 2, 40)}
                </>
            ),
            body: (
                <>
                {/* Structure tools draw inline in Options. */}
                {!readOnly && tableToolsSlot && createPortal(tableTools(), tableToolsSlot)}
                <table className="admin-nw-table" onKeyDown={readOnly ? undefined : tableKeyDown}>
                    <tbody>
                        {rows.map((row, rowIndex) => (
                            <tr key={`${block.id}-${rowIndex}`} className={rowIndex === 0 ? 'is-header' : ''}>
                                {row.map((cell, cellIndex) => (
                                    <td
                                        key={`${block.id}-${rowIndex}-${cellIndex}`}
                                        className={tableCellClass(rowIndex, cellIndex)}
                                        onMouseDown={readOnly ? undefined : focusCellFromPadding}
                                        onFocus={readOnly ? undefined : () => setSelectedCell(cellAddress(rowIndex, cellIndex))}
                                        data-no-drag={readOnly ? undefined : true}
                                    >
                                        {linkedCell(rowIndex, cellIndex, cell) || renderRichField({
                                            field: `cell-${rowIndex}-${cellIndex}`,
                                            value: cell,
                                            kind: RICH_FIELD_KINDS.inline,
                                            className: 'admin-nw-table-cell',
                                            as: 'span',
                                            shown: rowIndex > 0 ? shownIn(cellIndex) : undefined,
                                            ariaLabel: `${t('admin.notesSection.widgetsDetail.rows')} ${formatNumber(rowIndex + 1)}, ${t('admin.notesSection.widgetsDetail.columns')} ${formatNumber(cellIndex + 1)}`,
                                            onChange: (text) => {
                                                const next = rows.map((currentRow) => [...currentRow]);
                                                next[rowIndex][cellIndex] = text;
                                                setRows(next);
                                            },
                                        })}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
                </>
            ),
            bodyClassName: 'is-scroll',
        });
    };

    // A timeline: milestones along a rail, each with a date, title and notes, and a dot that steps
    // its status. A linked timeline shows the milestones its link gives and can't be typed in,
    // added to or cut; a milestone whose status the link doesn't give can still be stepped.
    const renderTimeline = () => {
        const events = Array.isArray(block.timelineEvents) ? block.timelineEvents : [];
        const fixed = readOnly || isLinked('milestones');
        const visible = fixed ? events.filter((ev) => ev && (ev.title || ev.date || ev.desc)) : events;
        // The link's own mark is never stored.
        const writeEvents = (next) => set({ timelineEvents: next.map(({ statusFromLink, ...ev }) => ev) });
        const updateEvent = (idx, changes) => writeEvents(events.map((ev, i) => (i === idx ? { ...ev, ...changes } : ev)));
        const addEvent = () =>
            writeEvents([...events, { id: newItemId('m'), date: '', title: '', desc: '', status: 'pending' }]);
        return renderShell({
            title: renderTitle(blockPlaceholder),
            actions: fixed || !events.length ? null : iconButton(t('admin.notesSection.widgetsDetail.addMilestone'), '+', addEvent),
            body: linkError('milestones') || (visible.length ? (
                <ol className="admin-nw-timeline">
                    {visible.map((ev, evIdx) => {
                        const status = TIMELINE_STATUS_CYCLE[ev.status] ? ev.status : 'pending';
                        const stepsStatus = !readOnly && !ev.statusFromLink;
                        const statusLabel = t(`admin.notesSection.widgetsDetail.${TIMELINE_STATUS_LABEL[status]}`);
                        return (
                            <li key={ev.id || evIdx} className={`admin-nw-milestone is-${status}`}>
                                <div className="admin-nw-milestone-rail">
                                    <button
                                        type="button"
                                        className="admin-nw-milestone-node"
                                        disabled={!stepsStatus}
                                        onClick={() => updateEvent(events.indexOf(ev), { status: TIMELINE_STATUS_CYCLE[status] })}
                                        title={`${statusLabel}${stepsStatus ? ` · ${t('admin.notesSection.widgetsDetail.changeMilestoneStatus')}` : ''}`}
                                        aria-label={`${t('admin.notesSection.widgetsDetail.changeMilestoneStatus')}: ${statusLabel}`}
                                    >
                                        {status === 'completed' ? '✓' : status === 'in-progress' ? '◐' : formatNumber(evIdx + 1)}
                                    </button>
                                </div>
                                <div className="admin-nw-milestone-card">
                                    {fixed ? (
                                        <>
                                            {ev.date && <span className="admin-nw-caption">{ev.date}</span>}
                                            {ev.title && <strong className="admin-nw-milestone-title"><LinkifiedText text={ev.title} /></strong>}
                                            {ev.desc && <p className="admin-nw-milestone-desc"><LinkifiedText text={ev.desc} /></p>}
                                        </>
                                    ) : (
                                        <>
                                            <div className="admin-nw-milestone-top">
                                                <input
                                                    className="admin-nw-caption-input"
                                                    value={ev.date || ''}
                                                    placeholder={t('admin.notesSection.widgetsDetail.milestoneWhen')}
                                                    aria-label={t('admin.notesSection.widgetsDetail.milestoneWhen')}
                                                    onChange={(e) => updateEvent(evIdx, { date: e.target.value })}
                                                />
                                                {iconButton(t('admin.notesSection.widgetsDetail.removeMilestone'), '×', () =>
                                                    writeEvents(events.filter((_, i) => i !== evIdx)),
                                                    { className: 'admin-nw-item-remove' }
                                                )}
                                            </div>
                                            <input
                                                className="admin-nw-milestone-title"
                                                value={ev.title || ''}
                                                placeholder={t('admin.notesSection.widgetsDetail.milestoneTitle')}
                                                aria-label={t('admin.notesSection.widgetsDetail.milestoneTitle')}
                                                onChange={(e) => updateEvent(evIdx, { title: e.target.value })}
                                            />
                                            <textarea
                                                className="admin-nw-milestone-desc"
                                                value={ev.desc || ''}
                                                placeholder={t('admin.notesSection.widgetsDetail.milestoneNotes')}
                                                aria-label={t('admin.notesSection.widgetsDetail.milestoneNotes')}
                                                rows={2}
                                                onChange={(e) => updateEvent(evIdx, { desc: e.target.value })}
                                            />
                                        </>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ol>
            ) : fixed ? (
                emptyHint('—')
            ) : (
                <button type="button" className="admin-nw-btn" onClick={addEvent}>
                    + {t('admin.notesSection.widgetsDetail.addMilestone')}
                </button>
            )),
            bodyClassName: visible.length ? 'is-scroll-x' : 'is-centered',
        });
    };

    const renderCallout = () => {
        const variant = CALLOUT_VARIANTS[block.calloutType] ? block.calloutType : 'info';
        return renderShell({
            title: renderTitle(t('admin.notesSection.widgetsDetail.calloutLabel')),
            // A linked kind shows what its link gives and can't be changed by hand.
            actions: readOnly ? null : lockedBy('kind') ? (
                renderLinkable('kind', <span className="admin-nw-meta">{t(`admin.notesSection.calloutTypes.${variant}`)}</span>)
            ) : (
                <select
                    className="admin-nw-select"
                    value={variant}
                    aria-label={t('admin.ui.noteWidgets.calloutType')}
                    onChange={(event) => set({ calloutType: event.target.value })}
                >
                    {Object.keys(CALLOUT_VARIANTS).map((variantKey) => (
                        <option key={variantKey} value={variantKey}>
                            {t(`admin.notesSection.calloutTypes.${variantKey}`)}
                        </option>
                    ))}
                </select>
            ),
            body: (
                <div className="admin-nw-callout">
                    <span className={`admin-nw-callout-icon is-${variant}`} aria-hidden="true">
                        <CalloutIcon type={variant} size={16} />
                    </span>
                    {linkError('text') || renderRichField({
                        field: 'text',
                        value: block.text,
                        onChange: (text) => set({ text }),
                        className: 'admin-nw-callout-text',
                        placeholder: blockPlaceholder,
                        ariaLabel: typeName,
                        locked: lockedBy('text'),
                        title: lockedTitle('text'),
                    })}
                </div>
            ),
            bodyClassName: 'is-scroll',
        });
    };

    const headingAlign = ['left', 'center', 'right'].includes(block.align) ? block.align : 'left';
    const renderHeading = () => (
        <div className="admin-nw admin-nw-type-heading admin-note-heading-wrap">
            {linkError('text') || (readOnly || isLinked('text') ? (
                <h2 className="admin-note-heading-display" style={{ textAlign: headingAlign }} title={lockedTitle('text')}>{block.text || block.label || ''}</h2>
            ) : (
                <textarea
                    className="admin-note-heading-input"
                    style={{ textAlign: headingAlign }}
                    value={block.text || block.label || ''}
                    onFocus={() => setActiveTextBlockId?.(block.id)}
                    onChange={(event) => set({ text: fitTextareaValue(event) })}
                    placeholder={blockPlaceholder}
                    aria-label={typeName}
                    rows={1}
                />
            ))}
        </div>
    );

    const renderFallback = () =>
        renderShell({
            body: readOnly ? (
                <div className="admin-nw-callout-text">{block.text}</div>
            ) : (
                <textarea
                    className="admin-nw-callout-text"
                    value={block.text || ''}
                    onChange={(event) => set({ text: event.target.value })}
                    placeholder={blockPlaceholder}
                    aria-label={typeName}
                />
            ),
            bodyClassName: 'is-scroll',
        });

    // The world clock, voice memo, sketch and map keep their own state, so they are components
    // that draw themselves with the same shell and controls as the widgets above.
    const kit = {
        block,
        set,
        readOnly,
        t,
        formatNumber,
        formatDate,
        formatTime,
        language,
        renderShell,
        renderTitle,
        iconButton,
        emptyHint,
        currentTime,
        noteId: selectedId,
        isLinked,
        linkError,
    };

    const renderers = {
        world_clock: () => <WorldClockWidget kit={kit} />,
        voice: () => <VoiceMemoWidget kit={kit} />,
        sketch: () => <SketchWidget kit={kit} />,
        map: () => <MapWidget kit={kit} />,
        divider: () => <hr />,
        counter: renderCounter,
        picker: renderPicker,
        progress: renderProgress,
        link: renderLink,
        date: renderDate,
        list: renderList,
        todo: renderTodo,
        habit: renderHabit,
        time_log: renderTimeLog,
        toggle: renderToggle,
        status: renderStatus,
        countdown: renderCountdown,
        rating: renderRating,
        flashcards: renderFlashcards,
        chart: renderChartWidget,
        equation: renderEquationWidget,
        note_link: renderNoteLink,
        text: renderText,
        quote: renderQuote,
        image: renderImage,
        code: renderCode,
        table: renderTable,
        timeline: renderTimeline,
        callout: renderCallout,
        heading: renderHeading,
    };

    // Double-clicking the resize handle sets the widget's height to fit what it holds.
    const fitHeightToContent = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const blockEl = event.currentTarget.closest('.admin-note-block');
        const shell = blockEl?.querySelector('.admin-nw');
        const board = blockEl?.parentElement;
        if (!blockEl || !shell || !board) return;
        const scrollers = shell.querySelectorAll('.admin-nw-body, .admin-note-code-editor, .admin-note-code-editor textarea');
        const saved = [];
        const prevShellHeight = shell.style.height;
        const prevShellAlign = shell.style.alignSelf;
        // The card stretches its content to the current height; measure it unstretched.
        shell.style.height = 'auto';
        shell.style.alignSelf = 'flex-start';
        scrollers.forEach((el) => {
            saved.push([el, el.style.flex, el.style.height, el.style.overflow]);
            el.style.flex = '0 0 auto';
            el.style.height = 'auto';
            el.style.overflow = 'visible';
        });
        const textareas = shell.querySelectorAll('textarea');
        const savedTextareas = [];
        textareas.forEach((el) => {
            savedTextareas.push([el, el.style.height]);
            el.style.height = 'auto';
            el.style.height = `${el.scrollHeight}px`;
        });
        const blockStyles = window.getComputedStyle(blockEl);
        const chrome =
            (parseFloat(blockStyles.paddingTop) || 0) +
            (parseFloat(blockStyles.paddingBottom) || 0) +
            (parseFloat(blockStyles.borderTopWidth) || 0) +
            (parseFloat(blockStyles.borderBottomWidth) || 0);
        const needed = shell.scrollHeight + chrome;
        shell.style.height = prevShellHeight;
        shell.style.alignSelf = prevShellAlign;
        saved.forEach(([el, flex, height, overflow]) => {
            el.style.flex = flex;
            el.style.height = height;
            el.style.overflow = overflow;
        });
        savedTextareas.forEach(([el, height]) => {
            el.style.height = height;
        });
        const boardStyles = window.getComputedStyle(board);
        const rowGap = parseFloat(boardStyles.rowGap) || 10;
        const rows = Math.max(2, Math.min(30, Math.ceil((needed + rowGap) / (38 + rowGap))));
        if (rows !== block.height) set({ height: rows });
    };

    if (readOnly && isWidgetEmpty(block)) return null;

    const span = normalizeBlockSpan(block.span, block.type);
    const canColor = block.type !== 'divider' && block.type !== 'callout';
    const widgetColor = canColor ? getWidgetColor(block) : 'default';
    const nextWidgetColor = WIDGET_COLORS[(WIDGET_COLORS.indexOf(widgetColor) + 1) % WIDGET_COLORS.length];
    const colorLabel = t('admin.notesSection.widgetsDetail.widgetColor', {
        color: t(`admin.notesSection.widgetColors.${widgetColor}`),
        next: t(`admin.notesSection.widgetColors.${nextWidgetColor}`),
    });
    const col = Math.max(1, Math.min(position.col || 1, 13 - span));
    const height = Math.max(1, block.height || type.height || type.defaultHeight || 4);

    return (
        <div
            className={`admin-note-block admin-note-block-${block.type}${
                statusKey ? ` admin-note-status-${statusKey}` : ''
            }${
                block.type === 'callout' ? ` admin-note-callout-block-${CALLOUT_VARIANTS[block.calloutType] ? block.calloutType : 'info'}` : ''
            }${widgetColor !== 'default' ? ` admin-note-color-${widgetColor}` : ''}${draggingBlockId === block.id ? ' is-dragging' : ''}${isGrouped ? ' is-grouped' : ''}${readOnly ? ' is-readonly' : ''}`}
            key={block.id}
            data-block-id={block.id}
            style={{
                order: 20 * (position.row || 1) + col,
                gridColumn: `${col} / span ${span}`,
                gridRow: `${position.row || 1} / span ${height}`,
            }}
            onPointerDown={readOnly ? undefined : (event) => startBlockDrag?.(event, block.id)}
            onPointerMove={readOnly ? undefined : (event) => {
                if (draggingBlockId === block.id) updateDropPreview?.(event);
            }}
            onPointerUp={readOnly ? undefined : (event) => finishBlockDrag?.(event, block.id)}
        >
            {!readOnly && (
                <span className="admin-note-block-grip" title={t('admin.notesSection.widgetsDetail.dragToReorder')} aria-hidden="true">
                    ::
                </span>
            )}

            {(renderers[block.type] || renderFallback)()}

            {!readOnly && (
                <button
                    type="button"
                    className="admin-note-block-remove"
                    onClick={() => removeBlock?.(block.id)}
                    aria-label={t('admin.notesSection.widgetsDetail.removeBlock')}
                    title={t('admin.notesSection.widgetsDetail.removeBlock')}
                >
                    ×
                </button>
            )}
            {!readOnly && canColor && (() => {
                const colorLink = linkOf('color');
                const colorTip = colorLink && t('admin.notesSection.links.linkedTo', { field: linkFieldName('color'), expression: linkTip(colorLink) });
                return (
                    <span className="admin-note-block-color-wrap">
                        {colorLink ? (
                            <span
                                className={`admin-note-block-color is-${widgetColor} is-linked${colorLink.error ? ' is-error' : ''}`}
                                role="img"
                                aria-label={colorTip}
                                title={colorTip}
                            >
                                {colorLink.error ? <WarnGlyph size={9} /> : null}
                            </span>
                        ) : (
                            <button
                                type="button"
                                className={`admin-note-block-color is-${widgetColor}`}
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={() => set({ color: nextWidgetColor === 'default' ? undefined : nextWidgetColor })}
                                aria-label={colorLabel}
                                title={colorLabel}
                            />
                        )}
                        {inputNames.length > 0 && widgetLinkButton()}
                    </span>
                );
            })()}
            {!readOnly && linkEditor && (
                <NoteLinkEditor
                    key={linkEditor.input}
                    block={block}
                    input={linkEditor.input}
                    inputs={inputNames.map((name) => ({ name, label: linkFieldName(name), linked: Boolean(block.links?.[name]) }))}
                    onSwitchInput={(name) => openLinkEditor(name, linkEditor.anchor)}
                    anchorEl={linkEditor.anchor}
                    noteBlocks={noteBlocks}
                    noteDefinitions={noteDefinitions}
                    currentTime={currentTime}
                    t={t}
                    formatNumber={formatNumber}
                    onApply={(stored) => set({ links: { ...(block.links || {}), [linkEditor.input]: stored } })}
                    onUnlink={() => unlinkField(linkEditor.input)}
                    onClose={() => setLinkEditor(null)}
                />
            )}
            {!readOnly && block.type !== 'divider' && (
                <button
                    type="button"
                    className="admin-note-block-resize"
                    aria-label={t('admin.notesSection.widgetsDetail.resizeWidget')}
                    title={t('admin.notesSection.widgetsDetail.resizeOrFit')}
                    onPointerDown={(event) => startBlockResize?.(event, block)}
                    onPointerMove={(event) => updateBlockResize?.(event, block)}
                    onPointerUp={finishBlockResize}
                    onPointerCancel={finishBlockResize}
                    onDoubleClick={fitHeightToContent}
                >
                    ⤢
                </button>
            )}
        </div>
    );
};
