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

const Field = ({ label, title, wide, children }) => (
    <label className={`konami-field${wide ? ' wide' : ''}`} title={title}>
        <span>{label}</span>
        {children}
    </label>
);

/**
 * Everything about a level that isn't drawn: its names, size, look, rules and texts, and what is done to all of it.
 * The texts (story, stone and ending) are in both languages: { en, kn }.
 */
const LevelSettings = ({ id, level, isLast, saving, onChange, onResize, onFillFloor, onClear, onDelete, t, formatNumber }) => {
    const set = (field) => (e) => onChange(field, e.target.value);
    const writeText = (field, lang, value) => {
        const text = { ...level[field], [lang]: value };
        onChange(field, text.en || text.kn ? text : '');
    };
    const texts = [['story', 'storyLabel'], ['stone', 'stoneLabel'], ...(isLast ? [['ending', 'endingLabel']] : [])];

    return (
        <section className="konami-settings" id={id} aria-label={t('editor.settings')}>
            <div className="konami-fields">
                <Field label={t('editor.nameLabel')} wide>
                    <input type="text" value={level.name || ''} onChange={set('name')} />
                </Field>
                <Field label={t('editor.nameKnLabel')} wide>
                    <input type="text" lang="kn" value={level.nameKn || ''} onChange={set('nameKn')} />
                </Field>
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
            </div>

            <div className="konami-texts">
                {texts.map(([field, label]) => (
                    <div key={field} className="konami-text" role="group" aria-label={t(`editor.${label}`)}>
                        <span className="konami-text-title">{t(`editor.${label}`)}</span>
                        {[['en', 'inEnglish'], ['kn', 'inKannada']].map(([lang, name]) => (
                            <Field key={lang} label={t(`editor.${name}`)}>
                                <textarea rows={3} lang={lang} value={level[field]?.[lang] || ''} onChange={(e) => writeText(field, lang, e.target.value)} />
                            </Field>
                        ))}
                    </div>
                ))}
            </div>

            <div className="konami-whole-level" role="group" aria-label={t('editor.bulkActions')}>
                <button type="button" className="konami-bulk-btn" onClick={onFillFloor} title={t('editor.fillBottomTitle')}>{t('editor.fillFloor')}</button>
                <button type="button" className="konami-bulk-btn konami-bulk-btn-danger" onClick={onClear} title={t('editor.clearAllTitle')}>{t('editor.clearLevel')}</button>
                <button type="button" className="konami-bulk-btn konami-bulk-btn-danger" onClick={onDelete} disabled={saving}>{t('editor.deleteLevel')}</button>
            </div>
        </section>
    );
};

export default LevelSettings;
