import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { fitCapture, hasDesktop } from '../../utils/desktop';
import { DEFAULT_LEAD_DAYS, DEFAULT_REPEAT, REMINDERS_API, REMINDER_REPEATS } from './dashboard/reminderUtils';
import NotePlacePicker from './NotePlacePicker';
import { announceAddition, placedBlocks, textBlock, withBlockBelow } from './notes/addToNote';
import { NOTES_API, generateNoteContent, normalizeFolder } from './notes/noteUtils';
import { RECURRENCE_DAYS, TODO_API } from './todo/todoUtils';

const KINDS = ['note', 'task', 'reminder'];
const PRIORITIES = ['low', 'medium', 'high'];
const TASK_REPEATS = ['none', 'daily', 'weekly', 'monthly'];
const DETAILS_HEIGHT = 72; // of the details box, where the window can be made to fit
const MORE_KEY = 'admin_capture_more_options';

/** The local day `days` from now, as YYYY-MM-DD. */
const dayFromNow = (days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
};

const emptyOptions = () => ({
    dueDate: '', priority: 'medium', recurrence: 'none', recurrenceDays: [], recurrenceUntil: '',
    scheduledAt: '', estimatedTime: '', link: '', tags: '', subtasks: '',
    folder: '', note: null, pinned: false,
    date: dayFromNow(0), repeat: DEFAULT_REPEAT, leadDays: String(DEFAULT_LEAD_DAYS),
});

export const emptyDraft = (kind = 'note') => ({ kind, title: '', details: '', options: emptyOptions() });

const partsOf = (text, separator) => [...new Set(text.split(separator).map((part) => part.trim()).filter(Boolean))];

const REQUESTS = {
    note: (title, details, options) => [NOTES_API, {
        title, content: details, folder: normalizeFolder(options.folder), pinned: options.pinned,
    }],
    task: (title, details, options) => [TODO_API, {
        title,
        description: details,
        dueDate: options.dueDate || null,
        priority: options.priority,
        recurrence: options.recurrence,
        recurrenceDays: options.recurrence === 'weekly' ? options.recurrenceDays : [],
        recurrenceUntil: options.recurrence === 'none' ? null : options.recurrenceUntil || null,
        scheduledAt: options.scheduledAt || null,
        estimatedTime: options.estimatedTime || null,
        link: options.link.trim(),
        tags: partsOf(options.tags, ','),
        subtasks: partsOf(options.subtasks, '\n').map((name, n) => ({ id: Date.now() + n, title: name, completed: false })),
    }],
    reminder: (title, details, options) => [REMINDERS_API, {
        title, note: details, date: options.date, repeat: options.repeat, leadDays: Number(options.leadDays) || 0,
    }],
};

const send = async (url, options) => {
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, credentials: 'include', ...options });
    if (!res.ok) throw new Error('save failed');
    return res.json();
};

/** Puts the text at the end of a note, starting from the note as it is now. */
const addToNote = async (id, title, details) => {
    const note = (await send(NOTES_API)).find((one) => one.id === id);
    if (!note) throw new Error('the note is gone');
    const block = textBlock([title, details].filter(Boolean).join('\n\n'));
    const { blocks, canvasRows } = withBlockBelow({ blocks: placedBlocks(note), canvasRows: note.canvasRows }, block);
    const content = generateNoteContent(blocks, { definitions: note.definitions });
    const saved = await send(`${NOTES_API}/${id}`, { method: 'PUT', body: JSON.stringify({ blocks, canvasRows, content }) });
    announceAddition(saved, block);
};

const Choices = ({ label, values, value, nameOf, wide = false, onChange }) => (
    <div className={`desktop-capture-field${wide ? ' is-wide' : ''}`} role="group" aria-label={label}>
        <span>{label}</span>
        <div className="desktop-capture-choices">
            {values.map((one) => (
                <button key={one} type="button" aria-pressed={value === one} onClick={() => onChange(one)}>{nameOf(one)}</button>
            ))}
        </div>
    </div>
);

const Field = ({ label, wide = false, children }) => (
    <label className={`desktop-capture-field${wide ? ' is-wide' : ''}`}>
        <span>{label}</span>
        {children}
    </label>
);

/** A date with the usual days one press away. Pressing the chosen day again clears it, where no date is needed. */
const DateChoice = ({ label, value, required = false, onChange }) => {
    const { t } = useContent();
    const days = [['today', dayFromNow(0)], ['tomorrow', dayFromNow(1)], ['nextWeek', dayFromNow(7)]];
    return (
        <div className="desktop-capture-field is-wide" role="group" aria-label={label}>
            <span>{label}</span>
            <div className="desktop-capture-date">
                <div className="desktop-capture-choices">
                    {days.map(([key, day]) => (
                        <button key={key} type="button" aria-pressed={value === day} onClick={() => onChange(value === day && !required ? '' : day)}>
                            {t(`admin.desktop.${key}`)}
                        </button>
                    ))}
                </div>
                <input type="date" value={value} aria-label={label} onChange={(event) => onChange(event.target.value)} />
            </div>
        </div>
    );
};

