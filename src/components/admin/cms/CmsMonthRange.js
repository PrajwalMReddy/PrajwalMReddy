import React from 'react';
import { MONTH_REGISTRY, useContent } from '../../../utils/ContentContext';
import { PRESENT, monthsToText, textToMonths } from '../../../utils/cmsDates';

const YEARS_AHEAD = 6;
const YEARS_BACK = 20;

/** A month and a year. Two lists, as some browsers on computers have no month field. */
const MonthField = ({ label, value, canBePresent, disabled, onChange }) => {
    const { t, language, formatNumber } = useContent();
    const now = new Date();
    const isMonth = Boolean(value) && value !== PRESENT;
    const [year, month] = isMonth ? value.split('-') : ['', value];
    const newest = now.getFullYear() + YEARS_AHEAD;
    const oldest = Math.min(now.getFullYear() - YEARS_BACK, Number(year) || Infinity);
    const names = (MONTH_REGISTRY[language] || MONTH_REGISTRY.en).long;

    return (
        <div className="cms-form-group">
            <span className="cms-form-label">{label}</span>
            <div className="cms-month-field">
                <select
                    className="cms-select"
                    aria-label={`${label}: ${t('admin.ui.cmsExperiences.month')}`}
                    value={month}
                    disabled={disabled}
                    onChange={({ target }) => onChange(/^\d/.test(target.value) ? `${year || now.getFullYear()}-${target.value}` : target.value)}
                >
                    <option value="">–</option>
                    {canBePresent && <option value={PRESENT}>{t('admin.ui.cmsExperiences.present')}</option>}
                    {names.map((name, i) => <option key={name} value={String(i + 1).padStart(2, '0')}>{name}</option>)}
                </select>
                {isMonth && (
                    <select
                        className="cms-select"
                        aria-label={`${label}: ${t('admin.ui.cmsExperiences.year')}`}
                        value={year}
                        onChange={({ target }) => onChange(`${target.value}-${month}`)}
                    >
                        {Array.from({ length: newest - oldest + 1 }, (_, i) => String(newest - i)).map((y) => (
                            <option key={y} value={y}>{formatNumber(y)}</option>
                        ))}
                    </select>
                )}
            </div>
        </div>
    );
};

/** From one month to another, or until now. value, onChange: the text in both languages, { en, kn }. */
const CmsMonthRange = ({ value, onChange }) => {
    const { t } = useContent();
    const { from, to } = textToMonths(value?.en);
    const change = (next) => {
        // An end before the start moves along with it
        const end = next.from && next.to && next.to !== PRESENT && next.to < next.from ? next.from : next.to;
        onChange(monthsToText({ from: next.from, to: next.from ? end : '' }));
    };

    return (
        <div className="cms-form-row">
            <MonthField label={t('admin.ui.cmsExperiences.from')} value={from} onChange={(month) => change({ from: month, to })} />
            <MonthField label={t('admin.ui.cmsExperiences.to')} value={to} canBePresent disabled={!from} onChange={(month) => change({ from, to: month })} />
        </div>
    );
};

export default CmsMonthRange;
