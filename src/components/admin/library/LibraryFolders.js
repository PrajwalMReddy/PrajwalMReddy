import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { normalizeFolder } from '../notes/noteUtils';
import { FolderIcon } from './icons';

// Folders work as they do in Notes: an item carries the name of its folder, and folders that are
// still empty, and which ones stand open, are remembered on this device.
const FOLDERS_KEY = 'admin_library_folders';
const OPEN_KEY = 'admin_library_open_folders';
const ITEM_DRAG = 'application/x-library-item';

const useStoredList = (key) => {
    const [list, setList] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            return Array.isArray(saved) ? saved : [];
        } catch (error) {
            return [];
        }
    });
    useEffect(() => {
        try {
            localStorage.setItem(key, JSON.stringify(list));
        } catch (error) {
            // Private browsing, or no room left: remembered until the page is closed
        }
    }, [key, list]);
    return [list, setList];
};

const renamed = (list, from, to) => [...new Set(list.map((name) => (name === from ? to : name)).filter(Boolean))];

export const useLibraryFolders = (items) => {
    const [own, setOwn] = useStoredList(FOLDERS_KEY);
    const [open, setOpen] = useStoredList(OPEN_KEY);

    const folders = useMemo(
        () => [...new Set([...own, ...(items || []).map((item) => normalizeFolder(item.folder))])]
            .filter(Boolean).sort((a, b) => a.localeCompare(b)),
        [own, items]
    );
    const show = useCallback((names) => setOpen((list) => {
        const added = [names].flat().filter((name) => name && !list.includes(name));
        return added.length ? [...list, ...added] : list;
    }), [setOpen]);

    return {
        folders,
        open,
        show,
        toggle: (name) => setOpen((list) => (list.includes(name) ? list.filter((other) => other !== name) : [...list, name])),
        /** Returns the folder's name, or '' if there is none in what was typed. */
        create: (typed) => {
            const name = normalizeFolder(typed);
            if (!name) return '';
            setOwn((list) => (list.includes(name) ? list : [...list, name]));
            show(name);
            return name;
        },
        rename: (from, to) => {
            setOwn((list) => renamed(list, from, to));
            setOpen((list) => renamed(list, from, to));
        },
    };
};

/** A folder's name being typed: new, or another one for a folder there is. */
export const FolderNameForm = ({ initial = '', className, onSave, onCancel }) => {
    const { t } = useContent();
    const [name, setName] = useState(initial);
    return (
        <form className={className} onSubmit={(e) => { e.preventDefault(); onSave(normalizeFolder(name)); }}>
            <span className="admin-note-folder-icon" aria-hidden="true"><FolderIcon /></span>
            <input
                autoFocus
                type="text"
                maxLength={200}
                value={name}
                placeholder={t('admin.notesSection.folderNamePlaceholder')}
                aria-label={t(initial ? 'admin.ui.noteSidebar.renameFolder' : 'admin.notesSection.newFolderNamePlaceholder')}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key !== 'Escape') return;
                    e.stopPropagation();
                    onCancel();
                }}
            />
            <button type="submit" title={t('admin.notesSection.create')} aria-label={t('admin.notesSection.create')}>✓</button>
            <button type="button" onClick={onCancel} title={t('admin.notesSection.cancel')} aria-label={t('admin.notesSection.cancel')}>✕</button>
        </form>
    );
};

export const dragItem = (item) => ({
    draggable: true,
    onDragStart: (e) => {
        if (e.target !== e.currentTarget) return; // the link to the website is dragged as itself
        e.dataTransfer.setData(ITEM_DRAG, item.id);
        e.dataTransfer.effectAllowed = 'move';
    },
});

/** Lets an item be dropped here. */
const useItemDrop = (onDrop) => {
    const [over, setOver] = useState(false);
    const isItem = (e) => Array.from(e.dataTransfer.types).includes(ITEM_DRAG);
    return [over, {
        onDragOver: (e) => {
            if (!isItem(e)) return;
            e.preventDefault();
            setOver(true);
        },
        onDragLeave: (e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false),
        onDrop: (e) => {
            setOver(false);
            if (!isItem(e)) return;
            e.preventDefault();
            onDrop(e.dataTransfer.getData(ITEM_DRAG));
        },
    }];
};

const Folder = ({ name, count, isOpen, isCurrent, onToggle, onAdd, onRename, onDelete, onMove, children }) => {
    const { t, formatNumber } = useContent();
    const [renaming, setRenaming] = useState(false);
    const [over, dropProps] = useItemDrop((id) => onMove(id, name));
    const action = (label, sign, onClick, danger) => (
        <button type="button" className={`admin-note-action-icon${danger ? ' danger' : ''}`} onClick={onClick}
            title={label} aria-label={`${label}: ${name}`}>{sign}</button>
    );
    return (
        <li className={`admin-note-folder-group library-folder${over ? ' is-over' : ''}`} {...dropProps}>
            {renaming ? (
                <FolderNameForm initial={name} className="admin-note-rename-folder-form" onCancel={() => setRenaming(false)}
                    onSave={(to) => { setRenaming(false); if (to && to !== name) onRename(name, to); }} />
            ) : (
                <div className={`admin-note-folder-header${isCurrent ? ' is-current-folder' : ''}`}>
                    <button type="button" className="library-folder-open" aria-expanded={isOpen} onClick={() => onToggle(name)}>
                        <span className="admin-note-folder-chevron" aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                        <span className="admin-note-folder-icon" aria-hidden="true"><FolderIcon /></span>
                        <span className="admin-note-folder-title" title={name}>{name}</span>
                        <span className="admin-note-folder-count">{formatNumber(count)}</span>
                    </button>
                    <div className="admin-note-folder-actions">
                        {action(t('admin.library.folders.addTo'), '+', () => onAdd(name))}
                        {action(t('admin.actions.edit'), '✎', () => setRenaming(true))}
                        {action(t('admin.actions.delete'), '✕', () => onDelete(name), true)}
                    </div>
                </div>
            )}
            {isOpen && (
                <ul className="admin-note-folder-children library-folder-items">
                    {children}
                    {!count && (
                        <li>
                            <button type="button" className="admin-note-empty-folder-btn" onClick={() => onAdd(name)}>
                                <span aria-hidden="true">+</span> {t('admin.library.folders.addTo')}
                            </button>
                        </li>
                    )}
                </ul>
            )}
        </li>
    );
};

/** The Library's list: its folders, then what is in none. Everything in items is shown. */
const LibraryFolders = ({ items, folders, open, currentFolder, renderItem, label, onMove, ...actions }) => {
    const [over, dropProps] = useItemDrop((id) => onMove(id, ''));
    const inFolder = (name) => items.filter((item) => normalizeFolder(item.folder) === name);
    const loose = inFolder('');
    return (
        <ul className="library-list" aria-label={label}>
            {folders.map((name) => {
                const inside = inFolder(name);
                return (
                    <Folder key={name} name={name} count={inside.length} isOpen={open.includes(name)}
                        isCurrent={currentFolder === name} onMove={onMove} {...actions}>
                        {inside.map(renderItem)}
                    </Folder>
                );
            })}
            {folders.length > 0 ? (
                <li className={`library-loose${over ? ' is-over' : ''}`} {...dropProps}>
                    <ul className="library-folder-items">{loose.map(renderItem)}</ul>
                </li>
            ) : loose.map(renderItem)}
        </ul>
    );
};

export default LibraryFolders;
