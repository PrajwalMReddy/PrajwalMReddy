import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';

// The Collections pages (stored as "now"): a title, a line under it, and sections of short items.
// Every string is stored in both languages; saving stamps today's date as updatedAt.
// Each item has a date and an optional note. A section shows its CURRENT_LIMIT newest items on
// /collections/now; adding one more moves the oldest to /collections/archive on its own.
const emptyText = () => ({ en: '', kn: '' });
const newId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

// Items are kept newest first by date; there is no manual order.
const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');

// Items saved before dates existed take the page's last-updated date.
const normalize = (data) => ({
    heading: { ...emptyText(), ...(data?.heading || {}) },
    intro: { ...emptyText(), ...(data?.intro || {}) },
    updatedAt: data?.updatedAt || null,
    sections: (Array.isArray(data?.sections) ? data.sections : []).map((section) => ({
        id: section.id || newId('section'),
        title: { ...emptyText(), ...(section.title || {}) },
        items: (Array.isArray(section.items) ? section.items : []).map((item) => ({
            id: item.id || newId('item'),
            text: { ...emptyText(), ...(item.text || {}) },
            note: { ...emptyText(), ...(item.note || {}) },
            url: item.url || '',
            date: DATE_RE.test(item.date || '') ? item.date.slice(0, 10)
                : (DATE_RE.test(data?.updatedAt || '') ? data.updatedAt.slice(0, 10) : ''),
        })).sort(byDateDesc),
    })),
});

function todayIso() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Same rule as the public page (src/components/Now.js): each section keeps its newest 10 current.
const CURRENT_LIMIT = 10;
const pastIds = (items) => new Set([...items].sort(byDateDesc).slice(CURRENT_LIMIT).map((it) => it.id));

const move = (list, idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return list;
    const copy = [...list];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    return copy;
};

