import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { toTags } from '../../../utils/tags';
import TagField from '../tags/TagField';

const NEW_FOLDER = '\n'; // no folder can be called this

/** An item's name, folder and tags, in the same window as a task's or a contact's. onSave gets { name, folder, tags }. */
const ItemModal = ({ item, folders, onClose, onSave }) => {
    const { t } = useContent();
    const [name, setName] = useState(item.name);
    const [folder, setFolder] = useState(item.folder || '');
    const [newFolder, setNewFolder] = useState('');
    const [tags, setTags] = useState(() => toTags(item.tags));
    const [newTag, setNewTag] = useState('');

    useEffect(() => {
        const onKeyDown = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    const save = (e) => {
        e.preventDefault();
        onSave({ name: name.trim() || item.name, folder: folder === NEW_FOLDER ? newFolder.trim() : folder, tags: toTags([...tags, newTag]) });
    };

    return (
        <div className="admin-todo-modal-overlay library-edit" onClick={onClose}>
            <form className="admin-todo-modal-card" role="dialog" aria-modal="true" aria-labelledby="library-edit-title" onClick={(e) => e.stopPropagation()} onSubmit={save}>
                <div className="admin-todo-modal-header">
                    <h3 id="library-edit-title" className="admin-todo-modal-title">{t('admin.library.edit')}</h3>
                    <button type="button" className="admin-todo-modal-close" onClick={onClose} aria-label={t('admin.actions.close')}>✕</button>
                </div>
                <div className="admin-todo-modal-body">
                    <div className="admin-todo-modal-form">
                        <div className="admin-todo-modal-field">
                            <label htmlFor="library-edit-name">{t('admin.library.name')}</label>
                            <input id="library-edit-name" type="text" maxLength={300} value={name} onChange={(e) => setName(e.target.value)} />
                        </div>
                        <div className="admin-todo-modal-field">
                            <label htmlFor="library-edit-folder">{t('admin.library.folders.folder')}</label>
                            <select id="library-edit-folder" value={folder} onChange={(e) => setFolder(e.target.value)}>
                                <option value="">{t('admin.library.folders.none')}</option>
                                {folders.map((name) => <option key={name} value={name}>{name}</option>)}
                                <option value={NEW_FOLDER}>{t('admin.notesSection.newFolderEllipsis')}</option>
                            </select>
                            {folder === NEW_FOLDER && (
                                <input type="text" className="library-edit-new-folder" autoFocus maxLength={200} value={newFolder}
                                    placeholder={t('admin.notesSection.newFolderNamePlaceholder')}
                                    aria-label={t('admin.notesSection.newFolderNamePlaceholder')}
                                    onChange={(e) => setNewFolder(e.target.value)} />
                            )}
                        </div>
                        <TagField tags={tags} onChange={setTags} text={newTag} onText={setNewTag} />
                    </div>
                </div>
                <div className="admin-todo-modal-footer">
                    <button type="button" className="admin-todo-modal-btn admin-todo-modal-btn-cancel" onClick={onClose}>{t('admin.todoSection.modal.cancel')}</button>
                    <button type="submit" className="admin-todo-modal-btn admin-todo-modal-btn-save">{t('admin.todoSection.modal.saveChanges')}</button>
                </div>
            </form>
        </div>
    );
};

export default ItemModal;
