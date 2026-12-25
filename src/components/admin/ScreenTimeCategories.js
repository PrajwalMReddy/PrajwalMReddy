import React, { useEffect, useRef, useState } from 'react';
import { confirmAction, notify } from '../../utils/adminDialog';

/**
 * The user's own categories: add, rename, delete. addingFor is an app or website that is waiting for
 * a new category; the next one added is given to it.
 */
const ScreenTimeCategories = ({ categories, addingFor, words, toneOf, onSave, onDelete, onCancelAdding }) => {
    const [name, setName] = useState('');
    const [saving, setSaving] = useState(false);
    const input = useRef(null);

    useEffect(() => {
        if (addingFor) input.current?.focus();
    }, [addingFor]);

    /** The name if it can be used, or null after saying why not. */
    const check = (value, id) => {
        const clean = value.trim().replace(/\s+/g, ' ');
        const isSame = (other) => other.toLowerCase() === clean.toLowerCase();
        if (clean && (isSame(words('other')) || categories.some((category) => category.id !== id && isSame(category.name)))) {
            notify(words('categoryExists'), { type: 'error' });
            return null;
        }
        return clean || null;
    };

    const add = async (event) => {
        event.preventDefault();
        const clean = check(name);
        if (!clean || saving) return;
        setSaving(true);
        if (await onSave({ name: clean })) setName('');
        setSaving(false);
    };

    const rename = async (event, category) => {
        const field = event.target;
        if (field.value.trim() === category.name) return;
        const clean = check(field.value, category.id);
        if (!clean || !(await onSave({ id: category.id, name: clean }))) field.value = category.name;
    };

    const remove = async (category) => {
        const ok = await confirmAction(words('deleteCategoryConfirm'), { itemName: category.name, detail: words('deleteCategoryDetail') });
        if (ok) onDelete(category);
    };

    return (
        <section className="bs-card">
            <header className="bs-card-head"><h2>{words('categories')}</h2></header>
            <p className="screen-time-note">{words(categories.length ? 'categoriesHelp' : 'categoriesNone')}</p>
            <div className="screen-time-categories">
                {categories.map((category) => (
                    <div key={category.id} className="screen-time-category" style={toneOf(category)}>
                        <input
                            key={category.name}
                            type="text"
                            maxLength="40"
                            size={Math.max(category.name.length, 4)}
                            defaultValue={category.name}
                            aria-label={words('categoryName')}
                            onBlur={(event) => rename(event, category)}
                            onKeyDown={(event) => event.key === 'Enter' && event.target.blur()}
                        />
                        <button
                            type="button"
                            aria-label={words('deleteCategory', { name: category.name })}
                            title={words('deleteCategory', { name: category.name })}
                            onClick={() => remove(category)}
                        >
                            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M1 1l8 8M9 1l-8 8" /></svg>
                        </button>
                    </div>
                ))}
                <form className="screen-time-category is-new" onSubmit={add}>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M6 1v10M1 6h10" /></svg>
                    <input
                        ref={input}
                        type="text"
                        maxLength="40"
                        size={Math.max(name.length, words('newCategory').length)}
                        value={name}
                        placeholder={words('newCategory')}
                        aria-label={addingFor ? words('newCategoryFor', { name: addingFor.name }) : words('newCategory')}
                        onChange={(event) => setName(event.target.value)}
                        onKeyDown={(event) => event.key === 'Escape' && onCancelAdding()}
                    />
                    {name.trim() && <button type="submit" disabled={saving}>{words('addCategory')}</button>}
                </form>
                {addingFor && <span className="screen-time-note" role="status">{words('newCategoryFor', { name: addingFor.name })}</span>}
            </div>
        </section>
    );
};

export default ScreenTimeCategories;
