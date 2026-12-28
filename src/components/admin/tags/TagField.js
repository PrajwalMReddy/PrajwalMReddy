import React from 'react';
import { useContent } from '../../../utils/ContentContext';
import { toTags } from '../../../utils/tags';

/**
 * The tags of the item being edited: add with Enter, a comma or the button, and remove.
 * text is what is still being typed; the window adds it too on saving, so that it is not lost.
 */
const TagField = ({ tags, onChange, text, onText }) => {
    const { t } = useContent();
    const current = toTags(tags);

    const add = () => {
        if (toTags(text).length) onChange(toTags([...current, text]));
        onText('');
    };

    return (
        <div className="admin-todo-tags-section">
            <label className="admin-todo-tags-label">
                {t('admin.todoSection.modal.tags')} <span className="admin-todo-optional">({t('admin.todoSection.modal.optional')})</span>
            </label>
            <div className="admin-todo-tag-input-row">
                <input
                    type="text"
                    className="admin-todo-tag-input"
                    value={text}
                    aria-label={t('admin.todoSection.modal.tags')}
                    onChange={(e) => onText(e.target.value)}
                    onKeyDown={(e) => {
                        if ((e.key !== 'Enter' && e.key !== ',') || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        add();
                    }}
                    placeholder={t('admin.todoSection.modal.tagPlaceholder')}
                />
                <button type="button" className="admin-todo-tag-add-btn" onClick={add}>
                    {t('admin.todoSection.modal.addTag')}
                </button>
            </div>
            {current.length > 0 && (
                <div className="admin-todo-tag-pills">
                    {current.map((tag) => (
                        <span key={tag} className="admin-todo-tag-pill">
                            {tag}
                            <button
                                type="button"
                                className="admin-todo-tag-remove"
                                onClick={() => onChange(current.filter((other) => other !== tag))}
                                aria-label={t('admin.ui.todoModal.removeTag', { p0: tag })}
                                title={t('admin.ui.todoModal.removeTag2')}
                            >
                                ✕
                            </button>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
};

export default TagField;
