import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import LoadError from '../LoadError';
import { shortcutHint, useAdminShortcuts } from '../../utils/adminShortcuts';
import { confirmAction, notify } from '../../utils/adminDialog';
import { toTags } from '../../utils/tags';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { findLibraryItem, libraryPath, librarySlug } from '../../utils/libraryPath';
import {
    ACCEPTED_FILES, MAX_FILE_BYTES, deleteItem, downloadName, fileType, listItems, loadFile, saveLink, updateItem, uploadFile,
} from '../../utils/libraryApi';
import ItemModal from './library/ItemModal';
import LibraryFolders, { FolderNameForm, dragItem, useLibraryFolders } from './library/LibraryFolders';
import LinkView from './library/LinkView';
import MediaView from './library/MediaView';
import TagBadges from './tags/TagBadges';
import TagFilter from './tags/TagFilter';
import { useTagFilter } from './tags/useTagFilter';
import {
    AudioIcon, BackIcon, CloseIcon, CheckIcon, DeleteIcon, DownloadIcon, ExitFullScreenIcon, FileIcon, FullScreenIcon, HeadphonesIcon,
    ImageIcon, LinkIcon, MoreIcon, OpenIcon, RenameIcon, SearchIcon, UploadIcon, VideoIcon,
} from './library/icons';
import '../../admin-library.css';

const PdfViewer = lazy(() => import(/* webpackChunkName: "pdf-viewer" */ './library/PdfViewer'));

const TYPE_ICONS = { website: LinkIcon, video: VideoIcon, image: ImageIcon, audio: AudioIcon, pdf: FileIcon };
const STATUSES = ['unread', 'read', 'audio'];
const LINKS_AT_ONCE = 3;
const NO_ITEMS = [];
const PHONE = '(max-width: 900px), (max-height: 500px) and (pointer: coarse)'; // as in admin-library.css

// The web addresses in pasted text: one, or a whole list of open tabs
const findLinks = (text) => [...new Set(String(text || '').split(/\s+/).filter((word) => /^https?:\/\/\S+\.\S+/i.test(word)))];

const isIn = (status, item) => (status === 'audio' ? Boolean(item.hasAudio) : item.read === (status === 'read'));

const isTyping = (target) => target.closest?.('input, textarea, select, [contenteditable="true"]');

