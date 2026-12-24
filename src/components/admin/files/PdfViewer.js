import React, { useCallback, useEffect, useRef, useState } from 'react';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';
import { useContent } from '../../../utils/ContentContext';
import { loadFile } from '../../../utils/filesApi';
import { DOCUMENT_OPTIONS, loadViewer, pdfjsLib } from './pdfjs';
import { FitIcon, MinusIcon, NextIcon, PlusIcon, PreviousIcon } from './icons';

// Where each file was left, so switching back returns to the same page and zoom.
const places = new Map();

const distance = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

const PdfViewer = ({ file }) => {
    const { t, formatNumber } = useContent();
    const containerRef = useRef(null);
    const viewerRef = useRef(null);
    const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'password' | 'error'
    const [progress, setProgress] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const [page, setPage] = useState(1);
    const [pageCount, setPageCount] = useState(0);
    const [pageInput, setPageInput] = useState(null); // text while the page number is being typed
    const [zoom, setZoom] = useState(1);
    const [password, setPassword] = useState('');
    const [passwordWrong, setPasswordWrong] = useState(false);
    const submitPassword = useRef(null);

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
                const place = places.get(file.id);
                viewer.currentScaleValue = place?.scale || 'auto';
                if (place) viewer.currentPageNumber = Math.min(place.page, pdf.numPages);
            });
            eventBus.on('pagechanging', ({ pageNumber }) => setPage(pageNumber));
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
                places.set(file.id, { page: viewer.currentPageNumber, scale: viewer.currentScaleValue });
                viewer.setDocument(null);
            }
            viewerRef.current = null;
            submitPassword.current = null;
            resize?.disconnect();
            abort.abort();
            task?.destroy();
        };
    }, [file.id, attempt]);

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
        if (viewer && number >= 1 && number <= viewer.pagesCount) viewer.currentPageNumber = number;
    }, []);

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
        <div className="files-pdf">
            <div className="files-pdf-stage">
                <div className="files-pdf-scroll" ref={containerRef} tabIndex={0} role="document" aria-label={file.name}>
                    <div className="pdfViewer" />
                </div>

                {status === 'loading' && (
                    <div className="files-pdf-message" role="status">
                        <p>{t('admin.files.opening')}</p>
                        <progress value={progress} max="1" aria-label={t('admin.files.opening')} />
                    </div>
                )}
                {status === 'error' && (
                    <div className="files-pdf-message" role="alert">
                        <p>{t('admin.files.openFailed')}</p>
                        <button type="button" className="files-btn" onClick={() => setAttempt((n) => n + 1)}>
                            {t('admin.files.retry')}
                        </button>
                    </div>
                )}
                {status === 'password' && (
                    <form className="files-pdf-message" onSubmit={sendPassword}>
                        <label htmlFor="files-password">{t('admin.files.passwordNeeded')}</label>
                        <input
                            id="files-password"
                            type="password"
                            autoComplete="off"
                            autoFocus
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                        {passwordWrong && <p className="files-error" role="alert">{t('admin.files.passwordWrong')}</p>}
                        <button type="submit" className="files-btn files-btn-primary">{t('admin.files.open')}</button>
                    </form>
                )}
            </div>

            <div className={`files-pdf-controls${ready ? '' : ' is-waiting'}`}>
                <div className="files-control-group">
                    <button type="button" className="files-icon-btn" disabled={page <= 1} onClick={() => goToPage(page - 1)} title={t('admin.files.previousPage')} aria-label={t('admin.files.previousPage')}>
                        <PreviousIcon />
                    </button>
                    <span className="files-page-number">
                        <input
                            type="text"
                            inputMode="numeric"
                            value={pageInput ?? page}
                           
                            aria-label={t('admin.files.pageNumber')}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
                            onBlur={commitPage}
                            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        />
                        <span>/ {formatNumber(pageCount)}</span>
                    </span>
                    <button type="button" className="files-icon-btn" disabled={page >= pageCount} onClick={() => goToPage(page + 1)} title={t('admin.files.nextPage')} aria-label={t('admin.files.nextPage')}>
                        <NextIcon />
                    </button>
                </div>
                <div className="files-control-group">
                    <button type="button" className="files-icon-btn" onClick={() => viewerRef.current?.decreaseScale()} title={t('admin.files.zoomOut')} aria-label={t('admin.files.zoomOut')}>
                        <MinusIcon />
                    </button>
                    <span className="files-zoom">{formatNumber(Math.round(zoom * 100))}%</span>
                    <button type="button" className="files-icon-btn" onClick={() => viewerRef.current?.increaseScale()} title={t('admin.files.zoomIn')} aria-label={t('admin.files.zoomIn')}>
                        <PlusIcon />
                    </button>
                    <button type="button" className="files-icon-btn" onClick={() => { viewerRef.current.currentScaleValue = 'page-width'; }} title={t('admin.files.fitWidth')} aria-label={t('admin.files.fitWidth')}>
                        <FitIcon />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PdfViewer;
