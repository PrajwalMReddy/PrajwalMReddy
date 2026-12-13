import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useContent } from '../../../utils/ContentContext';
import { renderMarkdownWithFootnotes } from '../../../utils/markdownUtils';
import { formatUpdatedAt, generateNoteContent } from './noteUtils';
import { NoteBlock, layoutReadOnlyBlocks } from './NoteWidgets';

// A4 portrait, in millimetres.
const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 15;
const MARGIN_Y = 15;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const CONTENT_H = PAGE_H - MARGIN_Y * 2;
// The note is laid out at this width (CSS px) so it fits the page's content width.
const LAYOUT_WIDTH_PX = 720;
const RENDER_SCALE = 2;

// Waits (briefly) for the note's pictures and fonts so the PDF is not drawn half-loaded.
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

const toFileName = (title) =>
    (title || '')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120) || 'note';

// html2canvas cannot read modern colour functions such as color-mix(), which the
// browser reports as color(srgb …). Each such colour is turned into plain rgba() first.
const COLOR_PROPS = [
    'color',
    'backgroundColor',
    'borderTopColor',
    'borderRightColor',
    'borderBottomColor',
    'borderLeftColor',
    'outlineColor',
    'textDecorationColor',
    'fill',
    'stroke',
];
const isModernColor = (value) => /\b(color|oklch|oklab|lab|lch)\(/.test(value || '');
const makeColorConverter = (doc) => {
    const canvas = doc.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const cache = new Map();
    return (value) => {
        if (cache.has(value)) return cache.get(value);
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#000';
        ctx.fillStyle = value;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        const out = `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 1000) / 1000})`;
        cache.set(value, out);
        return out;
    };
};
const flattenColors = (doc, root) => {
    const view = doc.defaultView;
    const convert = makeColorConverter(doc);
    [root, ...root.querySelectorAll('*')].forEach((el) => {
        const style = view.getComputedStyle(el);
        COLOR_PROPS.forEach((prop) => {
            const value = style[prop];
            if (isModernColor(value)) el.style[prop] = convert(value);
        });
        if (isModernColor(style.boxShadow)) el.style.boxShadow = 'none';
        if (isModernColor(style.backgroundImage)) el.style.backgroundImage = 'none';
    });
};

// Heights (CSS px from the top of the note) where a page may end without cutting a widget in two.
const findSafeBreaks = (root) => {
    const top = root.getBoundingClientRect().top;
    const spans = Array.from(
        root.querySelectorAll('.admin-note-print-header, .admin-note-block, .admin-pinned-rendered-markdown > *')
    ).map((el) => {
        const r = el.getBoundingClientRect();
        return [r.top - top, r.bottom - top];
    });
    const candidates = new Set(spans.flatMap(([a, b]) => [a, b]));
    return [...candidates]
        .filter((y) => spans.every(([a, b]) => !(a < y - 0.5 && y + 0.5 < b)))
        .sort((a, b) => a - b);
};

// Heights where a page may end inside a tall widget: between lines of text, never through a
// line, picture, chart or equation. Used when ending the page between widgets would leave
// much of it blank.
const UNSPLITTABLE = 'img, svg, canvas, hr, input, select, textarea, .katex, .admin-nw-countdown, .admin-nw-progress, .admin-nw-flashcard, .admin-nw-habit, .admin-nw-stars, .admin-nw-map, .admin-nw-clock, .admin-nw-voice-player';
const findSoftBreaks = (root) => {
    const top = root.getBoundingClientRect().top;
    const spans = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim() || node.parentElement?.closest(UNSPLITTABLE)) continue;
        range.selectNodeContents(node);
        Array.from(range.getClientRects()).forEach((r) => {
            if (r.height > 0) spans.push([r.top - top, r.bottom - top]);
        });
    }
    root.querySelectorAll(UNSPLITTABLE).forEach((el) => {
        if (el.parentElement?.closest(UNSPLITTABLE)) return;
        const r = el.getBoundingClientRect();
        if (r.height > 0) spans.push([r.top - top, r.bottom - top]);
    });
    // End the page just below a line, halfway into the space before the next one
    const ends = spans.map(([, b]) => b);
    return ends
        .map((b) => {
            const next = spans.filter(([a]) => a >= b).reduce((min, [a]) => Math.min(min, a), b + 4);
            return (b + next) / 2;
        })
        .filter((y) => spans.every(([a, b]) => !(a < y - 0.5 && y + 0.5 < b)))
        .sort((a, b) => a - b);
};

