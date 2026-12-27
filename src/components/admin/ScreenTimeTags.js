import React, { useState } from 'react';
import { confirmAction } from '../../utils/adminDialog';
import { UNTAGGED } from '../../../lib/screenTime';
import { DeleteIcon, EditIcon } from './screenTimeIcons';

/**
 * The time of each tag in the period. Pressing one shows only what has it; the user's own can be renamed or deleted.
 * tags: [{ id, name, seconds }]. total: the time of everything.
 */
const ScreenTimeTags = ({ tags, total, selected, onToggle, onRename, onDelete, words, duration, percent, toneOf }) => {
    const [editing, setEditing] = useState(null); // a tag's id
    const most = Math.max(...tags.map(({ seconds }) => seconds), 1);
    const isShared = tags.reduce((sum, { seconds }) => sum + seconds, 0) > total;

    const rename = async (event, tag) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('name').trim();
        if (!name || name === tag.name || await onRename(tag, name)) setEditing(null);
    };

    const remove = async (tag) => {
        if (await confirmAction(words('deleteTagConfirm'), { itemName: tag.name, detail: words('deleteTagDetail') })) onDelete(tag);
    };

    return (
        <section className="bs-card">
            <header className="bs-card-head"><h2>{words('tags')}</h2></header>
            <p className="screen-time-note">{words('tagsHelp')} {isShared && words('tagsShared')}</p>
            <ul className="screen-time-tags">
                {tags.map((tag) => (
                    <li key={tag.id} className={selected.has(tag.id) ? 'is-selected' : ''} style={toneOf(tag.id)}>
                        {editing === tag.id ? (
                            <form className="screen-time-tag-form" onSubmit={(event) => rename(event, tag)}>
                                <input
                                    name="name"
                                    className="admin-todo-tag-input"
                                    maxLength="40"
                                    defaultValue={tag.name}
                                    aria-label={words('tagName')}
                                    autoFocus
                                    onFocus={(event) => event.target.select()}
                                    onKeyDown={(event) => {
                                        if (event.key !== 'Escape') return;
                                        event.stopPropagation();
                                        setEditing(null);
                                    }}
                                />
                                <button type="submit" className="screen-time-button">{words('save')}</button>
                                <button type="button" className="screen-time-button" onClick={() => setEditing(null)}>{words('cancel')}</button>
                            </form>
                        ) : (
                            <>
                                <button type="button" className="screen-time-tag" aria-pressed={selected.has(tag.id)} onClick={() => onToggle(tag.id)}>
                                    <span className="screen-time-dot" aria-hidden="true" />
                                    <strong>{tag.name}</strong>
                                    <span className="screen-time-track" aria-hidden="true"><span style={{ width: `${(tag.seconds / most) * 100}%` }} /></span>
                                    <span className="screen-time-tag-time">{duration(tag.seconds)}</span>
                                    <span className="screen-time-tag-share">{percent(tag.seconds, total)}</span>
                                </button>
                                {tag.id !== UNTAGGED && (
                                    <div className="admin-networking-card-quick-actions">
                                        <button type="button" className="admin-networking-card-icon-btn" onClick={() => setEditing(tag.id)} aria-label={words('renameTag', { name: tag.name })} title={words('renameTag', { name: tag.name })}>
                                            <EditIcon />
                                        </button>
                                        <button type="button" className="admin-networking-card-icon-btn is-danger" onClick={() => remove(tag)} aria-label={words('deleteTag', { name: tag.name })} title={words('deleteTag', { name: tag.name })}>
                                            <DeleteIcon />
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
};

export default ScreenTimeTags;
