import React, { useMemo, useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import {
    budgetApi,
    formatCurrency,
    formatDate,
    getTodayInputDate,
    toInputDate,
} from '../../utils/budgetApi';
import { EMPTY_BUDGET_FILTERS, filterBudgetEntries, hasActiveBudgetFilters } from '../../utils/budgetSearch';
import BudgetFilterBar from './BudgetFilterBar';
import { DeleteIcon, RenameIcon } from './library/icons';
import { confirmAction, notify } from '../../utils/adminDialog';

const createEmptyExpense = () => ({
    serialNumber: '',
    date: getTodayInputDate(),
    item: '',
    category: '',
    cost: '',
});

const ExpenseTable = ({ expenses = [], onRefresh }) => {
    const { t, formatNumber, language } = useContent();
    const [form, setForm] = useState(createEmptyExpense);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [filters, setFilters] = useState(EMPTY_BUDGET_FILTERS);

    const [editingId, setEditingId] = useState(null);
    const [editForm, setEditForm] = useState({
        date: '',
        item: '',
        category: '',
        cost: '',
    });
    const [inlineSubmitting, setInlineSubmitting] = useState(false);
    const [inlineError, setInlineError] = useState('');

    const categoryOptions = useMemo(() => {
        const seen = new Map();
        expenses.forEach((expense) => {
            const name = String(expense.category || '').trim();
            if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
        });
        return [...seen.values()]
            .sort((a, b) => a.localeCompare(b, language))
            .map((name) => ({ value: name, label: name }));
    }, [expenses, language]);

    const filteredExpenses = useMemo(
        () => filterBudgetEntries(expenses, filters),
        [expenses, filters]
    );

    const resetForm = () => {
        setForm(createEmptyExpense());
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const payload = {
                date: form.date,
                item: form.item,
                category: form.category,
                cost: Number(form.cost),
            };
            await budgetApi.createExpense(payload);
            resetForm();
            onRefresh();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleStartEdit = (expense) => {
        setEditingId(expense.id);
        setEditForm({
            date: toInputDate(expense.date),
            item: expense.item || '',
            category: expense.category || '',
            cost: expense.cost !== undefined && expense.cost !== null ? String(expense.cost) : '',
        });
        setInlineError('');
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setInlineError('');
    };

    const handleSaveInline = async (expenseId) => {
        if (!editForm.date) {
            setInlineError(t('admin.budgetSection.dateRequired'));
            return;
        }
        if (!editForm.item || !editForm.item.trim()) {
            setInlineError(t('admin.budgetSection.itemRequired'));
            return;
        }
        if (!editForm.category || !editForm.category.trim()) {
            setInlineError(t('admin.budgetSection.categoryRequired'));
            return;
        }
        const costNum = Number(editForm.cost);
        if (editForm.cost === '' || isNaN(costNum) || costNum < 0) {
            setInlineError(t('admin.budgetSection.validCostRequired'));
            return;
        }

        setInlineError('');
        setInlineSubmitting(true);
        try {
            const payload = {
                date: editForm.date,
                item: editForm.item.trim(),
                category: editForm.category.trim(),
                cost: costNum,
            };
            await budgetApi.updateExpense(expenseId, payload);
            setEditingId(null);
            onRefresh();
        } catch (err) {
            setInlineError(err.message);
        } finally {
            setInlineSubmitting(false);
        }
    };

    const handleInlineKeyDown = (e, expenseId) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSaveInline(expenseId);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            handleCancelEdit();
        }
    };

    const handleDelete = async (id) => {
        const name = expenses.find((expense) => expense.id === id)?.item || '';
        if (!(await confirmAction(t('admin.budgetSection.deleteConfirmExpense'), { itemName: name || undefined }))) return;
        try {
            await budgetApi.deleteExpense(id);
            if (editingId === id) handleCancelEdit();
            onRefresh();
            notify(name ? t('admin.dialog.deletedNamed', { name }) : t('admin.dialog.deleted'));
        } catch (err) {
            setError(err.message);
        }
    };

    const filteredTotal = useMemo(() => {
        return filteredExpenses.reduce((acc, exp) => acc + (Number(exp.cost) || 0), 0);
    }, [filteredExpenses]);

    return (
        <div className="admin-data-section">
            <form className="admin-budget-form-card" onSubmit={handleSubmit}>
                <div className="admin-budget-form-header">
                    <div className="admin-budget-form-title-wrap">
                        <div>
                            <h3 className="admin-budget-form-title">
                                {t('admin.budgetSection.addExpense')}
                            </h3>
                            <p className="admin-budget-form-subtitle">
                                {t('admin.budgetSection.recordNewExpense')}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="admin-budget-form-grid">
                    <label className="admin-field-group admin-field-date">
                        <span className="admin-field-label">{t('admin.budgetSection.date')}</span>
                        <input
                            type="date"
                            value={form.date}
                            onChange={(e) => setForm({ ...form, date: e.target.value })}
                            required
                        />
                    </label>
                    <label className="admin-field-group admin-field-item">
                        <span className="admin-field-label">{t('admin.budgetSection.itemDescription')}</span>
                        <input
                            type="text"
                            value={form.item}
                            onChange={(e) => setForm({ ...form, item: e.target.value })}
                            placeholder={t('admin.budgetSection.expenseItemPlaceholder')}
                            data-shortcut="new"
                            required
                        />
                    </label>
                    <label className="admin-field-group admin-field-category">
                        <span className="admin-field-label">{t('admin.budgetSection.category')}</span>
                        <input
                            type="text"
                            value={form.category}
                            onChange={(e) => setForm({ ...form, category: e.target.value })}
                            placeholder={t('admin.budgetSection.category')}
                            required
                        />
                    </label>
                    <label className="admin-field-group admin-field-cost">
                        <span className="admin-field-label">{t('admin.budgetSection.cost')}</span>
                        <div className="admin-currency-input-wrap">
                            <span className="admin-currency-symbol" aria-hidden="true">$</span>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={form.cost}
                                onChange={(e) => setForm({ ...form, cost: e.target.value })}
                                placeholder="0.00"
                                required
                            />
                        </div>
                    </label>
                    <div className="admin-budget-form-actions">
                        <button
                            type="submit"
                            className="admin-budget-submit-btn"
                            disabled={submitting}
                        >
                            {submitting
                                ? t('admin.actions.saving')
                                : t('admin.budgetSection.addExpenseBtn')}
                        </button>
                    </div>
                </div>
                {error && <p className="admin-error">{error}</p>}
            </form>

            <div className="admin-budget-table-card">
                <div className="admin-budget-table-header">
                    <div className="admin-budget-table-title-group">
                        <h3 className="admin-budget-table-title">{t('admin.budgetSection.expenseHistory')}</h3>
                        {hasActiveBudgetFilters(filters) && filteredExpenses.length !== expenses.length && (
                            <span className="admin-budget-filter-badge">
                                {formatNumber(filteredExpenses.length)} {t('admin.budgetSection.matching')}
                            </span>
                        )}
                    </div>
                    <BudgetFilterBar
                        filters={filters}
                        onChange={setFilters}
                        searchPlaceholder={t('admin.budgetSection.searchExpensesPlaceholder')}
                        choice={{
                            field: 'category',
                            label: t('admin.budgetSection.category'),
                            allLabel: t('admin.budgetSection.filters.allCategories'),
                            options: categoryOptions,
                        }}
                    />
                </div>

                <div className="admin-table-scroll">
                    <table className="admin-table admin-budget-history">
                        <thead>
                            <tr>
                                <th>{t('admin.budgetSection.headers.serial')}</th>
                                <th>{t('admin.budgetSection.headers.date')}</th>
                                <th>{t('admin.budgetSection.headers.item')}</th>
                                <th>{t('admin.budgetSection.headers.category')}</th>
                                <th>{t('admin.budgetSection.headers.cost')}</th>
                                <th>{t('admin.budgetSection.headers.actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredExpenses.map((expense) => {
                                const isEditing = editingId === expense.id;
                                if (isEditing) {
                                    return (
                                        <React.Fragment key={expense.id}>
                                            <tr className="admin-inline-edit-row">
                                                <td>
                                                    <span className="admin-serial-tag">
                                                        #{formatNumber(expense.serialNumber)}
                                                    </span>
                                                </td>
                                                <td>
                                                    <input
                                                        type="date"
                                                        className="admin-inline-input admin-inline-date"
                                                        value={editForm.date}
                                                        onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                                                        onKeyDown={(e) => handleInlineKeyDown(e, expense.id)}
                                                        required
                                                        aria-label={t('admin.budgetSection.headers.date')}
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        type="text"
                                                        className="admin-inline-input admin-inline-item"
                                                        value={editForm.item}
                                                        onChange={(e) => setEditForm({ ...editForm, item: e.target.value })}
                                                        onKeyDown={(e) => handleInlineKeyDown(e, expense.id)}
                                                        placeholder={t('admin.budgetSection.expenseItemPlaceholder')}
                                                        required
                                                        autoFocus
                                                        aria-label={t('admin.budgetSection.headers.item')}
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        type="text"
                                                        className="admin-inline-input admin-inline-category"
                                                        value={editForm.category}
                                                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                                                        onKeyDown={(e) => handleInlineKeyDown(e, expense.id)}
                                                        placeholder={t('admin.budgetSection.category')}
                                                        required
                                                        aria-label={t('admin.budgetSection.headers.category')}
                                                    />
                                                </td>
                                                <td>
                                                    <div className="admin-inline-cost-wrap">
                                                        <span className="admin-inline-currency" aria-hidden="true">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            className="admin-inline-input admin-inline-cost"
                                                            value={editForm.cost}
                                                            onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                                                            onKeyDown={(e) => handleInlineKeyDown(e, expense.id)}
                                                            placeholder="0.00"
                                                            required
                                                            aria-label={t('admin.budgetSection.headers.cost')}
                                                        />
                                                    </div>
                                                </td>
                                                <td className="admin-table-actions-cell">
                                                    <div className="admin-table-actions admin-inline-actions">
                                                        <button
                                                            type="button"
                                                            className="admin-inline-save-btn"
                                                            onClick={() => handleSaveInline(expense.id)}
                                                            disabled={inlineSubmitting}
                                                            title={t('admin.budgetSection.save')}
                                                        >
                                                            {inlineSubmitting ? t('admin.actions.saving') : t('admin.budgetSection.save')}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-inline-cancel-btn"
                                                            onClick={handleCancelEdit}
                                                            disabled={inlineSubmitting}
                                                            title={t('admin.budgetSection.cancel')}
                                                        >
                                                            {t('admin.budgetSection.cancel')}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            {inlineError && (
                                                <tr className="admin-inline-error-row">
                                                    <td colSpan="6">
                                                        <span className="admin-inline-error-text">{inlineError}</span>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                }

                                return (
                                    <tr key={expense.id}>
                                        <td>
                                            <span className="admin-serial-tag">
                                                #{formatNumber(expense.serialNumber)}
                                            </span>
                                        </td>
                                        <td>{formatNumber(formatDate(expense.date, language))}</td>
                                        <td className="admin-item-cell">{expense.item}</td>
                                        <td>
                                            <span className="admin-category-tag">
                                                {expense.category}
                                            </span>
                                        </td>
                                        <td className="admin-cost-cell" title={t('admin.budgetSection.formulas.expense')}>
                                            {formatNumber(formatCurrency(expense.cost))}
                                        </td>
                                        <td className="admin-table-actions-cell">
                                            <div className="admin-table-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => handleStartEdit(expense)}
                                                    title={t('admin.actions.edit')}
                                                    aria-label={t('admin.actions.edit')}
                                                >
                                                    <RenameIcon /><span>{t('admin.actions.edit')}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="danger"
                                                    onClick={() => handleDelete(expense.id)}
                                                    title={t('admin.actions.delete')}
                                                    aria-label={t('admin.actions.delete')}
                                                >
                                                    <DeleteIcon /><span>{t('admin.actions.delete')}</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredExpenses.length > 0 && (
                                <tr className="admin-table-total">
                                    <td colSpan="4">
                                        {t('admin.budgetSection.totalFiltered')}
                                    </td>
                                    <td className="admin-cost-cell" title={t('admin.budgetSection.formulas.expensesShown')}>
                                        {formatNumber(formatCurrency(filteredTotal))}
                                    </td>
                                    <td />
                                </tr>
                            )}
                            {expenses.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="admin-empty">
                                        {t('admin.budgetSection.noExpenses')}
                                    </td>
                                </tr>
                            )}
                            {expenses.length > 0 && filteredExpenses.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="admin-empty">
                                        {t('admin.budgetSection.noExpensesMatch')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default ExpenseTable;
