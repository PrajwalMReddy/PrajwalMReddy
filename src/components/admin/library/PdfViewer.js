import React, { useCallback, useEffect, useRef, useState } from 'react';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';
import { useContent } from '../../../utils/ContentContext';
import LoadError from '../../LoadError';
import { loadFile } from '../../../utils/libraryApi';
import { DOCUMENT_OPTIONS, loadViewer, pdfjsLib } from './pdfjs';
import { makeSelectable } from './scannedText';
import SelectionTools from './lookup/SelectionTools';
import ListenBar from './listen/ListenBar';
import { useSpokenMark } from './listen/useSpokenMark';
import { useReadingBars } from './useReadingBars';
import { FitIcon, MinusIcon, NextIcon, PlusIcon, PreviousIcon, TwoPagesIcon } from './icons';

// The zoom each file was left at. The page is kept on the server, so it follows you between devices.
const zooms = new Map();

// Two pages side by side is a choice for this device, used where there is room for them
const TWO_PAGES = 'library-two-pages';
const ROOM_FOR_TWO = 700;
const savedTwoPages = () => {
    try { return localStorage.getItem(TWO_PAGES) === 'true'; } catch { return false; }
};
const ONE_PAGE = 0; // pdf.js's SpreadMode
const LIKE_A_BOOK = 2; // the first page alone, then 2–3, 4–5…

// pdf.js puts the page it goes to at the very top, where the toolbar lies over it
const belowToolbar = (container) => {
    container.scrollTop -= parseFloat(getComputedStyle(container).getPropertyValue('--bar-top')) || 0;
};

const distance = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

/**
 * barsOverPages: the PDF fills the screen, and the toolbar (toolbarRef) and the controls below lie over it.
 * onBarsHidden: whether they are out of the way (see useReadingBars).
 * listening: whether the controls for reading it aloud are open. onAudio(id, has) hears whether any of it has audio.
 */
