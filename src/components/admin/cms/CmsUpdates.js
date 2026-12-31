import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import useAutoSave from './useAutoSave';
import CmsDatedItems, { LanguagePills, PageCard, emptyText, fill, todayIso, toFormItems, toStoredItems } from './CmsDatedItems';

// The Updates page (/updates): a title, a line under it, and dated life updates, shown by month.
const CmsUpdates = ({ data, onSave }) => {
    const { t, language, formatNumber } = useContent();
    const [form, setForm] = useState(() => ({
        heading: { ...emptyText(), ...(data?.heading || {}) },
        intro: { ...emptyText(), ...(data?.intro || {}) },
        items: toFormItems(data?.items, data?.updatedAt),
    }));
    const [langTab, setLangTab] = useState(language);
    useEffect(() => { if (language) setLangTab(language); }, [language]);

    useAutoSave(
        'updates',
        { heading: fill(form.heading), intro: fill(form.intro), items: toStoredItems(form.items) },
        (stored) => onSave({ ...stored, updatedAt: todayIso() })
    );

    return (
        <div className="cms-container">
            <LanguagePills value={langTab} onChange={setLangTab} />
            <PageCard
                title={t('admin.updates.pageCardTitle')}
                description={t('admin.updates.pageCardDesc')}
                updatedAt={data?.updatedAt}
                form={form}
                langTab={langTab}
                setField={(field, value) => setForm((prev) => ({ ...prev, [field]: { ...prev[field], [langTab]: value } }))}
            />
            <div className="cms-form-card">
                <CmsDatedItems
                    heading={(
                        <h3 className="cms-form-heading">
                            {t('admin.updates.listHeading')} ({formatNumber(form.items.length)})
                        </h3>
                    )}
                    addClass="cms-btn-primary"
                    items={form.items}
                    onChange={(change) => setForm((prev) => ({ ...prev, items: change(prev.items) }))}
                    langTab={langTab}
                    textPlaceholder={t('admin.updates.itemTextPlaceholder')}
                    emptyMessage={t('admin.updates.empty')}
                    addLabel={t('admin.updates.addItem')}
                />
            </div>
        </div>
    );
};

export default CmsUpdates;
