import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import { shortcutHint, useAdminShortcuts } from '../../utils/adminShortcuts';
import { confirmAction, notify } from '../../utils/adminDialog';
import { MAX_FILE_BYTES, deleteFile, listFiles, loadFile, renameFile, uploadFile } from '../../utils/filesApi';
import {
    BackIcon, DeleteIcon, DownloadIcon, ExitFullScreenIcon, FileIcon, FullScreenIcon, RenameIcon, UploadIcon,
} from './files/icons';
import '../../admin-files.css';

const PdfViewer = lazy(() => import(/* webpackChunkName: "pdf-viewer" */ './files/PdfViewer'));

const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

const FilesAdmin = () => {
    const { t, formatNumber, language } = useContent();
    const { id } = useParams();
    const navigate = useNavigate();
    const [files, setFiles] = useState(null); // null while loading
    const [loadFailed, setLoadFailed] = useState(false);
    const [upload, setUpload] = useState(null); // { name, progress, index, count }
    const [dragging, setDragging] = useState(false);
    const [fullScreen, setFullScreen] = useState(false);
    const [newName, setNewName] = useState(null); // text while renaming
    const inputRef = useRef(null);
    const dragDepth = useRef(0);
    const uploading = useRef(false);

    const current = files?.find((file) => file.id === id) || null;

    const refresh = useCallback(async () => {
        setLoadFailed(false);
        try {
            setFiles(await listFiles());
        } catch (error) {
            console.error('Files failed to load:', error);
            setLoadFailed(true);
        }
    }, []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    // Something uploaded on another device shows up when this one is looked at again
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === 'visible') listFiles().then(setFiles).catch(() => {});
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, []);

    useEffect(() => {
        setNewName(null);
        if (!id) setFullScreen(false);
    }, [id]);

    useAdminShortcuts({
        'files.exitFullScreen': () => {
            if (!fullScreen) return false;
            setFullScreen(false);
            return true;
        },
    });

    const formatSize = (bytes) => (bytes < 1024 * 1024
        ? t('admin.files.kilobytes', { n: formatNumber(Math.max(1, Math.round(bytes / 1024))) })
        : t('admin.files.megabytes', { n: formatNumber((bytes / 1024 / 1024).toFixed(1)) }));

    const formatDay = (value) => formatNumber(new Date(value).toLocaleDateString(
        language === 'kn' ? 'kn-IN' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }
    ));

    const uploadAll = async (list) => {
        const chosen = Array.from(list || []);
        if (!chosen.length || uploading.current) return;
        const good = chosen.filter((file) => {
            let problem = null;
            if (!isPdf(file)) problem = 'notPdf';
            else if (!file.size) problem = 'emptyFile';
            else if (file.size > MAX_FILE_BYTES) problem = 'tooLarge';
            if (problem) notify(t(`admin.files.${problem}`, { name: file.name }), { type: 'error' });
            return !problem;
        });

        uploading.current = true;
        const added = [];
        for (let i = 0; i < good.length; i++) {
            const file = good[i];
            const show = (progress) => setUpload({ name: file.name, progress, index: i + 1, count: good.length });
            show(0);
            try {
                const entry = await uploadFile(file, show);
                added.push(entry);
                setFiles((prev) => [entry, ...(prev || []).filter((other) => other.id !== entry.id)]);
            } catch (error) {
                console.error('Upload failed:', error);
                notify(t(error.status === 415 ? 'admin.files.notPdf' : 'admin.files.uploadFailed', { name: file.name }), { type: 'error' });
            }
        }
        uploading.current = false;
        setUpload(null);
        if (added.length === 1) {
            notify(t('admin.files.uploaded', { name: added[0].name }));
            navigate(`/admin/files/${added[0].id}`);
        } else if (added.length) {
            notify(t('admin.files.uploadedMany', { n: formatNumber(added.length) }));
        }
    };

    // Leaving the page would cut an upload short
    useEffect(() => {
        if (!upload) return undefined;
        const warn = (e) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [Boolean(upload)]);

    const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
    const dragHandlers = {
        onDragEnter: (e) => {
            if (!hasFiles(e)) return;
            dragDepth.current += 1;
            setDragging(true);
        },
        onDragLeave: (e) => {
            if (!hasFiles(e)) return;
            dragDepth.current -= 1;
            if (dragDepth.current <= 0) setDragging(false);
        },
        onDragOver: (e) => hasFiles(e) && e.preventDefault(),
        onDrop: (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            uploadAll(e.dataTransfer.files);
        },
    };

    const handleDownload = async () => {
        try {
            const href = URL.createObjectURL(await loadFile(current));
            const link = document.createElement('a');
            link.href = href;
            link.download = isPdf(current) ? current.name : `${current.name}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(href), 60000);
        } catch (error) {
            notify(t('admin.files.downloadFailed'), { type: 'error' });
        }
    };

    const handleRename = async (e) => {
        e.preventDefault();
        const name = newName.trim();
        setNewName(null);
        if (!name || name === current.name) return;
        try {
            const updated = await renameFile(current.id, name);
            setFiles((prev) => prev.map((file) => (file.id === updated.id ? updated : file)));
        } catch (error) {
            notify(t('admin.files.renameFailed'), { type: 'error' });
        }
    };

    const handleDelete = async () => {
        const file = current;
        if (!(await confirmAction(t('admin.files.deleteConfirm'), { itemName: file.name }))) return;
        try {
            await deleteFile(file.id);
            setFiles((prev) => prev.filter((other) => other.id !== file.id));
            notify(t('admin.dialog.deletedNamed', { name: file.name }));
            navigate('/admin/files', { replace: true });
        } catch (error) {
            notify(t('admin.files.deleteFailed'), { type: 'error' });
        }
    };

    const uploadButton = (
        <button
            type="button"
            className="files-btn files-btn-primary"
            data-shortcut="new"
            disabled={Boolean(upload)}
            onClick={() => inputRef.current.click()}
            title={`${t('admin.files.upload')} (${shortcutHint('files.new')})`}
        >
            <UploadIcon />
            <span>{t('admin.files.upload')}</span>
        </button>
    );

    const fullScreenLabel = t(fullScreen ? 'admin.files.exitFullScreen' : 'admin.files.fullScreen');

    return (
        <AdminLayout title={t('admin.files.title')} actions={uploadButton}>
            <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                hidden
                onChange={(e) => {
                    uploadAll(e.target.files);
                    e.target.value = '';
                }}
            />

            <div className={`files-shell${id ? ' is-open' : ''}${fullScreen ? ' is-full' : ''}`} {...dragHandlers}>
                <aside className="files-sidebar">
                    {upload && (
                        <div className="files-upload" role="status">
                            <span className="files-upload-name">{upload.name}</span>
                            <span className="files-meta">
                                {upload.count > 1
                                    ? t('admin.files.uploadingMany', { n: formatNumber(upload.index), total: formatNumber(upload.count) })
                                    : t('admin.files.uploading')}
                            </span>
                            <progress value={upload.progress} max="1" aria-label={t('admin.files.uploading')} />
                        </div>
                    )}
                    {loadFailed && !files && (
                        <div className="files-empty" role="alert">
                            <p>{t('admin.files.loadFailed')}</p>
                            <button type="button" className="files-btn" onClick={refresh}>{t('admin.files.retry')}</button>
                        </div>
                    )}
                    {!files && !loadFailed && <p className="files-empty">{t('admin.files.loading')}</p>}
                    {files && !files.length && !upload && (
                        <div className="files-empty">
                            <p>{t('admin.files.empty')}</p>
                            <p className="files-meta">{t('admin.files.emptyHint')}</p>
                        </div>
                    )}
                    {files && files.length > 0 && (
                        <nav className="files-list" data-shortcut="tabs" aria-label={t('admin.files.title')}>
                            {files.map((file) => (
                                <button
                                    key={file.id}
                                    type="button"
                                    className={`files-item${file.id === id ? ' active' : ''}`}
                                    aria-current={file.id === id ? 'page' : undefined}
                                    onClick={() => navigate(`/admin/files/${file.id}`)}
                                >
                                    <FileIcon />
                                    <span className="files-item-text">
                                        <span className="files-item-name">{file.name}</span>
                                        <span className="files-meta">{formatDay(file.createdAt)} · {formatSize(file.size)}</span>
                                    </span>
                                </button>
                            ))}
                        </nav>
                    )}
                </aside>

                <section className="files-viewer" aria-label={current?.name || t('admin.files.title')}>
                    {id && (
                        <div className="files-toolbar">
                            <button type="button" className="files-icon-btn files-back" onClick={() => navigate('/admin/files')} title={t('admin.files.back')} aria-label={t('admin.files.back')}>
                                <BackIcon />
                            </button>
                            {current && (newName !== null ? (
                                <form className="files-rename" onSubmit={handleRename}>
                                    <input
                                        type="text"
                                        autoFocus
                                        maxLength={200}
                                        value={newName}
                                        aria-label={t('admin.files.newName')}
                                        onChange={(e) => setNewName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key !== 'Escape') return;
                                            e.stopPropagation();
                                            setNewName(null);
                                        }}
                                    />
                                    <button type="submit" className="files-btn files-btn-primary">{t('admin.files.save')}</button>
                                </form>
                            ) : (
                                <>
                                    <h2 className="files-title" title={current.name}>{current.name}</h2>
                                    {/* Where the list is hidden (phone, full screen), the name is the switcher */}
                                    <select
                                        className="files-switcher"
                                        value={current.id}
                                        aria-label={t('admin.files.switchFile')}
                                        onChange={(e) => navigate(`/admin/files/${e.target.value}`, { replace: true })}
                                    >
                                        {files.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}
                                    </select>
                                    <div className="files-control-group">
                                        <button type="button" className="files-icon-btn" onClick={handleDownload} title={t('admin.files.download')} aria-label={t('admin.files.download')}><DownloadIcon /></button>
                                        <button type="button" className="files-icon-btn" onClick={() => setNewName(current.name)} title={t('admin.files.rename')} aria-label={t('admin.files.rename')}><RenameIcon /></button>
                                        <button type="button" className="files-icon-btn is-danger" onClick={handleDelete} title={t('admin.files.delete')} aria-label={t('admin.files.delete')}><DeleteIcon /></button>
                                        <button type="button" className="files-icon-btn files-full" data-shortcut="fullscreen" aria-pressed={fullScreen} onClick={() => setFullScreen((on) => !on)} title={`${fullScreenLabel} (${shortcutHint('files.fullScreen')})`} aria-label={fullScreenLabel}>
                                            {fullScreen ? <ExitFullScreenIcon /> : <FullScreenIcon />}
                                        </button>
                                    </div>
                                </>
                            ))}
                        </div>
                    )}
                    {current ? (
                        <Suspense fallback={<p className="files-placeholder">{t('admin.files.opening')}</p>}>
                            <PdfViewer file={current} />
                        </Suspense>
                    ) : (
                        <p className="files-placeholder">
                            {id && files ? t('admin.files.notFound') : t(id ? 'admin.files.opening' : 'admin.files.choose')}
                        </p>
                    )}
                </section>

                {dragging && <div className="files-drop" aria-hidden="true">{t('admin.files.dropHere')}</div>}
            </div>
        </AdminLayout>
    );
};

export default FilesAdmin;