// Every web link in the note (each line of a link that wraps), in CSS px from the note's
// top-left corner. Links to other notes are left out: they only work inside the site.
const findWebLinks = (root) => {
    const box = root.getBoundingClientRect();
    return Array.from(root.querySelectorAll('a[href]')).flatMap((link) => {
        const url = link.href;
        if (!/^(https?:|mailto:|tel:)/i.test(link.getAttribute('href') || '')) return [];
        return Array.from(link.getClientRects())
            .filter((r) => r.width > 0 && r.height > 0)
            .map((r) => ({ url, left: r.left - box.left, top: r.top - box.top, right: r.right - box.left, bottom: r.bottom - box.top }));
    });
};

/**
 * Lays a note out like the dashboard's pinned note (read-only, empty widgets left out),
 * off screen, then turns it into an A4 PDF and downloads it. Calls onDone(error?) when finished.
 */
const NotePdfExport = ({ note, notes, onDone }) => {
    const { t, language, formatNumber } = useContent();
    const rootRef = useRef(null);
    const onDoneRef = useRef(onDone);
    onDoneRef.current = onDone;

    const host = useMemo(() => {
        const el = document.createElement('div');
        el.className = 'admin-note-print-host';
        el.setAttribute('aria-hidden', 'true');
        return el;
    }, []);

    useLayoutEffect(() => {
        document.body.appendChild(host);
        return () => host.remove();
    }, [host]);

    // The note is captured once, when the download starts.
    const [snapshot] = React.useState(note);
    const { blocks, lowestRow, linkResults = {} } = useMemo(() => layoutReadOnlyBlocks(snapshot?.blocks, { definitions: snapshot?.definitions || '' }), [snapshot]);
    const markdown = useMemo(() => {
        if (blocks.length) return '';
        if (Array.isArray(snapshot?.blocks) && snapshot.blocks.length) return generateNoteContent(snapshot.blocks, { definitions: snapshot.definitions || '' });
        return snapshot?.content || '';
    }, [blocks.length, snapshot]);

    const title = snapshot?.title?.trim() || t('admin.notesSection.untitledNote');
    const updatedLabel = snapshot?.updatedAt ? formatUpdatedAt(snapshot.updatedAt, language, formatNumber) : '';

    useEffect(() => {
        let cancelled = false;
        const run = async () => {
            const root = rootRef.current;
            if (!root) return;
            // Widgets that size themselves after layout (map tiles, sketch colours) draw a
            // frame later; let them, so their pictures are in place before waiting on them.
            await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
            await waitForAssets(root);
            // Maps drawn on a canvas (world views) mark themselves while their pictures load
            for (let waited = 0; waited < 4000 && root.querySelector('[data-pending]'); waited += 100) {
                await new Promise((resolve) => setTimeout(resolve, 100));
            }
            const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
                import(/* webpackChunkName: "pdf" */ 'jspdf'),
                import(/* webpackChunkName: "pdf" */ 'html2canvas'),
            ]);
            if (cancelled) return;

            const breaks = findSafeBreaks(root);
            const softBreaks = findSoftBreaks(root);
            const links = findWebLinks(root);
            const canvas = await html2canvas(root, {
                scale: RENDER_SCALE,
                backgroundColor: '#ffffff',
                useCORS: true,
                logging: false,
                windowWidth: Math.max(document.documentElement.clientWidth, LAYOUT_WIDTH_PX + 40),
                onclone: (doc) => {
                    // Always light, like paper, whatever the screen theme.
                    doc.body.classList.remove('dark-mode');
                    const clone = doc.querySelector('.admin-note-print-root');
                    if (clone) flattenColors(doc, clone);
                },
            });
            if (cancelled) return;

            const pxPerCss = canvas.width / root.offsetWidth;
            const pxPerMm = canvas.width / CONTENT_W;
            const pagePx = Math.floor(CONTENT_H * pxPerMm);
            const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
            pdf.setProperties({ title });

            const slice = document.createElement('canvas');
            slice.width = canvas.width;
            const sliceCtx = slice.getContext('2d');
            let start = 0;
            let page = 0;
            while (start < canvas.height - 1) {
                const limit = start + pagePx;
                let end = Math.min(limit, canvas.height);
                if (limit < canvas.height) {
                    const lastFit = (list, minShare) => {
                        const fits = list
                            .map((y) => Math.round(y * pxPerCss))
                            .filter((y) => y > start + pagePx * minShare && y <= limit);
                        return fits.length ? fits[fits.length - 1] : null;
                    };
                    // Prefer ending the page between widgets, as long as the page stays mostly
                    // full; otherwise split a tall widget between two lines of text.
                    end = lastFit(breaks, 0.8) ?? lastFit(softBreaks, 0.3) ?? lastFit(breaks, 0.3) ?? end;
                }
                const height = end - start;
                slice.height = height;
                sliceCtx.fillStyle = '#ffffff';
                sliceCtx.fillRect(0, 0, slice.width, height);
                sliceCtx.drawImage(canvas, 0, start, canvas.width, height, 0, 0, canvas.width, height);
                if (page > 0) pdf.addPage();
                pdf.addImage(slice.toDataURL('image/png'), 'PNG', MARGIN_X, MARGIN_Y, CONTENT_W, height / pxPerMm, undefined, 'FAST');
                // Links on this page stay clickable: a link area over each one, clipped to the page
                links.forEach(({ url, left, top, right, bottom }) => {
                    const y1 = Math.max(top * pxPerCss, start);
                    const y2 = Math.min(bottom * pxPerCss, end);
                    if (y2 - y1 < 2) return;
                    pdf.link(
                        MARGIN_X + (left * pxPerCss) / pxPerMm,
                        MARGIN_Y + (y1 - start) / pxPerMm,
                        ((right - left) * pxPerCss) / pxPerMm,
                        (y2 - y1) / pxPerMm,
                        { url }
                    );
                });
                start = end;
                page += 1;
            }
            pdf.save(`${toFileName(title)}.pdf`);
        };

        run()
            .then(() => !cancelled && onDoneRef.current?.())
            .catch((err) => {
                console.error(err);
                if (!cancelled) onDoneRef.current?.(err);
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return createPortal(
        <div className="admin-page admin-note-print-root" ref={rootRef} style={{ width: LAYOUT_WIDTH_PX }}>
            <header className="admin-note-print-header">
                <h1 className="admin-note-print-title">{title}</h1>
                {(snapshot?.folder || updatedLabel) && (
                    <p className="admin-note-print-meta">
                        {snapshot?.folder && <span>/{snapshot.folder}</span>}
                        {snapshot?.folder && updatedLabel && <span aria-hidden="true"> · </span>}
                        {updatedLabel && <span>{updatedLabel}</span>}
                    </p>
                )}
            </header>
            {blocks.length > 0 ? (
                <div
                    className="admin-note-blocks admin-pinned-blocks admin-note-print-blocks"
                    // The editor's grid: same columns, 38px rows and widget sizes
                    style={{ gridTemplateRows: `repeat(${lowestRow}, 38px)` }}
                >
                    {blocks.map((block, index) => (
                        <NoteBlock
                            key={block.id || index}
                            block={block}
                            index={index}
                            readOnly={true}
                            notes={notes}
                            currentTime={Date.now()}
                            linkResults={linkResults[block.id]}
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

export default NotePdfExport;