/**
 * What is written in the quick capture box, and its options: a note, a task or a reminder.
 * The page holds the draft, so that it outlasts this form while signed out.
 */
const CaptureForm = ({ draft, setDraft, notes, folders, onSaved }) => {
    const { t } = useContent();
    const { kind, title, details, options } = draft;
    const [more, setMore] = useState(() => localStorage.getItem(MORE_KEY) === 'true');
    const [status, setStatus] = useState('idle');
    const inputRef = useRef(null);
    const detailsRef = useRef(null);
    const bodyRef = useRef(null);
    const optionsRef = useRef(null);
    const showOptions = useRef(false);

    // Back in the box: ready to type, unless one of the options was being filled in
    useEffect(() => {
        const focus = () => {
            if (!document.activeElement || document.activeElement === document.body) inputRef.current?.focus();
        };
        window.addEventListener('focus', focus);
        return () => window.removeEventListener('focus', focus);
    }, []);

    // The window is made as tall as what is shown, so that nothing scrolls
    const fitted = useRef(0);
    const fit = useCallback(() => {
        if (!hasDesktop('fit_capture') || !optionsRef.current) return;
        const body = bodyRef.current;
        const shown = inputRef.current.offsetHeight + DETAILS_HEIGHT + optionsRef.current.offsetHeight
            + 2 * parseFloat(getComputedStyle(body).rowGap);
        const height = Math.ceil(window.innerHeight - body.clientHeight + shown);
        if (height === fitted.current) return;
        fitted.current = height;
        fitCapture(window.innerWidth, height).catch(() => {});
    }, []);
    useLayoutEffect(fit);
    useEffect(() => {
        const observer = new ResizeObserver(fit); // the options wrap differently once fonts load
        observer.observe(optionsRef.current);
        return () => observer.disconnect();
    }, [fit]);

    const change = (changes) => {
        setDraft((now) => ({ ...now, ...changes }));
        setStatus('idle');
    };
    const set = (key) => (value) => {
        setDraft((now) => ({ ...now, options: { ...now.options, [key]: value } }));
        setStatus('idle');
    };
    const typed = (key) => ({ value: options[key], onChange: (event) => set(key)(event.target.value) });

    // What goes into an existing note needs no title of its own
    const addingTo = kind === 'note' ? options.note : null;
    const written = Boolean(title.trim() || (addingTo && details.trim()));
    const canSave = written && status !== 'saving' && (kind !== 'reminder' || Boolean(options.date));

    const save = async () => {
        if (!canSave) return;
        setStatus('saving');
        try {
            if (addingTo) {
                await addToNote(addingTo.id, title.trim(), details.trim());
            } else {
                const [url, body] = REQUESTS[kind](title.trim(), details.trim(), options);
                await send(url, { method: 'POST', body: JSON.stringify(body) });
            }
            setDraft(emptyDraft(kind));
            setStatus('idle');
            inputRef.current?.focus();
            onSaved(kind);
        } catch {
            // Everything stays, so nothing typed is lost
            setStatus('failed');
        }
    };

    const onKeyDown = (event) => {
        if (!event.ctrlKey && !event.metaKey) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            save();
        } else if (KINDS[Number(event.key) - 1]) {
            event.preventDefault();
            change({ kind: KINDS[Number(event.key) - 1] });
        }
    };

    const onTitleKeyDown = (event) => {
        if (event.key !== 'Enter' || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
        event.preventDefault();
        detailsRef.current.focus();
    };

    const toggleMore = () => {
        localStorage.setItem(MORE_KEY, String(!more));
        setMore(!more);
        showOptions.current = !more;
    };
    // The window is small: each kind opens at its text, and asking for more options shows them
    useEffect(() => {
        if (showOptions.current) optionsRef.current.scrollIntoView({ block: 'start' });
        else bodyRef.current.scrollTop = 0;
        showOptions.current = false;
    }, [more, kind]);

    const modal = (key) => t(`admin.todoSection.modal.${key}`);

    return (
        <div role="main" className="desktop-capture" onKeyDown={onKeyDown}>
            <div className="desktop-capture-kinds" role="group" aria-label={t('admin.desktop.kind')}>
                {KINDS.map((option, n) => (
                    <button
                        key={option}
                        type="button"
                        title={`Ctrl+${n + 1}`}
                        aria-pressed={kind === option}
                        onClick={() => { change({ kind: option }); inputRef.current?.focus(); }}
                    >
                        {t(`admin.desktop.${option}`)}
                    </button>
                ))}
                {kind === 'task' && (
                    <button type="button" className="desktop-capture-more" aria-expanded={more} onClick={toggleMore}>
                        {t(`admin.desktop.${more ? 'fewerOptions' : 'moreOptions'}`)}
                    </button>
                )}
            </div>

            <div ref={bodyRef} className="desktop-capture-body">
                <input
                    ref={inputRef}
                    type="text"
                    autoFocus
                    className="desktop-capture-title"
                    value={title}
                    aria-label={t('admin.desktop.title')}
                    placeholder={t(`admin.desktop.${addingTo ? 'titleOptional' : 'title'}`)}
                    onChange={(event) => change({ title: event.target.value })}
                    onKeyDown={onTitleKeyDown}
                />
                <textarea
                    ref={detailsRef}
                    value={details}
                    aria-label={t('admin.desktop.details')}
                    placeholder={t('admin.desktop.details')}
                    onChange={(event) => change({ details: event.target.value })}
                />

                <div ref={optionsRef} className="desktop-capture-options">
                    {kind === 'note' && (
                        <>
                            <NotePlacePicker
                                notes={notes}
                                folders={folders}
                                value={{ folder: options.folder, note: options.note }}
                                onChange={({ folder, note }) => { set('folder')(folder); set('note')(note); }}
                            />
                            {!addingTo && (
                                <label className="desktop-capture-check">
                                    <input type="checkbox" checked={options.pinned} onChange={(event) => set('pinned')(event.target.checked)} />
                                    {t('admin.notesSection.pinToDashboard')}
                                </label>
                            )}
                        </>
                    )}

                    {kind === 'reminder' && (
                        <>
                            <DateChoice label={t('admin.reminders.manage.date')} value={options.date} required onChange={set('date')} />
                            <Choices
                                wide
                                label={t('admin.reminders.manage.repeat')}
                                values={REMINDER_REPEATS}
                                value={options.repeat}
                                nameOf={(one) => t(`admin.reminders.repeats.${one}`)}
                                onChange={set('repeat')}
                            />
                            <Field label={t('admin.reminders.manage.leadDays')}>
                                <input type="number" min="0" max="60" {...typed('leadDays')} />
                            </Field>
                        </>
                    )}

                    {kind === 'task' && (
                        <>
                            <DateChoice label={modal('dueDate')} value={options.dueDate} onChange={set('dueDate')} />
                            <Choices
                                label={modal('priority')}
                                values={PRIORITIES}
                                value={options.priority}
                                nameOf={(one) => t(`admin.todoSection.priorities.${one}`)}
                                onChange={set('priority')}
                            />
                        </>
                    )}

                    {kind === 'task' && more && (
                        <>
                            <Field label={modal('estimatedTime')}><input type="number" min="1" {...typed('estimatedTime')} /></Field>
                            <Choices
                                wide
                                label={modal('recurrence')}
                                values={TASK_REPEATS}
                                value={options.recurrence}
                                nameOf={(one) => modal(`recurrenceOptions.${one}`)}
                                onChange={set('recurrence')}
                            />
                            {options.recurrence === 'weekly' && (
                                <div className="desktop-capture-field is-wide" role="group" aria-label={modal('repeatOnWeekdays')}>
                                    <div className="desktop-capture-choices">
                                        {RECURRENCE_DAYS.map((day) => {
                                            const chosen = options.recurrenceDays.includes(day);
                                            return (
                                                <button
                                                    key={day}
                                                    type="button"
                                                    aria-pressed={chosen}
                                                    onClick={() => set('recurrenceDays')(chosen
                                                        ? options.recurrenceDays.filter((one) => one !== day)
                                                        : [...options.recurrenceDays, day])}
                                                >
                                                    {modal(`weekdays.${day}`)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            <Field label={modal('showTaskOn')}><input type="date" {...typed('scheduledAt')} /></Field>
                            {options.recurrence !== 'none' && (
                                <Field label={modal('repeatUntil')}>
                                    <input type="date" min={options.dueDate || undefined} {...typed('recurrenceUntil')} />
                                </Field>
                            )}
                            <Field label={modal('link')}><input type="url" placeholder={modal('linkPlaceholder')} {...typed('link')} /></Field>
                            <Field label={modal('tags')}><input type="text" placeholder={t('admin.desktop.tagsHint')} {...typed('tags')} /></Field>
                            <Field wide label={modal('subtasks')}><textarea rows="2" placeholder={t('admin.desktop.subtasksHint')} {...typed('subtasks')} /></Field>
                        </>
                    )}
                </div>
            </div>

            <div className="desktop-capture-footer">
                <span role="status">{t(`admin.desktop.${status === 'failed' ? 'failed' : 'hint'}`)}</span>
                <button type="button" className="desktop-capture-save" disabled={!canSave} onClick={save}>
                    {t('admin.desktop.save')}
                </button>
            </div>
        </div>
    );
};

export default CaptureForm;
