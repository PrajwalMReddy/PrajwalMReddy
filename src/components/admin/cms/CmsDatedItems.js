import React from 'react';
import { useContent } from '../../../utils/ContentContext';
import { confirmAction } from '../../../utils/adminDialog';
import FeatureButton from './FeatureButton';
import { CmsIconButton } from './CmsOrder';

// What the Collections and Updates tabs share: the page's title card and rows of dated items.
// Every string is stored in both languages.
export const emptyText = () => ({ en: '', kn: '' });
export const newId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

// Items are kept newest first by date; there is no manual order.
export const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');

export function todayIso() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const toFormItems = (items, fallbackDate) => (Array.isArray(items) ? items : []).map((item) => ({
    id: item.id || newId('item'),
    text: { ...emptyText(), ...(item.text || {}) },
    note: { ...emptyText(), ...(item.note || {}) },
    url: item.url || '',
    date: [item.date, fallbackDate].find((date) => DATE_RE.test(date || ''))?.slice(0, 10) || '',
    featured: Boolean(item.featured),
})).sort(byDateDesc);

// Fill an empty language from the other, so neither site shows a blank line.
export const fill = (txt) => ({ en: (txt.en || txt.kn || '').trim(), kn: (txt.kn || txt.en || '').trim() });

/** The items as they are stored: without the ones that have no text yet. */
export const toStoredItems = (items) => items
    .filter((it) => (it.text.en || it.text.kn || '').trim())
    .map((it) => {
        const note = fill(it.note);
        return {
            id: it.id,
            text: fill(it.text),
            ...(note.en ? { note } : {}),
            url: it.url.trim(),
            date: DATE_RE.test(it.date || '') ? it.date : todayIso(),
            ...(it.featured ? { featured: true } : {}),
        };
    })
    .sort(byDateDesc);

export const LanguagePills = ({ value, onChange }) => {
    const { t } = useContent();
    return (
        <div className="cms-action-bar">
            <div className="cms-action-bar-left">
                <div className="cms-lang-pills">
                    {[['en', 'admin.labels.english'], ['kn', 'admin.labels.kannada']].map(([lang, label]) => (
                        <button key={lang} type="button" className={`cms-lang-pill-btn ${value === lang ? 'active' : ''}`}
                            aria-pressed={value === lang} onClick={() => onChange(lang)}>
                            {t(label)}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};

export const PageCard = ({ title, description, updatedAt, form, langTab, setField }) => {
    const { t, formatDate } = useContent();
    return (
        <div className="cms-form-card">
            <div className="cms-form-card-header">
                <h3 className="cms-form-heading" style={{ fontSize: '1.05rem', margin: 0 }}>
                    {title} ({t(langTab === 'en' ? 'admin.labels.english' : 'admin.labels.kannada')})
                </h3>
                <p className="cms-form-card-sub">{description}</p>
                {updatedAt && (
                    <p className="cms-form-card-sub">{t('admin.now.lastUpdated', { date: formatDate(updatedAt) })}</p>
                )}
            </div>
            <div className="cms-form-row">
                {[['heading', 'admin.now.pageTitle'], ['intro', 'admin.now.introLabel']].map(([field, label]) => (
                    <div key={field} className="cms-form-group">
                        <label className="cms-form-label" htmlFor={`cms-page-${field}`}>{t(label)}</label>
                        <input id={`cms-page-${field}`} type="text" className="cms-input" value={form[field][langTab] || ''}
                            onChange={(e) => setField(field, e.target.value)} />
                    </div>
                ))}
            </div>
        </div>
    );
};

/** onChange gets a function from the old items to the new ones. The card's head shows heading, the add button and tools. */
const CmsDatedItems = ({ heading, tools, addClass, items, onChange, langTab, textPlaceholder, emptyMessage, addLabel, isPast, canFeature }) => {
    const { t } = useContent();
    const update = (id, change) => onChange((list) => list.map((it) => (it.id === id ? { ...it, ...change(it) } : it)));

    const remove = async (item) => {
        const name = (item.text[langTab] || item.text.en || item.text.kn).trim();
        if (name && !(await confirmAction(t('admin.messages.confirmDelete'), { itemName: name }))) return;
        onChange((list) => list.filter((it) => it.id !== item.id));
    };

    const add = () => onChange((list) => [
        { id: newId('item'), text: emptyText(), note: emptyText(), url: '', date: todayIso() }, ...list,
    ]);

    return (
        <>
            <div className="cms-list-head">
                {heading}
                <button type="button" className={`cms-btn ${addClass}`} onClick={add}>{addLabel}</button>
                {tools}
            </div>

            {items.length === 0 ? (
                <p className="cms-form-card-sub">{emptyMessage}</p>
            ) : (
                <div className={`cms-now-cols${canFeature ? ' can-feature' : ''}`} aria-hidden="true">
                    <span>{t('admin.now.itemText')}</span>
                    <span>{t('admin.now.itemDate')}</span>
                    <span>{t('admin.now.itemUrl')}</span>
                    <span/>
                </div>
            )}

            {items.map((item) => {
                const past = isPast?.(item);
                return (
                    <div key={item.id} className={`cms-now-item${past ? ' is-past' : ''}${canFeature ? ' can-feature' : ''}`}>
                        <div className="cms-form-group">
                            <input type="text" className="cms-input" value={item.text[langTab] || ''}
                                placeholder={textPlaceholder} aria-label={t('admin.now.itemText')}
                                onChange={(e) => update(item.id, (it) => ({ text: { ...it.text, [langTab]: e.target.value } }))} />
                        </div>
                        <div className="cms-form-group">
                            <input type="date" className="cms-input" value={item.date} aria-label={t('admin.now.itemDate')}
                                onChange={(e) => update(item.id, () => ({ date: e.target.value }))} />
                        </div>
                        <div className="cms-form-group">
                            <input type="url" className="cms-input" value={item.url}
                                placeholder="https://" aria-label={t('admin.now.itemUrl')}
                                onChange={(e) => update(item.id, () => ({ url: e.target.value }))} />
                        </div>
                        <div className="cms-now-actions">
                            {canFeature && (
                                <FeatureButton featured={item.featured} onToggle={() => update(item.id, (it) => ({ featured: !it.featured }))} />
                            )}
                            <CmsIconButton label={t('admin.now.remove')} name={item.text[langTab]} onClick={() => remove(item)} />
                        </div>
                        <div className="cms-form-group cms-now-note">
                            {past && (
                                <span className="cms-now-past" title={t('admin.now.pastHint')}>{t('admin.now.past')}</span>
                            )}
                            <textarea className="cms-input" rows={1} value={item.note[langTab] || ''}
                                placeholder={t('admin.now.itemNote')} aria-label={t('admin.now.itemNote')}
                                onChange={(e) => update(item.id, (it) => ({ note: { ...it.note, [langTab]: e.target.value } }))} />
                        </div>
                    </div>
                );
            })}
        </>
    );
};

export default CmsDatedItems;
