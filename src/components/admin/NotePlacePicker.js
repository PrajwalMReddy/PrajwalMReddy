import React, { useId, useMemo, useRef, useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { normalizeFolder } from './notes/noteUtils';

const MAX_FOLDERS = 3;
const MAX_SHOWN = 6;

/** How well `text` matches: 0 starts with it, 1 has a word starting with it, 2 has it, -1 doesn't. */
const matchOf = (text, wanted) => {
    const at = text.toLowerCase().indexOf(wanted);
    if (at <= 0) return at;
    return text.toLowerCase().includes(` ${wanted}`) ? 1 : 2;
};

const best = (items, textOf, wanted) => items
    .map((item) => ({ item, match: matchOf(textOf(item), wanted) }))
    .filter(({ match }) => match >= 0)
    .sort((a, b) => a.match - b.match)
    .map(({ item }) => item);

/**
 * Where a captured note goes: a new note in a folder, or the end of an existing note. One box searches
 * both. `notes` come newest first; `value` is { folder, note: { id, title } | null }.
 */
const NotePlacePicker = ({ notes, folders, value, onChange }) => {
    const { t } = useContent();
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const inputRef = useRef(null);
    const id = useId();

    const places = useMemo(() => {
        const wanted = query.trim().toLowerCase();
        const typed = normalizeFolder(query);
        const inFolders = best(folders, (folder) => folder, wanted).slice(0, MAX_FOLDERS);
        const inNotes = best(notes, (note) => note.title, wanted);
        const found = [
            ...inNotes.slice(0, MAX_SHOWN - inFolders.length).map((note) => ({
                key: `note-${note.id}`, kind: 'addToNote', name: note.title, detail: note.folder && `/${note.folder}`,
                value: { folder: '', note: { id: note.id, title: note.title } },
            })),
            ...inFolders.map((folder) => ({
                key: `folder-${folder}`, kind: 'newInFolder', name: `/${folder}`, value: { folder, note: null },
            })),
        ];
        if (typed && !folders.some((folder) => folder.toLowerCase() === typed.toLowerCase())) {
            found.push({ key: 'new', kind: 'newFolder', name: `/${typed}`, value: { folder: typed, note: null } });
        }
        return found;
    }, [query, notes, folders]);

    const close = () => {
        setOpen(false);
        setQuery('');
        setActive(0);
    };
    const choose = (place) => {
        onChange(place.value);
        close();
    };

    const onKeyDown = (event) => {
        if (event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
        if (event.key === 'Escape' && open) {
            event.stopPropagation(); // closes the list, not the window
            close();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) setOpen(true);
            else if (places.length) setActive((active + (event.key === 'ArrowDown' ? 1 : places.length - 1)) % places.length);
        } else if (event.key === 'Enter' && open && places[active]) {
            event.preventDefault();
            choose(places[active]);
        }
    };

    const chosen = value.note ? value.note.title : value.folder && `/${value.folder}`;
    const label = t('admin.desktop.saveIn');

    return (
        <div className="desktop-capture-field is-wide">
            <label htmlFor={`${id}-input`}>{label}</label>
            <div className="desktop-capture-place">
                <input
                    ref={inputRef}
                    id={`${id}-input`}
                    type="text"
                    role="combobox"
                    autoComplete="off"
                    aria-expanded={open}
                    aria-controls={`${id}-list`}
                    aria-autocomplete="list"
                    aria-activedescendant={open && places[active] ? `${id}-${active}` : undefined}
                    className={chosen && !open ? 'is-chosen' : ''}
                    value={open ? query : chosen || ''}
                    placeholder={open ? t('admin.desktop.searchPlaces') : t('admin.desktop.newNote')}
                    onFocus={() => setOpen(true)}
                    onClick={() => setOpen(true)}
                    onBlur={close}
                    onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }}
                    onKeyDown={onKeyDown}
                />
                {chosen && !open && (
                    <button
                        type="button"
                        aria-label={t('admin.desktop.clearPlace')}
                        title={t('admin.desktop.clearPlace')}
                        onClick={() => onChange({ folder: '', note: null })}
                    >
                        ×
                    </button>
                )}
            </div>
            {open && (
                <ul id={`${id}-list`} role="listbox" aria-label={label} className="desktop-capture-places">
                    {places.map((place, n) => (
                        <li
                            key={place.key}
                            id={`${id}-${n}`}
                            role="option"
                            aria-selected={n === active}
                            // Before the box loses the focus, which closes the list
                            onMouseDown={(event) => { event.preventDefault(); choose(place); inputRef.current.blur(); }}
                            onMouseMove={() => setActive(n)}
                        >
                            <span>{place.name}</span>
                            <small>{[t(`admin.desktop.${place.kind}`), place.detail].filter(Boolean).join(' · ')}</small>
                        </li>
                    ))}
                    {!places.length && <li className="is-empty">{t('admin.desktop.noPlaces')}</li>}
                </ul>
            )}
        </div>
    );
};

export default NotePlacePicker;
