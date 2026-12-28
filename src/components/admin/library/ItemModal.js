import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { toTags } from '../../../utils/tags';
import TagField from '../tags/TagField';

/** An item's name and tags, in the same window as a task's or a contact's. onSave gets { name, tags }. */
const ItemModal = ({ item, onClose, onSave }) => {
    const { t } = useContent();
    const [name, setName] = useState(item.name);
    const [tags, setTags] = useState(() => toTags(item.tags));
    const [newTag, setNewTag] = useState('');

    useEffect(() => {
        const onKeyDown = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    const save = (e) => {
        e.preventDefault();
        onSave({ name: name.trim() || item.name, tags: toTags([...tags, newTag]) });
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