const PdfViewer = ({ file, onPage, barsOverPages, toolbarRef, onBarsHidden, listening, onStopListening, onAudio }) => {
    const { t, formatNumber } = useContent();
    const containerRef = useRef(null);
    const viewerRef = useRef(null);
    const controlsRef = useRef(null);
    const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'password' | 'error'
    const [progress, setProgress] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const [page, setPage] = useState(1);
    const [pageCount, setPageCount] = useState(0);
    const [pageInput, setPageInput] = useState(null); // text while the page number is being typed
    const [reading, setReading] = useState(() => new Set()); // scanned pages whose words are being recognized
    const [zoom, setZoom] = useState(1);
    const [twoPages, setTwoPages] = useState(savedTwoPages);
    const [hasRoom, setHasRoom] = useState(false);
    const spreadMode = twoPages && hasRoom ? LIKE_A_BOOK : ONE_PAGE;
    const spreadRef = useRef(spreadMode);
    spreadRef.current = spreadMode;
    const spoken = useSpokenMark(viewerRef, containerRef);
    const [password, setPassword] = useState('');
    const [passwordWrong, setPasswordWrong] = useState(false);
    const submitPassword = useRef(null);
    const reportPage = useRef(onPage);
    reportPage.current = onPage;

    useEffect(() => {
        const container = containerRef.current;
        const abort = new AbortController();
        const { signal } = abort;
        let task = null;
        let viewer = null;
        let resize = null;

        setStatus('loading');
        setProgress(0);
        setPage(1);
        setPageCount(0);
        setPageInput(null);
        setReading(new Set());
        setPassword('');
        setPasswordWrong(false);

        (async () => {
            const [{ EventBus, PDFLinkService, PDFViewer, LinkTarget }, blob] = await Promise.all([
                loadViewer(),
                loadFile(file, { signal, onProgress: (value) => !signal.aborted && setProgress(value) }),
            ]);
            const data = await blob.arrayBuffer();
            if (signal.aborted) return;

            task = pdfjsLib.getDocument({ data, ...DOCUMENT_OPTIONS });
            task.onPassword = (update, reason) => {
                if (signal.aborted) return;
                submitPassword.current = update;
                setPasswordWrong(reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD);
                setStatus('password');
            };
            const pdf = await task.promise;
            if (signal.aborted) return;

            const onTextLayer = makeSelectable(pdf, { id: file.id, signal, onReading: setReading });
            const eventBus = new EventBus();
            const linkService = new PDFLinkService({ eventBus, externalLinkTarget: LinkTarget.BLANK });
            viewer = new PDFViewer({
                container,
                eventBus,
                linkService,
                abortSignal: signal,
                annotationEditorMode: pdfjsLib.AnnotationEditorType.DISABLE,
            });
            linkService.setViewer(viewer);
            eventBus.on('pagesinit', () => {
                viewer.spreadMode = spreadRef.current;
                viewer.currentScaleValue = zooms.get(file.id) || 'auto';
                if (file.page > 1) {
                    viewer.currentPageNumber = Math.min(file.page, pdf.numPages);
                    belowToolbar(container);
                }
            });
            eventBus.on('pagechanging', ({ pageNumber }) => {
                setPage(pageNumber);
                reportPage.current(file.id, pageNumber);
            });
            eventBus.on('textlayerrendered', ({ source, pageNumber }) => {
                if (source.textLayer) onTextLayer(source.textLayer.div, pageNumber);
                spoken.redraw();
            });
            eventBus.on('scalechanging', ({ scale }) => setZoom(scale));
            viewer.setDocument(pdf);
            linkService.setDocument(pdf);
            viewerRef.current = viewer;
            setPageCount(pdf.numPages);
            setStatus('ready');

            // Fitted pages follow the window, a rotated phone and the full-screen button
            let frame = 0;
            resize = new ResizeObserver(() => {
                cancelAnimationFrame(frame);
                frame = requestAnimationFrame(() => {
                    const scale = viewer.currentScaleValue;
                    if (signal.aborted || !container.clientWidth || !Number.isNaN(Number(scale))) return;
                    viewer.currentScaleValue = scale;
                });
            });
            resize.observe(container);
        })().catch((error) => {
            if (signal.aborted) return;
            console.error('PDF failed to open:', error);
            setStatus('error');
        });

        return () => {
            if (viewer?.pdfDocument) {
                zooms.set(file.id, viewer.currentScaleValue);
                viewer.setDocument(null);
            }
            viewerRef.current = null;
            submitPassword.current = null;
            resize?.disconnect();
            abort.abort();
            task?.destroy();
        };
    }, [file.id, attempt]);

    useEffect(() => {
        const resize = new ResizeObserver(([entry]) => setHasRoom(entry.contentRect.width >= ROOM_FOR_TWO));
        resize.observe(containerRef.current);
        return () => resize.disconnect();
    }, []);

    useEffect(() => {
        const viewer = viewerRef.current;
        if (!viewer?.pagesCount || viewer.spreadMode === spreadMode) return;
        viewer.spreadMode = spreadMode;
        viewer.currentScaleValue = 'auto';
    }, [spreadMode]);

    useReadingBars({ active: barsOverPages, id: file.id, containerRef, toolbarRef, controlsRef, onHidden: onBarsHidden });

    const toggleTwoPages = () => {
        try { localStorage.setItem(TWO_PAGES, String(!twoPages)); } catch { /* only not remembered */ }
        setTwoPages(!twoPages);
    };

    // Pinch on a touch screen, and Ctrl+wheel or a trackpad pinch, zoom the pages and not the whole site
    useEffect(() => {
        const container = containerRef.current;
        let last = null;
        const zoomBy = (scaleFactor, x, y) =>
            viewerRef.current?.updateScale({ scaleFactor, origin: [x, y], drawingDelay: 300 });
        const onTouchStart = (e) => {
            last = e.touches.length === 2 ? distance(e.touches) : null;
        };
        const onTouchMove = (e) => {
            if (last === null || e.touches.length !== 2) return;
            e.preventDefault();
            const now = distance(e.touches);
            if (Math.abs(now - last) < 4) return; // finger jitter
            const [a, b] = e.touches;
            zoomBy(now / last, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
            last = now;
        };
        const onWheel = (e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            zoomBy(Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) / 200), e.clientX, e.clientY);
        };
        container.addEventListener('touchstart', onTouchStart, { passive: true });
        container.addEventListener('touchmove', onTouchMove, { passive: false });
        container.addEventListener('touchend', onTouchStart, { passive: true });
        container.addEventListener('wheel', onWheel, { passive: false });
        return () => {
            container.removeEventListener('touchstart', onTouchStart);
            container.removeEventListener('touchmove', onTouchMove);
            container.removeEventListener('touchend', onTouchStart);
            container.removeEventListener('wheel', onWheel);
        };
    }, []);

    const goToPage = useCallback((number) => {
        const viewer = viewerRef.current;
        if (!viewer || !(number >= 1 && number <= viewer.pagesCount)) return;
        viewer.currentPageNumber = number;
        belowToolbar(containerRef.current);
    }, []);
    const turnPage = (way) => {
        if (viewerRef.current?.[way]()) belowToolbar(containerRef.current);
    };

    const commitPage = () => {
        if (pageInput !== null) goToPage(parseInt(pageInput, 10));
        setPageInput(null);
    };

    const sendPassword = (e) => {
        e.preventDefault();
        if (!password || !submitPassword.current) return;
        setStatus('loading');
        submitPassword.current(password);
        setPassword('');
    };

    const ready = status === 'ready';

    return (
        <div className="library-pdf">
            <div className="library-pdf-stage">
                <div className="library-pdf-scroll" ref={containerRef} tabIndex={0} role="document" aria-label={file.name}>
                    <div className="pdfViewer" />
                </div>

                {ready && <SelectionTools key={file.id} containerRef={containerRef} />}
                {ready && reading.has(page) && (
                    <p className="library-pdf-reading" role="status">{t('admin.library.readingWords')}</p>
                )}
                {status === 'loading' && (
                    <div className="library-pdf-message" role="status">
                        <p>{t('admin.library.opening')}</p>
                        <progress value={progress} max="1" aria-label={t('admin.library.opening')} />
                    </div>
                )}
                {status === 'error' && (
                    <div className="library-pdf-message">
                        <LoadError centered message={t('admin.library.openFailed')} onRetry={() => setAttempt((n) => n + 1)} />
                    </div>
                )}
                {status === 'password' && (
                    <form className="library-pdf-message" onSubmit={sendPassword}>
                        <label htmlFor="library-password">{t('admin.library.passwordNeeded')}</label>
                        <input
                            id="library-password"
                            type="password"
                            autoComplete="off"
                            autoFocus
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                        {passwordWrong && <p className="library-error" role="alert">{t('admin.library.passwordWrong')}</p>}
                        <button type="submit" className="library-btn library-btn-primary">{t('admin.library.open')}</button>
                    </form>
                )}
            </div>

            <div ref={controlsRef} className="library-pdf-foot">
                {ready && listening && <ListenBar key={file.id} item={file} visiblePage={page} pageCount={pageCount} onMark={spoken.mark} onShow={spoken.show} onClose={onStopListening} onAudio={onAudio} />}
                <div className={`library-pdf-controls${ready ? '' : ' is-waiting'}`}>
                    <div className="library-control-group">
                        <button type="button" className="library-icon-btn" disabled={page <= 1} onClick={() => turnPage('previousPage')} title={t('admin.library.previousPage')} aria-label={t('admin.library.previousPage')}>
                            <PreviousIcon />
                        </button>
                        <span className="library-page-number">
                            <input
                                type="text"
                                inputMode="numeric"
                                value={pageInput ?? page}
                           
                                aria-label={t('admin.library.pageNumber')}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
                                onBlur={commitPage}
                                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                            />
                            <span>/ {formatNumber(pageCount)}</span>
                        </span>
                        <button type="button" className="library-icon-btn" disabled={page >= pageCount} onClick={() => turnPage('nextPage')} title={t('admin.library.nextPage')} aria-label={t('admin.library.nextPage')}>
                            <NextIcon />
                        </button>
                    </div>
                    <div className="library-control-group">
                        <button type="button" className="library-icon-btn" onClick={() => viewerRef.current?.decreaseScale()} title={t('admin.library.zoomOut')} aria-label={t('admin.library.zoomOut')}>
                            <MinusIcon />
                        </button>
                        <span className="library-zoom">{formatNumber(Math.round(zoom * 100))}%</span>
                        <button type="button" className="library-icon-btn" onClick={() => viewerRef.current?.increaseScale()} title={t('admin.library.zoomIn')} aria-label={t('admin.library.zoomIn')}>
                            <PlusIcon />
                        </button>
                        <button type="button" className="library-icon-btn" onClick={() => { viewerRef.current.currentScaleValue = 'page-width'; }} title={t('admin.library.fitWidth')} aria-label={t('admin.library.fitWidth')}>
                            <FitIcon />
                        </button>
                        {hasRoom && (
                            <button type="button" className="library-icon-btn library-two-pages" aria-pressed={twoPages} onClick={toggleTwoPages} title={t('admin.library.twoPages')} aria-label={t('admin.library.twoPages')}>
                                <TwoPagesIcon />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PdfViewer;