const LibraryAdmin = () => {
    const { t, formatNumber, language } = useContent();
    const { id: address } = useParams();
    const navigate = useNavigate();
    const [items, setItems] = useState(null); // null while loading
    const [loadFailed, setLoadFailed] = useState(false);
    const [status, setStatus] = useState('unread');
    const [search, setSearch] = useState('');
    const [linkText, setLinkText] = useState('');
    const [tagText, setTagText] = useState(''); // tags for what is added next
    const [addFolder, setAddFolder] = useState(''); // the folder that what is added next goes into
    const [namingFolder, setNamingFolder] = useState(false);
    const [busy, setBusy] = useState(null); // { label, name, progress } while saving links or uploading
    const [dragging, setDragging] = useState(false);
    const [fullScreen, setFullScreen] = useState(false);
    const [editing, setEditing] = useState(false); // the open item's name and tags
    const [listening, setListening] = useState(false); // the controls for having the open PDF read aloud
    const [barsHidden, setBarsHidden] = useState(false); // while reading down a PDF that fills the screen
    const [menuOpen, setMenuOpen] = useState(false);
    const inputRef = useRef(null);
    const linkRef = useRef(null);
    const menuRef = useRef(null);
    const toolbarRef = useRef(null);
    const dragDepth = useRef(0);
    const working = useRef(false);
    const waiting = useRef([]); // files still to upload
    const [refused, setRefused] = useState([]); // why files were not uploaded; stays until dismissed
    const pageSave = useRef({ timer: null, id: null, page: null });

    const current = useMemo(() => (address && items ? findLibraryItem(address, items) : null), [address, items]);
    const id = current?.id || address;

    // An older address, or a name that has changed, gives way to the item's address now
    useEffect(() => {
        if (current && address !== librarySlug(current)) navigate(libraryPath(current), { replace: true });
    }, [current, address, navigate]);

    const tagFilter = useTagFilter('admin_library_selected_tags', items || NO_ITEMS);
    const hasTag = tagFilter.matches;
    const folderList = useLibraryFolders(items);
    const { folders, show: showFolders } = folderList;
    const narrowed = Boolean(search.trim() || tagFilter.selected.size);
    const visible = useMemo(() => {
        const words = search.toLowerCase().split(/\s+/).filter(Boolean);
        const matching = (items || []).filter((item) => {
            if (!hasTag(item)) return false;
            // A search looks through everything, read or not
            if (!words.length) return isIn(status, item);
            const text = [item.name, item.site, item.description, item.url, item.folder, ...toTags(item.tags)].join(' ').toLowerCase();
            return words.every((word) => text.includes(word));
        });
        // In the order they are listed: folder by folder, then the rest
        return [...folders, ''].flatMap((name) => matching.filter((item) => (item.folder || '') === name));
    }, [items, status, search, hasTag, folders]);
    // Folders without anything to show here are only in the way, except where things are put into them
    const shownFolders = folders.filter((name) => visible.some((item) => item.folder === name)
        || (!narrowed && (status === 'unread' || !items?.some((item) => item.folder === name))));

    // What is searched for, and what is open, can be seen without opening its folder first
    useEffect(() => {
        if (narrowed) showFolders([...new Set(visible.map((item) => item.folder))]);
    }, [narrowed, visible, showFolders]);
    const currentFolder = current?.folder || '';
    useEffect(() => showFolders(currentFolder), [currentFolder, id, showFolders]);

    // The switcher always holds the open item, even once it is marked read
    const choices = current && !visible.includes(current) ? [current, ...visible] : visible;

    const refresh = useCallback(async () => {
        try {
            setItems(await listItems());
            setLoadFailed(false);
        } catch (error) {
            console.error('Library failed to load:', error);
            setLoadFailed(true);
        }
    }, []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    // Something saved on another device shows up when this one is looked at again
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === 'visible' && !working.current) listItems().then(setItems).catch(() => {});
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, []);

    useEffect(() => {
        setEditing(false);
        setMenuOpen(false);
        setListening(false);
        if (!id) setFullScreen(false);
    }, [id]);

    useEffect(() => {
        if (!menuOpen) return undefined;
        const onPointerDown = (e) => {
            if (!menuRef.current?.contains(e.target)) setMenuOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [menuOpen]);

    const step = (by) => {
        if (!choices.length) return false;
        const at = choices.indexOf(current);
        const next = at < 0 ? 0 : (at + by + choices.length) % choices.length;
        navigate(libraryPath(choices[next]), { replace: at >= 0 });
        return true;
    };

    useAdminShortcuts({
        'library.previous': () => step(-1),
        'library.next': () => step(1),
        'library.exitFullScreen': () => {
            if (editing) setEditing(false);
            else if (menuOpen) setMenuOpen(false);
            else if (fullScreen) setFullScreen(false);
            else return false;
            return true;
        },
    });

    const replaceItem = (updated) =>
        setItems((prev) => (prev || []).map((item) => (item.id === updated.id ? { hasAudio: item.hasAudio, ...updated } : item)));
    const addItem = (added, replaced) =>
        setItems((prev) => [added, ...(prev || []).filter((item) => item.id !== added.id && item.id !== replaced)]);

    const handleAudio = useCallback((itemId, hasAudio) => {
        setItems((prev) => prev && prev.map((item) => (item.id === itemId && Boolean(item.hasAudio) !== hasAudio ? { ...item, hasAudio } : item)));
    }, []);

    // The page being read is saved a moment after it settles, and at once when the PDF is closed
    const savePage = useCallback(() => {
        const pending = pageSave.current;
        clearTimeout(pending.timer);
        if (!pending.id) return;
        updateItem(pending.id, { page: pending.page }).catch(() => {});
        pending.id = null;
    }, []);
    const handlePage = useCallback((itemId, page) => {
        const pending = pageSave.current;
        if (pending.id && pending.id !== itemId) savePage();
        clearTimeout(pending.timer);
        Object.assign(pending, { id: itemId, page, timer: setTimeout(savePage, 1500) });
        setItems((prev) => prev && prev.map((item) => (item.id === itemId ? { ...item, page } : item)));
    }, [savePage]);
    useEffect(() => savePage, [id, savePage]);
    useEffect(() => {
        const onHide = () => document.visibilityState === 'hidden' && savePage();
        document.addEventListener('visibilitychange', onHide);
        return () => document.removeEventListener('visibilitychange', onHide);
    }, [savePage]);

    const formatSize = (bytes) => (bytes < 1024 * 1024
        ? t('admin.library.kilobytes', { n: formatNumber(Math.max(1, Math.round(bytes / 1024))) })
        : t('admin.library.megabytes', { n: formatNumber((bytes / 1024 / 1024).toFixed(1)) }));

    const formatDay = (value) => formatNumber(new Date(value).toLocaleDateString(
        language === 'kn' ? 'kn-IN' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }
    ));

    const saveLinks = async (urls, details) => {
        if (!urls.length || working.current) return false;
        working.current = true;
        const failed = [];
        const problems = new Set();
        let lastPdf = null;
        let done = 0;
        let repeated = 0;
        const show = () => setBusy({
            name: urls.length === 1 ? urls[0] : '',
            label: urls.length === 1
                ? t('admin.library.savingLink')
                : t('admin.library.savingLinks', { n: formatNumber(done), total: formatNumber(urls.length) }),
            progress: done / urls.length,
        });
        show();
        const queue = [...urls];
        const worker = async () => {
            while (queue.length) {
                const url = queue.shift();
                try {
                    const { existed, replaced, pdfProblem, ...item } = await saveLink(url, details);
                    if (pdfProblem) problems.add(pdfProblem);
                    else if (item.type === 'pdf') lastPdf = item;
                    if (existed) {
                        repeated += 1;
                        replaceItem(item); // it may have new tags
                    } else addItem(item, replaced);
                } catch (error) {
                    console.error('Link not saved:', error);
                    failed.push(url);
                }
                done += 1;
                show();
            }
        };
        await Promise.all(Array.from({ length: LINKS_AT_ONCE }, worker));
        working.current = false;
        setBusy(null);

        const saved = urls.length - repeated - failed.length;
        if (saved) notify(saved === 1 ? t('admin.library.linkSaved') : t('admin.library.linksSaved', { n: formatNumber(saved) }));
        if (repeated && !(urls.length === 1 && problems.size)) {
            notify(repeated === 1 ? t('admin.library.alreadySaved') : t('admin.library.alreadySavedMany', { n: formatNumber(repeated) }), { type: 'info' });
        }
        problems.forEach((problem) => notify(t(`admin.library.pdfProblem.${problem}`), { type: 'error' }));
        if (urls.length === 1 && lastPdf) navigate(libraryPath(lastPdf));
        if (failed.length) {
            notify(t('admin.library.linksFailed'), { type: 'error' });
            setLinkText(failed.join(' ')); // still there to try again
            setTagText((details?.tags || []).join(', '));
        }
        if (waiting.current.length) uploadAll([]);
        return !failed.length;
    };

    // The tags typed beside what is being added, used once, and the folder chosen for it
    const takeDetails = () => {
        setTagText('');
        if (addFolder) showFolders(addFolder);
        return { tags: toTags(tagText), folder: addFolder };
    };

    const handleAdd = (e) => {
        e.preventDefault();
        const text = linkText.trim();
        if (!text) {
            linkRef.current.focus();
            return;
        }
        const links = findLinks(text);
        // A single address may be typed without https://
        if (!links.length && /^[^\s/]+\.[^\s]+$/.test(text)) links.push(text);
        if (!links.length) {
            notify(t('admin.library.notLink'), { type: 'error' });
            return;
        }
        if (working.current) return;
        setLinkText('');
        saveLinks(links, takeDetails());
    };

    const problemOf = (file) => {
        if (!fileType(file)) return 'notSupported';
        if (!file.size) return 'emptyFile';
        return file.size > MAX_FILE_BYTES ? 'tooLarge' : null;
    };
    const failureOf = (error) => {
        if (error.name === 'NotReadableError' || error.name === 'NotFoundError') return 'unreadable';
        return { 413: 'tooLarge', 415: 'notSupported', 507: 'noRoom' }[error.status] || 'uploadFailed';
    };

    // Files chosen while something is still being saved wait for their turn
    const uploadAll = async (list) => {
        const refuse = (file, problem) => setRefused((before) => [...before, t(`admin.library.${problem}`, { name: file.name })]);
        const chosen = Array.from(list || []);
        if (chosen.length && !working.current) setRefused([]);
        const accepted = chosen.filter((file) => {
            const problem = problemOf(file);
            if (problem) refuse(file, problem);
            return !problem;
        });
        const details = accepted.length ? takeDetails() : {};
        waiting.current.push(...accepted.map((file) => ({ file, details })));
        if (!waiting.current.length || working.current) return;

        working.current = true;
        const added = [];
        for (let n = 1; waiting.current.length; n++) {
            const { file, details } = waiting.current.shift();
            const show = (progress) => {
                const total = n + waiting.current.length;
                const label = total > 1
                    ? t('admin.library.uploadingMany', { n: formatNumber(n), total: formatNumber(total) })
                    : t('admin.library.uploading');
                setBusy({ name: file.name, label, progress });
            };
            show(0);
            try {
                const entry = await uploadFile(file, details, show);
                added.push(entry);
                addItem(entry);
            } catch (error) {
                console.error('Upload failed:', error);
                refuse(file, failureOf(error));
            }
        }
        working.current = false;
        setBusy(null);
        if (added.length === 1) {
            notify(t('admin.library.uploaded', { name: added[0].name }));
            navigate(libraryPath(added[0]));
        } else if (added.length) {
            notify(t('admin.library.uploadedMany', { n: formatNumber(added.length) }));
        }
    };

    // Leaving the page would cut an upload short
    useEffect(() => {
        if (!busy) return undefined;
        const warn = (e) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [Boolean(busy)]);

    // Pasting anywhere on the page saves the links or files on the clipboard
    const onPaste = useRef(null);
    onPaste.current = (e) => {
        if (isTyping(e.target) || document.body.hasAttribute('data-admin-dialog')) return;
        if (e.clipboardData.files.length) {
            e.preventDefault();
            uploadAll(e.clipboardData.files);
            return;
        }
        const links = findLinks(e.clipboardData.getData('text'));
        if (!links.length) return;
        e.preventDefault();
        saveLinks(links, takeDetails());
    };
    useEffect(() => {
        const listener = (e) => onPaste.current(e);
        document.addEventListener('paste', listener);
        return () => document.removeEventListener('paste', listener);
    }, []);

    const canDrop = (e) => Array.from(e.dataTransfer?.types || []).some((type) => type === 'Files' || type === 'text/uri-list');
    const dragHandlers = {
        onDragEnter: (e) => {
            if (!canDrop(e)) return;
            dragDepth.current += 1;
            setDragging(true);
        },
        onDragLeave: (e) => {
            if (!canDrop(e)) return;
            dragDepth.current -= 1;
            if (dragDepth.current <= 0) setDragging(false);
        },
        onDragOver: (e) => canDrop(e) && e.preventDefault(),
        onDrop: (e) => {
            if (!canDrop(e)) return;
            e.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            if (e.dataTransfer.files.length) uploadAll(e.dataTransfer.files);
            else saveLinks(findLinks(e.dataTransfer.getData('text/uri-list')), takeDetails());
        },
    };

    const toggleRead = async (item) => {
        const read = !item.read;
        replaceItem({ ...item, read });
        try {
            await updateItem(item.id, { read });
            notify(t(read ? 'admin.library.markedRead' : 'admin.library.markedUnread', { name: item.name }));
        } catch (error) {
            replaceItem(item);
            notify(t('admin.library.changeFailed'), { type: 'error' });
        }
    };

    // Changes one field of several items, a few at a time. What could not be changed goes back as it was.
    const changeFolder = async (moving, folder) => {
        const ids = new Set(moving.map((item) => item.id));
        setItems((prev) => prev.map((item) => (ids.has(item.id) ? { ...item, folder } : item)));
        const queue = [...moving];
        const failed = new Map();
        const worker = async () => {
            while (queue.length) {
                const item = queue.shift();
                try {
                    await updateItem(item.id, { folder });
                } catch (error) {
                    failed.set(item.id, item.folder || '');
                }
            }
        };
        await Promise.all(Array.from({ length: LINKS_AT_ONCE }, worker));
        if (!failed.size) return true;
        setItems((prev) => prev.map((item) => (failed.has(item.id) ? { ...item, folder: failed.get(item.id) } : item)));
        notify(t('admin.library.changeFailed'), { type: 'error' });
        return false;
    };
    const itemsIn = (name) => (items || []).filter((item) => item.folder === name);

    const moveItem = (itemId, folder) => {
        const item = items.find((other) => other.id === itemId);
        if (!item || (item.folder || '') === folder) return;
        if (folder) showFolders(folder);
        changeFolder([item], folder);
    };
    const renameFolder = async (from, to) => {
        folderList.create(to);
        if (addFolder === from) setAddFolder(to);
        const isNew = !folders.includes(to);
        if (await changeFolder(itemsIn(from), to)) folderList.rename(from, to);
        else if (isNew) folderList.rename(to, ''); // still listed if anything got there
    };
    const deleteFolder = async (name) => {
        if (!(await confirmAction(t('admin.notesSection.deleteConfirmFolder'), {
            itemName: name, detail: t('admin.library.folders.deleteDetail'),
        }))) return;
        if (addFolder === name) setAddFolder('');
        if (await changeFolder(itemsIn(name), '')) folderList.rename(name, '');
    };
    const addToFolder = (name) => {
        setAddFolder(name);
        linkRef.current.focus();
    };

    const handleDownload = async () => {
        setMenuOpen(false);
        try {
            const href = URL.createObjectURL(await loadFile(current));
            const link = document.createElement('a');
            link.href = href;
            link.download = downloadName(current);
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(href), 60000);
        } catch (error) {
            notify(t('admin.library.downloadFailed'), { type: 'error' });
        }
    };

    const closeEditor = useCallback(() => setEditing(false), []);
    const handleEdit = async (changes) => {
        setEditing(false);
        if (changes.folder) folderList.create(changes.folder);
        try {
            replaceItem(await updateItem(current.id, changes));
        } catch (error) {
            notify(t('admin.library.changeFailed'), { type: 'error' });
        }
    };

    const handleDelete = async () => {
        const item = current;
        setMenuOpen(false);
        if (!(await confirmAction(t('admin.library.deleteConfirm'), { itemName: item.name }))) return;
        try {
            if (pageSave.current.id === item.id) pageSave.current.id = null;
            await deleteItem(item.id);
            setItems((prev) => prev.filter((other) => other.id !== item.id));
            notify(t('admin.dialog.deletedNamed', { name: item.name }));
            navigate('/admin/library', { replace: true });
        } catch (error) {
            notify(t('admin.library.deleteFailed'), { type: 'error' });
        }
    };

    const describe = (item) => {
        if (item.source === 'link') return `${item.site} · ${formatDay(item.createdAt)}`;
        return `${t(`admin.library.types.${item.type}`)} · ${formatSize(item.size)} · ${formatDay(item.createdAt)}`;
    };

    // An opened item that covers the page (full screen, phone) gives the list back where it was
    const onPhone = useMediaQuery(PHONE);
    const covered = fullScreen || (Boolean(id) && onPhone);
    const readingPdf = covered && current?.type === 'pdf'; // the bars lie over the pages
    const listScroll = useRef(0);
    const shellRef = useRef(null);
    useLayoutEffect(() => {
        if (covered) return undefined;
        if (listScroll.current) window.scrollTo({ top: listScroll.current, behavior: 'instant' });
        const shell = shellRef.current;
        const follow = () => {
            listScroll.current = window.scrollY;
            shell.style.setProperty('--library-top', `${Math.max(16, Math.round(shell.getBoundingClientRect().top))}px`);
            // While the list goes on below the window the viewer reaches its very bottom, else it ends with the list
            const listEnd = shell.querySelector('.library-list')?.getBoundingClientRect().bottom ?? 0;
            shell.style.setProperty('--library-gap', `${Math.round(Math.min(32, Math.max(0, window.innerHeight - listEnd)))}px`);
        };
        follow();
        // Also when something above the list appears or goes, such as a notice
        const resize = new ResizeObserver(follow);
        resize.observe(document.body);
        window.addEventListener('scroll', follow, { passive: true });
        window.addEventListener('resize', follow);
        return () => {
            resize.disconnect();
            window.removeEventListener('scroll', follow);
            window.removeEventListener('resize', follow);
        };
    }, [covered]);

    // Opening an item brings all of it into view, below the top of the page where the viewer starts
    const opened = Boolean(current);
    useEffect(() => {
        if (!opened || covered) return;
        const shell = shellRef.current;
        if (shell.querySelector('.library-viewer').getBoundingClientRect().bottom <= window.innerHeight) return;
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: window.scrollY + shell.getBoundingClientRect().top - 16, behavior: calm ? 'instant' : 'smooth' });
    }, [opened, id, covered]);

    const fullScreenLabel = t(fullScreen ? 'admin.library.exitFullScreen' : 'admin.library.fullScreen');
    const readLabel = (item) => t(item.read ? 'admin.library.markUnread' : 'admin.library.markRead');

    return (
        <AdminLayout title={t('admin.library.title')}>
            <div className="library-page" {...dragHandlers}>
                <form className="admin-form admin-todo-form library-add" onSubmit={handleAdd}>
                    <h3>{t('admin.library.addTitle')}</h3>
                    <div className="admin-todo-form-row">
                        <label className="library-add-links">
                            <span>{t('admin.library.links')}</span>
                            <input
                                ref={linkRef}
                                type="text"
                                inputMode="url"
                                autoCapitalize="none"
                                autoComplete="off"
                                spellCheck="false"
                                data-shortcut="new"
                                value={linkText}
                                placeholder={t('admin.library.addPlaceholder')}
                                onChange={(e) => setLinkText(e.target.value)}
                            />
                        </label>
                        <label className="library-add-tags">
                            <span>{t('admin.todoSection.tags')}</span>
                            <input
                                type="text"
                                autoComplete="off"
                                value={tagText}
                                placeholder={t('admin.library.tagsPlaceholder')}
                                onChange={(e) => setTagText(e.target.value)}
                            />
                        </label>
                        {folders.length > 0 && (
                            <label className="library-add-folder">
                                <span>{t('admin.library.folders.folder')}</span>
                                <select
                                    value={addFolder}
                                    onChange={(e) => setAddFolder(e.target.value)}
                                >
                                    <option value="">{t('admin.library.folders.none')}</option>
                                    {folders.map((name) => <option key={name} value={name}>{name}</option>)}
                                </select>
                            </label>
                        )}
                        <input
                            ref={inputRef}
                            type="file"
                            accept={ACCEPTED_FILES}
                            multiple
                            hidden
                            onChange={(e) => {
                                uploadAll(e.target.files);
                                e.target.value = '';
                            }}
                        />
                        <button
                            type="button"
                            className="library-btn"
                            data-shortcut="upload"
                            onClick={() => inputRef.current.click()}
                            title={`${t('admin.library.uploadTitle')} (${shortcutHint('library.upload')})`}
                        >
                            <UploadIcon />
                            <span>{t('admin.library.chooseFiles')}</span>
                        </button>
                        <button type="submit" className="library-btn library-btn-primary" disabled={Boolean(busy)}>
                            {t('admin.library.add')}
                        </button>
                    </div>
                    {busy && (
                        <div className="library-upload" role="status">
                            <span className="library-meta">{busy.label}</span>
                            {busy.name && <span className="library-upload-name">{busy.name}</span>}
                            <progress value={busy.progress} max="1" aria-label={busy.label} />
                        </div>
                    )}
                    {refused.length > 0 && (
                        <div className="library-refused" role="alert">
                            <div>
                                <strong>{t('admin.library.notUploaded')}</strong>
                                <ul>{refused.map((reason, n) => <li key={n}>{reason}</li>)}</ul>
                            </div>
                            <button type="button" className="library-icon-btn" onClick={() => setRefused([])} title={t('admin.library.dismiss')} aria-label={t('admin.library.dismiss')}><CloseIcon /></button>
                        </div>
                    )}
                </form>

                <div className="admin-todo-nav-bar library-nav-bar">
                    <div className="admin-todo-nav-main">
                        <div className="admin-tabs" role="group" aria-label={t('admin.library.show')}>
                            {STATUSES.map((value) => {
                                const active = !search.trim() && status === value;
                                const count = (items || []).filter((item) => isIn(value, item)).length;
                                return (
                                    <button
                                        key={value}
                                        type="button"
                                        className={`admin-tab ${active ? 'active' : ''}`}
                                        aria-pressed={active}
                                        onClick={() => {
                                            setStatus(value);
                                            setSearch('');
                                        }}
                                    >
                                        {t(`admin.library.status.${value}`)}
                                        {items && <span className="admin-tab-badge">{formatNumber(count)}</span>}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="admin-todo-controls-group">
                            <div className="admin-todo-search-wrap">
                                <span className="admin-todo-search-icon"><SearchIcon /></span>
                                <input
                                    type="text"
                                    inputMode="search"
                                    className="admin-todo-search-input"
                                    data-shortcut="search"
                                    value={search}
                                    placeholder={t('admin.library.search')}
                                    aria-label={t('admin.library.search')}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key !== 'Escape' || !search) return;
                                        e.stopPropagation();
                                        setSearch('');
                                    }}
                                />
                                {search && (
                                    <button type="button" className="admin-todo-search-clear" onClick={() => setSearch('')} aria-label={t('admin.library.clearSearch')} title={t('admin.library.clearSearch')}>
                                        ✕
                                    </button>
                                )}
                            </div>
                            <TagFilter filter={tagFilter} />
                            {items?.length > 0 && (
                                <button type="button" className="admin-todo-tag-filter-btn library-new-folder" aria-expanded={namingFolder} onClick={() => setNamingFolder(true)}>
                                    {t('admin.notesSection.newFolderBtn')}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                <div ref={shellRef} className={`library-shell${id ? ' is-open' : ''}${fullScreen ? ' is-full' : ''}${items && !items.length && !id ? ' is-empty' : ''}`}>
                    <aside className="library-sidebar">
                        {loadFailed && !items && (
                            <LoadError centered message={t('admin.library.loadFailed')} onRetry={refresh} />
                        )}
                        {!items && !loadFailed && <p className="library-empty">{t('admin.library.loading')}</p>}
                        {items && !items.length && !busy && (
                            <div className="library-empty">
                                <p>{t('admin.library.empty')}</p>
                                <p className="library-meta">{t('admin.library.emptyHint')}</p>
                            </div>
                        )}
                        {items && items.length > 0 && !visible.length && (
                            <p className="library-empty">
                                {t(tagFilter.selected.size ? 'admin.library.noneWithTags' : search.trim() ? 'admin.library.noMatches' : `admin.library.none.${status}`)}
                            </p>
                        )}
                        {namingFolder && (
                            <FolderNameForm className="admin-note-new-folder-form" onCancel={() => setNamingFolder(false)}
                                onSave={(name) => { setNamingFolder(false); folderList.create(name); }} />
                        )}
                        {(visible.length > 0 || shownFolders.length > 0) && (
                            <LibraryFolders
                                items={visible}
                                folders={shownFolders}
                                open={folderList.open}
                                currentFolder={currentFolder}
                                label={t('admin.library.title')}
                                onToggle={folderList.toggle}
                                onAdd={addToFolder}
                                onRename={renameFolder}
                                onDelete={deleteFolder}
                                onMove={moveItem}
                                renderItem={(item) => {
                                    const Icon = TYPE_ICONS[item.type] || FileIcon;
                                    return (
                                        <li key={item.id} className={`library-item${item.id === id ? ' active' : ''}${item.read ? ' is-read' : ''}`} {...dragItem(item)}>
                                            <button
                                                type="button"
                                                className="library-item-open"
                                                aria-current={item.id === id ? 'page' : undefined}
                                                onClick={() => navigate(libraryPath(item))}
                                            >
                                                <Icon />
                                                <span className="library-item-text">
                                                    <span className="library-item-name">{item.name}</span>
                                                    <span className="library-meta">{describe(item)}</span>
                                                </span>
                                            </button>
                                            {item.url && (
                                                <a className="library-icon-btn" href={item.url} target="_blank" rel="noopener noreferrer" title={t('admin.library.openWebsite')} aria-label={`${t('admin.library.openWebsite')}: ${item.name}`}>
                                                    <OpenIcon />
                                                </a>
                                            )}
                                            <button type="button" className="library-icon-btn library-check" aria-pressed={item.read} onClick={() => toggleRead(item)} title={readLabel(item)} aria-label={`${readLabel(item)}: ${item.name}`}>
                                                <CheckIcon />
                                            </button>
                                            {toTags(item.tags).length > 0 && (
                                                <div className="library-item-tags"><TagBadges tags={item.tags} filter={tagFilter} /></div>
                                            )}
                                        </li>
                                    );
                                }}
                            />
                        )}
                    </aside>

                    <section className={`library-viewer${readingPdf ? ' is-reading' : ''}${readingPdf && barsHidden && !menuOpen ? ' bars-hidden' : ''}`} aria-label={current?.name || t('admin.library.title')}>
                        {id && (
                            <div className="library-toolbar" ref={toolbarRef}>
                                <button type="button" className="library-icon-btn library-back" onClick={() => navigate('/admin/library')} title={t('admin.library.back')} aria-label={t('admin.library.back')}>
                                    <BackIcon />
                                </button>
                                {current && (
                                    <>
                                        <h2 className="library-title" title={current.name}>{current.name}</h2>
                                        {/* Where the list is hidden (phone, full screen), the name is the switcher */}
                                        <select
                                            className="library-switcher"
                                            value={current.id}
                                            aria-label={t('admin.library.switchItem')}
                                            onChange={(e) => navigate(libraryPath(choices.find((item) => item.id === e.target.value)), { replace: true })}
                                        >
                                            {choices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                                        </select>
                                        <div className="library-control-group">
                                            <button type="button" className="library-icon-btn library-check" data-shortcut="read" aria-pressed={current.read} onClick={() => toggleRead(current)} title={`${readLabel(current)} (${shortcutHint('library.read')})`} aria-label={readLabel(current)}><CheckIcon /></button>
                                            {current.type === 'pdf' && (
                                                <button type="button" className="library-icon-btn library-check" aria-pressed={listening} onClick={() => setListening((on) => !on)} title={t('admin.library.listen.title')} aria-label={t('admin.library.listen.title')}><HeadphonesIcon /></button>
                                            )}
                                            <button type="button" className={`library-icon-btn library-full${fullScreen ? '' : ' not-on-phone'}`} data-shortcut="fullscreen" aria-pressed={fullScreen} onClick={() => setFullScreen((on) => !on)} title={`${fullScreenLabel} (${shortcutHint('library.fullScreen')})`} aria-label={fullScreenLabel}>
                                                {fullScreen ? <ExitFullScreenIcon /> : <FullScreenIcon />}
                                            </button>
                                            <div className="library-menu" ref={menuRef}>
                                                <button type="button" className="library-icon-btn" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} title={t('admin.library.more')} aria-label={t('admin.library.more')}><MoreIcon /></button>
                                                {menuOpen && (
                                                    <div className="library-menu-list">
                                                        <button type="button" onClick={() => { setMenuOpen(false); setEditing(true); }}><RenameIcon />{t('admin.library.edit')}</button>
                                                        {current.source === 'file' && current.url && (
                                                            <a href={current.url} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}><OpenIcon />{t('admin.library.openWebsite')}</a>
                                                        )}
                                                        {current.source === 'file' && <button type="button" onClick={handleDownload}><DownloadIcon />{t('admin.library.download')}</button>}
                                                        <button type="button" className="is-danger" onClick={handleDelete}><DeleteIcon />{t('admin.library.delete')}</button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                        {!current && (
                            <p className="library-placeholder">
                                {id && items ? t('admin.library.notFound') : t(id ? 'admin.library.opening' : 'admin.library.choose')}
                            </p>
                        )}
                        {current?.source === 'link' && <LinkView key={current.id} item={current} busy={Boolean(busy)} onSavePdf={() => saveLinks([current.url])} />}
                        {current?.type === 'pdf' && (
                            <Suspense fallback={<p className="library-placeholder">{t('admin.library.opening')}</p>}>
                                <PdfViewer file={current} onPage={handlePage} barsOverPages={readingPdf} toolbarRef={toolbarRef} onBarsHidden={setBarsHidden} listening={listening} onStopListening={() => setListening(false)} onAudio={handleAudio} />
                            </Suspense>
                        )}
                        {current?.source === 'file' && current.type !== 'pdf' && <MediaView item={current} />}
                    </section>
                </div>

                {editing && current && <ItemModal key={current.id} item={current} folders={folders} onClose={closeEditor} onSave={handleEdit} />}
                {dragging && <div className="library-drop" aria-hidden="true">{t('admin.library.dropHere')}</div>}
            </div>
        </AdminLayout>
    );
};

export default LibraryAdmin;
