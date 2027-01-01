import React, { useEffect, useState } from 'react';
import { CHASES, MAX_BOMBS, PLACES, SCENERIES } from '../../../platformer/tiles';
import { MAX_HEIGHT, MAX_WIDTH, MIN_HEIGHT } from '../../../platformer/world';

// A number that can be typed freely and counts once it is in range
const SizeInput = ({ value, min, max, onChange, ...rest }) => {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    const commit = () => {
        const size = Math.round(Number(text));
        if (!Number.isFinite(size) || text.trim() === '') return setText(String(value));
        const fitted = Math.max(min, Math.min(max, size));
        setText(String(fitted));
        if (fitted !== value) onChange(fitted);
        return undefined;
    };
    return (
        <input type="number" min={min} max={max} value={text} {...rest}
            onChange={(e) => setText(e.target.value)} onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
    );
};

const Field = ({ label, title, children }) => (
    <label className="konami-field" title={title}>
        <span>{label}</span>
        {children}
    </label>
);

const LANGUAGES = [['en', 'inEnglish'], ['kn', 'inKannada']];

/** One row of the table of words: what it is (and a note on which), then a box for each language. children: (lang) => the box. */
const Words = ({ label, note, t, children }) => (
    <div className="konami-words-row" role="group" aria-label={note ? `${label}, ${note}` : label}>
        <span className="konami-words-label" aria-hidden="true">{label}{note && <small>{note}</small>}</span>
        {LANGUAGES.map(([lang, name]) => (
            <label key={lang} className="konami-field">
                <span className="konami-words-lang">{t(`editor.${name}`)}</span>
                {children(lang)}
            </label>
        ))}
    </div>
);

/**
 * Everything about a level that isn't drawn: its names, size, look, rules and texts, and what is done to all of it.
 * The texts (story and ending, and the words of each inscription) are in both languages: { en, kn }.
 */
const LevelSettings = ({ id, level, isLast, saving, onChange, onResize, onFillFloor, onClear, onDelete, t, formatNumber }) => {
    const set = (field) => (e) => onChange(field, e.target.value);
    const writeText = (field, lang, value) => {
        const text = { ...level[field], [lang]: value };
        onChange(field, text.en || text.kn ? text : '');
    };
    const writeStone = (at, lang, value) => onChange('stones', level.stones.map((stone, i) => (i === at ? { ...stone, [lang]: value } : stone)));
    const writing = (field, label) => (
        <Words label={t(`editor.${label}`)} t={t}>
            {(lang) => <textarea rows={5} lang={lang} value={level[field]?.[lang] || ''} onChange={(e) => writeText(field, lang, e.target.value)} />}
        </Words>
    );

    return (
        <section className="konami-settings" id={id} aria-label={t('editor.settings')}>
            <div className="konami-words">
                <div className="konami-words-head" aria-hidden="true">
                    {LANGUAGES.map(([lang, name]) => <span key={lang}>{t(`editor.${name}`)}</span>)}
                </div>
                <Words label={t('editor.nameRow')} t={t}>
                    {(lang) => {
                        const field = lang === 'en' ? 'name' : 'nameKn';
                        return <input type="text" lang={lang} value={level[field] || ''} onChange={set(field)} />;
                    }}
                </Words>
                {writing('story', 'storyLabel')}
                {level.stones.map((stone, i) => (
                    <Words key={`${stone.c},${stone.r}`} label={level.stones.length > 1 ? t('editor.stoneNumber', { n: formatNumber(i + 1) }) : t('editor.inscription')}
                        note={t('editor.stoneColumn', { n: formatNumber(stone.c) })} t={t}>
                        {(lang) => <textarea rows={5} lang={lang} value={stone[lang]} onChange={(e) => writeStone(i, lang, e.target.value)} />}
                    </Words>
                ))}
                {isLast && writing('ending', 'endingLabel')}
            </div>

            <div className="konami-rules">
                <Field label={t('editor.widthLabel')} title={t('editor.widthTitle')}>
                    <SizeInput value={level.width} min={10} max={MAX_WIDTH} onChange={(width) => onResize(width, level.height)} />
                </Field>
                <Field label={t('editor.heightLabel')} title={t('editor.heightTitle')}>
                    <SizeInput value={level.height} min={MIN_HEIGHT} max={MAX_HEIGHT} onChange={(height) => onResize(level.width, height)} />
                </Field>
                <Field label={t('editor.sceneryLabel')}>
                    <select value={SCENERIES.includes(level.scenery) ? level.scenery : ''} onChange={set('scenery')}>
                        <option value="">{t('editor.sceneryAuto')}</option>
                        {SCENERIES.map((name) => <option key={name} value={name}>{t(`editor.scenery_${name}`)}</option>)}
                    </select>
                </Field>
                <Field label={t('editor.placeLabel')}>
                    <select value={level.place || ''} onChange={set('place')}>
                        <option value="">{t('editor.sceneryAuto')}</option>
                        {PLACES.map((name) => <option key={name} value={name}>{t(`editor.place_${name}`)}</option>)}
                    </select>
                </Field>
                <Field label={t('editor.chaseLabel')} title={t('editor.chaseTitle')}>
                    <select value={level.chase || 'off'} onChange={(e) => onChange('chase', e.target.value === 'off' ? '' : e.target.value)}>
                        {CHASES.map((name) => <option key={name} value={name}>{t(`editor.chase_${name}`)}</option>)}
                    </select>
                </Field>
                <Field label={t('editor.bombsLabel')} title={t('editor.bombsTitle')}>
                    <select value={level.bombs ?? ''} onChange={(e) => onChange('bombs', e.target.value === '' ? '' : Number(e.target.value))}>
                        <option value="">{t('editor.bombsAuto')}</option>
                        {Array.from({ length: MAX_BOMBS + 1 }, (_, n) => <option key={n} value={n}>{formatNumber(n)}</option>)}
                    </select>
                </Field>
                <div className="konami-whole-level" role="group" aria-label={t('editor.bulkActions')}>
                    <button type="button" className="konami-bulk-btn" onClick={onFillFloor} title={t('editor.fillBottomTitle')}>{t('editor.fillFloor')}</button>
                    <button type="button" className="konami-bulk-btn konami-bulk-btn-danger" onClick={onClear} title={t('editor.clearAllTitle')}>{t('editor.clearLevel')}</button>
                    <button type="button" className="konami-bulk-btn konami-bulk-btn-danger" onClick={onDelete} disabled={saving}>{t('editor.deleteLevel')}</button>
                </div>
            </div>
        </section>
    );
};

export default LevelSettings;
