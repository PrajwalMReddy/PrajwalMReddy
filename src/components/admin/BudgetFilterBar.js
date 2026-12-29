import React, { useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { EMPTY_BUDGET_FILTERS, hasActiveBudgetFilters } from '../../utils/budgetSearch';

// Plain text search with explicit filters beside it, shared by the expense and income tables.
// `choice` is the one select filter: { field: 'category' | 'type', label, allLabel, options: [{ value, label }] }.
const BudgetFilterBar = ({ filters, onChange, searchPlaceholder, choice }) => {
    const { t, formatNumber } = useContent();
    const set = (patch) => onChange({ ...filters, ...patch });
    const active = hasActiveBudgetFilters(filters);
    const count = [choice && filters[choice.field], filters.from || filters.to, filters.min || filters.max].filter(Boolean).length;
    const [open, setOpen] = useState(false); // on a phone, where only the search is always shown

    return (
        <div className={`admin-budget-filter-bar${open ? ' is-open' : ''}`} role="search">
            <label className="admin-budget-filter-field admin-budget-filter-search">
                <span>{t('admin.budgetSection.filters.search')}</span>
                <div className="admin-table-search-wrap">
                    <span className="admin-table-search-icon" aria-hidden="true">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                    </span>
                    <input
                        type="text"
                        inputMode="search"
                        className="admin-table-search-input"
                        data-shortcut="search"
                        value={filters.query}
                        onChange={(e) => set({ query: e.target.value })}
                        placeholder={searchPlaceholder}
                        aria-label={searchPlaceholder}
                    />
                    {filters.query && (
                        <button
                            type="button"
                            className="admin-table-search-clear"
                            onClick={() => set({ query: '' })}
                            title={t('admin.budgetSection.clearSearch')}
                            aria-label={t('admin.budgetSection.clearSearch')}
                        >
                            ✕
                        </button>
                    )}
                </div>
            </label>

            <button
                type="button"
                className={`admin-budget-filter-toggle${count ? ' is-on' : ''}`}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
            >
                {t('admin.budgetSection.filters.title')}{count > 0 && ` (${formatNumber(count)})`}
            </button>

            {choice && (
                <label className="admin-budget-filter-field">
                    <span>{choice.label}</span>
                    <select
                        value={filters[choice.field]}
                        onChange={(e) => set({ [choice.field]: e.target.value })}
                    >
                        <option value="">{choice.allLabel}</option>
                        {choice.options.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                    </select>
                </label>
            )}

            <div className="admin-budget-filter-field is-range" role="group" aria-label={t('admin.budgetSection.date')}>
                <span>{t('admin.budgetSection.date')}</span>
                <div className="admin-budget-filter-range">
                    <input
                        type="date"
                        value={filters.from}
                        max={filters.to || undefined}
                        onChange={(e) => set({ from: e.target.value })}
                        aria-label={t('admin.budgetSection.filters.from')}
                        title={t('admin.budgetSection.filters.from')}
                    />
                    <span aria-hidden="true">–</span>
                    <input
                        type="date"
                        value={filters.to}
                        min={filters.from || undefined}
                        onChange={(e) => set({ to: e.target.value })}
                        aria-label={t('admin.budgetSection.filters.to')}
                        title={t('admin.budgetSection.filters.to')}
                    />
                </div>
            </div>
            <div className="admin-budget-filter-field is-range is-amount" role="group" aria-label={t('admin.budgetSection.filters.amount')}>
                <span>{t('admin.budgetSection.filters.amount')}</span>
                <div className="admin-budget-filter-range">
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={filters.min}
                        onChange={(e) => set({ min: e.target.value })}
                        placeholder={t('admin.budgetSection.filters.min')}
                        aria-label={t('admin.budgetSection.filters.minLabel')}
                    />
                    <span aria-hidden="true">–</span>
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={filters.max}
                        onChange={(e) => set({ max: e.target.value })}
                        placeholder={t('admin.budgetSection.filters.max')}
                        aria-label={t('admin.budgetSection.filters.maxLabel')}
                    />
                </div>
            </div>

            <button
                type="button"
                className="admin-budget-filter-clear"
                onClick={() => onChange(EMPTY_BUDGET_FILTERS)}
                disabled={!active}
            >
                {t('admin.budgetSection.filters.clear')}
            </button>
        </div>
    );
};

export default BudgetFilterBar;