const CmsNow = ({ data, onSave, saving }) => {
    const { t, language, formatDate } = useContent();
    const [form, setForm] = useState(() => normalize(data));
    const [langTab, setLangTab] = useState(language);

    useEffect(() => setForm(normalize(data)), [data]);
    useEffect(() => { if (language) setLangTab(language); }, [language]);

    const setField = (field, value) =>
        setForm((prev) => ({ ...prev, [field]: { ...prev[field], [langTab]: value } }));

    const updateSection = (sIdx, updater) =>
        setForm((prev) => ({
            ...prev,
            sections: prev.sections.map((s, i) => (i === sIdx ? updater(s) : s)),
        }));

    const updateItem = (sIdx, iIdx, updater) =>
        updateSection(sIdx, (s) => ({ ...s, items: s.items.map((it, i) => (i === iIdx ? updater(it) : it)) }));

    const handleSave = async () => {
        // Fill an empty language from the other, so neither site shows a blank line.
        const fill = (txt) => ({ en: (txt.en || txt.kn || '').trim(), kn: (txt.kn || txt.en || '').trim() });
        const cleaned = {
            heading: fill(form.heading),
            intro: fill(form.intro),
            updatedAt: todayIso(),
            sections: form.sections.map((s) => ({
                id: s.id,
                title: fill(s.title),
                items: s.items
                    .filter((it) => (it.text.en || it.text.kn || '').trim())
                    .map((it) => {
                        const note = (it.note?.en || it.note?.kn || '').trim() ? fill(it.note) : undefined;
                        return {
                            id: it.id,
                            text: fill(it.text),
                            ...(note ? { note } : {}),
                            url: it.url.trim(),
                            date: DATE_RE.test(it.date || '') ? it.date : todayIso(),
                        };
                    })
                    .sort(byDateDesc),
            })),
        };
        setForm(normalize(cleaned));
        await onSave(cleaned, t('admin.messages.saveSuccess'));
    };

    const langLabel = langTab === 'en' ? t('admin.labels.english') : t('admin.labels.kannada');

    return (
        <div className="cms-container">
            <div className="cms-action-bar">
                <div className="cms-action-bar-left">
                    <div className="cms-lang-pills">
                        <button type="button" className={`cms-lang-pill-btn ${langTab === 'en' ? 'active' : ''}`} onClick={() => setLangTab('en')}>
                            {t('admin.labels.english')}
                        </button>
                        <button type="button" className={`cms-lang-pill-btn ${langTab === 'kn' ? 'active' : ''}`} onClick={() => setLangTab('kn')}>
                            {t('admin.labels.kannada')}
                        </button>
                    </div>
                </div>
                <div className="cms-action-bar-right">
                    <button type="button" className="cms-btn cms-btn-primary" onClick={handleSave} disabled={saving}>
                        {saving ? t('admin.actions.saving') : t('admin.actions.save')}
                    </button>
                </div>
            </div>

            <div className="cms-form-card">
                <div className="cms-form-card-header">
                    <h3 className="cms-form-heading" style={{ fontSize: '1.05rem', margin: 0 }}>
                        {t('admin.now.pageCardTitle')} ({langLabel})
                    </h3>
                    <p className="cms-form-card-sub">{t('admin.now.pageCardDesc')}</p>
                    <p className="cms-form-card-sub">
                        {form.updatedAt
                            ? t('admin.now.lastUpdated', { date: formatDate(form.updatedAt) })
                            : t('admin.now.neverUpdated')}
                    </p>
                </div>
                <div className="cms-form-row">
                    <div className="cms-form-group">
                        <label className="cms-form-label">{t('admin.now.pageTitle')}</label>
                        <input type="text" className="cms-input" value={form.heading[langTab] || ''}
                            onChange={(e) => setField('heading', e.target.value)} />
                    </div>
                    <div className="cms-form-group">
                        <label className="cms-form-label">{t('admin.now.introLabel')}</label>
                        <input type="text" className="cms-input" value={form.intro[langTab] || ''}
                            onChange={(e) => setField('intro', e.target.value)} />
                    </div>
                </div>
            </div>

            {form.sections.map((section, sIdx) => (
                <div key={section.id} className="cms-form-card">
                    <div className="cms-now-section-head">
                        <div className="cms-form-group" style={{ flex: 1, margin: 0 }}>
                            <input type="text" className="cms-input cms-now-section-title" value={section.title[langTab] || ''}
                                placeholder={t('admin.now.sectionTitle')} aria-label={t('admin.now.sectionTitle')}
                                onChange={(e) => updateSection(sIdx, (s) => ({ ...s, title: { ...s.title, [langTab]: e.target.value } }))} />
                        </div>
                        <div className="cms-now-actions">
                            <button type="button" className="cms-btn cms-btn-sm cms-btn-secondary" title={t('admin.now.moveUp')} aria-label={t('admin.now.moveUp')}
                                disabled={sIdx === 0}
                                onClick={() => setForm((prev) => ({ ...prev, sections: move(prev.sections, sIdx, -1) }))}>↑</button>
                            <button type="button" className="cms-btn cms-btn-sm cms-btn-secondary" title={t('admin.now.moveDown')} aria-label={t('admin.now.moveDown')}
                                disabled={sIdx === form.sections.length - 1}
                                onClick={() => setForm((prev) => ({ ...prev, sections: move(prev.sections, sIdx, 1) }))}>↓</button>
                            <button type="button" className="cms-btn cms-btn-sm cms-btn-danger"
                                onClick={() => setForm((prev) => ({ ...prev, sections: prev.sections.filter((_, i) => i !== sIdx) }))}>
                                {t('admin.now.removeSection')}
                            </button>
                        </div>
                    </div>

                    {section.items.length === 0 && (
                        <p className="cms-form-card-sub">{t('admin.now.emptySection')}</p>
                    )}

                    {section.items.length > 0 && (
                        <div className="cms-now-cols" aria-hidden="true">
                            <span>{t('admin.now.itemText')}</span>
                            <span>{t('admin.now.itemDate')}</span>
                            <span>{t('admin.now.itemUrl')}</span>
                            <span/>
                        </div>
                    )}

                    {section.items.map((item, iIdx, items) => {
                        const past = pastIds(items).has(item.id);
                        return (
                        <div key={item.id} className={`cms-now-item${past ? ' is-past' : ''}`}>
                            <div className="cms-form-group">
                                <input type="text" className="cms-input" value={item.text[langTab] || ''}
                                    placeholder={t('admin.now.itemTextPlaceholder')} aria-label={t('admin.now.itemText')}
                                    onChange={(e) => updateItem(sIdx, iIdx, (it) => ({ ...it, text: { ...it.text, [langTab]: e.target.value } }))} />
                            </div>
                            <div className="cms-form-group">
                                <input type="date" className="cms-input" value={item.date} aria-label={t('admin.now.itemDate')}
                                    onChange={(e) => updateItem(sIdx, iIdx, (it) => ({ ...it, date: e.target.value }))} />
                            </div>
                            <div className="cms-form-group">
                                <input type="url" className="cms-input" value={item.url}
                                    placeholder="https://" aria-label={t('admin.now.itemUrl')}
                                    onChange={(e) => updateItem(sIdx, iIdx, (it) => ({ ...it, url: e.target.value }))} />
                            </div>
                            <div className="cms-now-actions">
                                <button type="button" className="cms-btn cms-btn-sm cms-btn-danger" title={t('admin.now.remove')} aria-label={t('admin.now.remove')}
                                    onClick={() => updateSection(sIdx, (s) => ({ ...s, items: s.items.filter((_, i) => i !== iIdx) }))}>✕</button>
                            </div>
                            <div className="cms-form-group cms-now-note">
                                {past && (
                                    <span className="cms-now-past" title={t('admin.now.pastHint')}>{t('admin.now.past')}</span>
                                )}
                                <textarea className="cms-input" rows={1} value={item.note?.[langTab] || ''}
                                    placeholder={t('admin.now.itemNote')} aria-label={t('admin.now.itemNote')}
                                    onChange={(e) => updateItem(sIdx, iIdx, (it) => ({ ...it, note: { ...emptyText(), ...it.note, [langTab]: e.target.value } }))} />
                            </div>
                        </div>
                        );
                    })}

                    <button type="button" className="cms-btn cms-btn-sm cms-btn-secondary"
                        onClick={() => updateSection(sIdx, (s) => ({ ...s, items: [{ id: newId('item'), text: emptyText(), note: emptyText(), url: '', date: todayIso() }, ...s.items] }))}>
                        {t('admin.now.addItem')}
                    </button>
                </div>
            ))}

            <button type="button" className="cms-btn cms-btn-secondary"
                onClick={() => setForm((prev) => ({ ...prev, sections: [...prev.sections, { id: newId('section'), title: emptyText(), items: [] }] }))}>
                {t('admin.now.addSection')}
            </button>
        </div>
    );
};

export default CmsNow;
