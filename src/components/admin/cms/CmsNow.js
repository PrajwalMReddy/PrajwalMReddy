import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { confirmAction } from '../../../utils/adminDialog';
import useAutoSave from './useAutoSave';
import { CmsIconButton, moveItem } from './CmsOrder';
import CmsDatedItems, {
    LanguagePills, PageCard, byDateDesc, emptyText, fill, newId, todayIso, toFormItems, toStoredItems,
} from './CmsDatedItems';

// The Collections pages (stored as "now"): a title, a line under it, and sections of short items.
// Saving stamps today's date as updatedAt. Items saved before dates existed take that date.
// Same rule as the public page (src/components/Now.js): each section shows its newest 10 on
// /collections/now; adding one more moves the oldest to /collections/archive on its own.
const CURRENT_LIMIT = 10;
const pastIds = (items) => new Set([...items].sort(byDateDesc).slice(CURRENT_LIMIT).map((it) => it.id));

const CmsNow = ({ data, onSave }) => {
    const { t, language } = useContent();
    const [form, setForm] = useState(() => ({
        heading: { ...emptyText(), ...(data?.heading || {}) },
        intro: { ...emptyText(), ...(data?.intro || {}) },
        sections: (Array.isArray(data?.sections) ? data.sections : []).map((section) => ({
            id: section.id || newId('section'),
            title: { ...emptyText(), ...(section.title || {}) },
            items: toFormItems(section.items, data?.updatedAt),
        })),
    }));
    const [langTab, setLangTab] = useState(language);
    useEffect(() => { if (language) setLangTab(language); }, [language]);

    useAutoSave(
        'now',
        {
            heading: fill(form.heading),
            intro: fill(form.intro),
            sections: form.sections.map((s) => ({ id: s.id, title: fill(s.title), items: toStoredItems(s.items) })),
        },
        (stored) => onSave({ ...stored, updatedAt: todayIso() })
    );

    const setSections = (change) => setForm((prev) => ({ ...prev, sections: change(prev.sections) }));
    const updateSection = (id, change) => setSections((list) => list.map((s) => (s.id === id ? { ...s, ...change(s) } : s)));

    const removeSection = async (section) => {
        const name = section.title[langTab] || section.title.en || section.title.kn;
        if ((name || section.items.length) && !(await confirmAction(t('admin.messages.confirmDelete'), { itemName: name }))) return;
        setSections((list) => list.filter((s) => s.id !== section.id));
    };

    return (
        <div className="cms-container">
            <LanguagePills value={langTab} onChange={setLangTab} />
            <PageCard
                title={t('admin.now.pageCardTitle')}
                description={t('admin.now.pageCardDesc')}
                updatedAt={data?.updatedAt}
                form={form}
                langTab={langTab}
                setField={(field, value) => setForm((prev) => ({ ...prev, [field]: { ...prev[field], [langTab]: value } }))}
            />

            {form.sections.map((section, sIdx) => {
                const past = pastIds(section.items);
                return (
                    <div key={section.id} className="cms-form-card">
                        <CmsDatedItems
                            heading={(
                                <input type="text" className="cms-input cms-now-section-title" value={section.title[langTab] || ''}
                                    placeholder={t('admin.now.sectionTitle')} aria-label={t('admin.now.sectionTitle')}
                                    onChange={(e) => updateSection(section.id, (s) => ({ title: { ...s.title, [langTab]: e.target.value } }))} />
                            )}
                            addClass="cms-btn-secondary"
                            tools={(
                                <div className="cms-list-tools">
                                    <CmsIconButton label={t('admin.now.moveUp')} icon="↑" disabled={sIdx === 0}
                                        onClick={() => setSections((list) => moveItem(list, sIdx, sIdx - 1))} />
                                    <CmsIconButton label={t('admin.now.moveDown')} icon="↓" disabled={sIdx === form.sections.length - 1}
                                        onClick={() => setSections((list) => moveItem(list, sIdx, sIdx + 1))} />
                                    <CmsIconButton label={t('admin.now.removeSection')} onClick={() => removeSection(section)} />
                                </div>
                            )}
                            items={section.items}
                            onChange={(change) => updateSection(section.id, (s) => ({ items: change(s.items) }))}
                            langTab={langTab}
                            textPlaceholder={t('admin.now.itemTextPlaceholder')}
                            emptyMessage={t('admin.now.emptySection')}
                            addLabel={t('admin.now.addItem')}
                            canFeature
                            isPast={(item) => past.has(item.id)}
                        />
                    </div>
                );
            })}

            <button type="button" className="cms-btn cms-btn-secondary"
                onClick={() => setSections((list) => [...list, { id: newId('section'), title: emptyText(), items: [] }])}>
                {t('admin.now.addSection')}
            </button>
        </div>
    );
};

export default CmsNow;
