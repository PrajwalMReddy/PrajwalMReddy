import React, {useEffect, useMemo, useState} from 'react';
import { useContent } from '../../utils/ContentContext';
import LoadError from '../LoadError';
import {
    AYANA_START_DATE,
    budgetApi,
    DEFAULT_CATEGORIES,
    formatAyanaLabel,
    formatCurrency,
    formatMonthLabel,
    getAyanaMonths,
    getCurrentAyanaNumber,
} from '../../utils/budgetApi';
import { confirmAction, notify } from '../../utils/adminDialog';

const generateId = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const emptyItemForm = {
    item: '',
    category: DEFAULT_CATEGORIES[0],
    amount: '',
};

const isCloseToZero = (n) => Math.abs(n) < 0.005;

const BudgetPlanner = ({ expenses: propExpenses, income = [], onRefresh }) => {
    const { t, formatNumber, formatDate, language } = useContent();
    const [plans, setPlans] = useState([]);
    const [selectedPlanId, setSelectedPlanId] = useState(null);
    const [draftPlan, setDraftPlan] = useState(null);

    const [expenses, setExpenses] = useState(propExpenses || []);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [loadFailed, setLoadFailed] = useState(false);

    const [budgetTotal, setBudgetTotal] = useState('');
    const [monthlyBudget, setMonthlyBudget] = useState({});



    const [expandedMonth, setExpandedMonth] = useState(null);
    const [showAllExpenses, setShowAllExpenses] = useState(false);
    const [itemForms, setItemForms] = useState({});

    useEffect(() => {
        if (Array.isArray(propExpenses)) {
            setExpenses(propExpenses);
        } else {
            budgetApi
                .getExpenses()
                .then((data) => setExpenses(data || []))
                .catch((err) => console.error('Failed to load expenses for planner:', err));
        }
    }, [propExpenses]);

    const currentAyanaNumber = useMemo(
        () => getCurrentAyanaNumber(AYANA_START_DATE),
        []
    );

    const availableAyanaNumbers = useMemo(() => {
        const highestPlanNumber = (plans || []).reduce(
            (max, plan) => Math.max(max, plan.ayanaNumber || 0),
            0
        );
        const draftNumber = draftPlan?.ayanaNumber || 0;
        const maxAyana = Math.max(currentAyanaNumber + 1, highestPlanNumber, draftNumber);

        return Array.from(
            {length: maxAyana},
            (_, index) => index + 1
        );
    }, [currentAyanaNumber, plans, draftPlan?.ayanaNumber]);

    const loadPlans = async (preferId = null) => {
        setLoading(true);
        setError('');

        try {
            const data = await budgetApi.getBudgetPlans();

            const sorted = [...data].sort(
                (a, b) => b.ayanaNumber - a.ayanaNumber
            );

            setPlans(sorted);
            setLoadFailed(false);

            if (preferId) {
                setSelectedPlanId(preferId);
            } else if (
                sorted.length > 0 &&
                selectedPlanId === null
            ) {
                setSelectedPlanId(sorted[0].id);
            }
        } catch (err) {
            console.error('Plans failed to load:', err);
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPlans();

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (selectedPlanId === null) {
            return;
        }

        const found = plans.find(
            (plan) => plan.id === selectedPlanId
        );

        setDraftPlan(
            found
                ? JSON.parse(JSON.stringify(found))
                : null
        );
    }, [plans, selectedPlanId]);

    useEffect(() => {
        if (!draftPlan) {
            setBudgetTotal('');
            setMonthlyBudget({});
            setExpandedMonth(null);
            setItemForms({});
            return;
        }

        const months = getAyanaMonths(
            AYANA_START_DATE,
            draftPlan.ayanaNumber
        );

        const monthly = {};

        months.forEach((month) => {
            const value =
                (draftPlan.monthlyBudgeted || {})[month];

            monthly[month] =
                value !== undefined && value !== null
                    ? String(value)
                    : '';
        });

        setBudgetTotal(
            draftPlan.ayanaBudgeted > 0
                ? String(draftPlan.ayanaBudgeted)
                : ''
        );

        setMonthlyBudget(monthly);

        setExpandedMonth((previous) =>
            previous && months.includes(previous)
                ? previous
                : null
        );

        const forms = {};

        months.forEach((month) => {
            forms[month] = {
                ...emptyItemForm,
            };
        });

        setItemForms(forms);
    }, [draftPlan?.id, draftPlan?.ayanaNumber]);

    const monthsInAyana = useMemo(
        () =>
            draftPlan
                ? getAyanaMonths(
                    AYANA_START_DATE,
                    draftPlan.ayanaNumber
                )
                : [],
        [draftPlan]
    );

    const updateDraft = (changes) => {
        setDraftPlan((previous) => ({
            ...previous,
            ...changes,
        }));
    };

    const existingAyanaNumbers = plans.map(
        (plan) => plan.ayanaNumber
    );

    const handleNewPlan = () => {
        let nextNumber = currentAyanaNumber;

        while (
            existingAyanaNumbers.includes(nextNumber)
            ) {
            nextNumber += 1;
        }

        setDraftPlan({
            id: null,
            ayanaNumber: nextNumber,
            monthlyItems: [],
            ayanaBudgeted: 0,
            monthlyBudgeted: {},
        });

        setSelectedPlanId(null);
        setError('');
    };

    const handleAyanaSelection = (event) => {
        const ayanaNumber = Number(event.target.value);

        if (!ayanaNumber) {
            return;
        }

        const existingPlan = plans.find(
            (plan) => plan.ayanaNumber === ayanaNumber
        );

        if (existingPlan) {
            setSelectedPlanId(existingPlan.id);
            setError('');
            return;
        }

        setSelectedPlanId(null);

        setDraftPlan({
            id: null,
            ayanaNumber,
            monthlyItems: [],
            ayanaBudgeted: 0,
            monthlyBudgeted: {},
        });

        setError('');
    };

    const handleBudgetMonthChange = (month, value) => {
        setMonthlyBudget((previous) => ({
            ...previous,
            [month]: value,
        }));
    };

    const handleDistributeEvenly = () => {
        const total = Number(budgetTotal) || 0;

        if (total <= 0 || monthsInAyana.length === 0) {
            setError(t('admin.budgetSection.planner.enterTotalFirst'));
            return;
        }

        const base =
            Math.floor(
                (total / monthsInAyana.length) * 100
            ) / 100;

        const monthly = {};
        let running = 0;

        monthsInAyana.forEach((month, index) => {
            if (index === monthsInAyana.length - 1) {
                monthly[month] = (
                    total - running
                ).toFixed(2);
            } else {
                monthly[month] = base.toFixed(2);
                running += base;
            }
        });

        setMonthlyBudget(monthly);
        setError('');
    };

    const handleItemFormChange = (
        month,
        field,
        value
    ) => {
        setItemForms((previous) => ({
            ...previous,
            [month]: {
                ...(previous[month] || emptyItemForm),
                [field]: value,
            },
        }));
    };

    const handleAddMonthlyItem = (
        event,
        month
    ) => {
        event.preventDefault();

        const form =
            itemForms[month] || emptyItemForm;

        if (
            !form.item.trim() ||
            form.amount === ''
        ) {
            return;
        }

        const amount = Number(form.amount);

        if (!Number.isFinite(amount) || amount < 0) {
            setError(t('admin.budgetSection.planner.validAmountError'));
            return;
        }

        const newItem = {
            id: generateId(),
            month,
            item: form.item.trim(),
            category:
                form.category || 'Miscellaneous',
            amount,
        };

        updateDraft({
            monthlyItems: [
                ...(draftPlan.monthlyItems || []),
                newItem,
            ],
        });

        setItemForms((previous) => ({
            ...previous,
            [month]: {
                ...emptyItemForm,
            },
        }));

        setError('');
    };

    const handleDeleteMonthlyItem = (id) => {
        updateDraft({
            monthlyItems:
                (draftPlan.monthlyItems || []).filter(
                    (item) => item.id !== id
                ),
        });
    };

    const isPastAyana = Boolean(
        draftPlan && draftPlan.ayanaNumber < currentAyanaNumber
    );

    const isCurrentAyana = Boolean(
        draftPlan && draftPlan.ayanaNumber === currentAyanaNumber
    );

    const currentMonthKey = useMemo(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }, []);

    const getExpenseMonthKey = (dateVal) => {
        if (!dateVal) return '';
        if (dateVal instanceof Date) {
            const y = dateVal.getFullYear();
            const m = String(dateVal.getMonth() + 1).padStart(2, '0');
            return `${y}-${m}`;
        }
        const str = String(dateVal).split('T')[0];
        const parts = str.split('-');
        if (parts.length >= 2) {
            return `${parts[0]}-${parts[1].padStart(2, '0')}`;
        }
        return '';
    };

    const actualExpensesByMonth = useMemo(() => {
        const map = {};
        monthsInAyana.forEach((m) => {
            map[m] = [];
        });
        (expenses || []).forEach((expense) => {
            const mKey = getExpenseMonthKey(expense.date);
            if (map[mKey]) {
                map[mKey].push(expense);
            }
        });
        return map;
    }, [expenses, monthsInAyana]);

    // Repayments by month, counted as in the statistics (lib/budgetStats.js)
    const repaidByMonth = useMemo(() => {
        const map = {};
        (income || []).forEach((entry) => {
            if (entry.type && entry.type !== 'repayment' && entry.type !== 'other') return;
            const mKey = getExpenseMonthKey(entry.date);
            map[mKey] = (map[mKey] || 0) + (Number(entry.value) || 0);
        });
        return map;
    }, [income]);

    const monthlyActuals = useMemo(() => {
        return monthsInAyana.map((month) => {
            const list = actualExpensesByMonth[month] || [];
            const actualSpent = list.reduce(
                (sum, e) => sum + (Number(e.cost) || 0),
                0
            );
            const budgeted = Number(monthlyBudget[month]) || 0;
            const diff = actualSpent - budgeted;
            const isOver = budgeted > 0 ? diff > 0.005 : actualSpent > 0;
            const overAmount = Math.max(0, diff);
            const underAmount = Math.max(0, -diff);
            const pctUsed = budgeted > 0 ? (actualSpent / budgeted) * 100 : null;

            // Month-end forecast for the month in progress: the spending pace so far, carried
            // to the end of the month
            let forecast = null;
            if (month === currentMonthKey) {
                const now = new Date();
                const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
                const daysElapsed = now.getDate();
                const daysLeft = daysInMonth - daysElapsed;
                const projected = (actualSpent / daysElapsed) * daysInMonth;
                const leftToSpend = budgeted - actualSpent;
                forecast = {
                    hasSpending: actualSpent > 0,
                    projected,
                    perDay: actualSpent / daysElapsed,
                    daysElapsed,
                    daysInMonth,
                    daysLeft,
                    projectedDiff: projected - budgeted,
                    isOver: budgeted > 0 ? projected - budgeted > 0.005 : projected > 0,
                    // What can still be spent each day for the rest of the month to stay within budget
                    allowancePerDay: budgeted > 0 && daysLeft > 0 ? Math.max(0, leftToSpend) / daysLeft : null,
                };
            }

            // Where the money went: totals by category, biggest first, and the largest expenses
            const byCategory = {};
            list.forEach((e) => {
                const cat = e.category || t('admin.budgetSection.planner.uncategorized');
                if (!byCategory[cat]) byCategory[cat] = { category: cat, total: 0, count: 0 };
                byCategory[cat].total += Number(e.cost) || 0;
                byCategory[cat].count += 1;
            });
            const categories = Object.values(byCategory).sort((a, b) => b.total - a.total);
            const sortedByCost = [...list].sort((a, b) => (Number(b.cost) || 0) - (Number(a.cost) || 0));

            return {
                forecast,
                categories,
                largest: sortedByCost.slice(0, 5),
                byDate: [...list].sort((a, b) => String(b.date).localeCompare(String(a.date))),
                month,
                actualSpent,
                netSpent: actualSpent - (repaidByMonth[month] || 0),
                budgeted,
                diff,
                isOver,
                overAmount,
                underAmount,
                pctUsed,
                transactionCount: list.length,
                expensesList: list,
            };
        });
    }, [actualExpensesByMonth, repaidByMonth, monthlyBudget, monthsInAyana, currentMonthKey, t]);


    const monthlyTotals = useMemo(() => {
        return monthsInAyana.map((month) => {
            const items =
                (draftPlan?.monthlyItems || []).filter(
                    (item) => item.month === month
                );

            const planned = items.reduce(
                (sum, item) =>
                    sum + Number(item.amount || 0),
                0
            );

            const budgeted =
                Number(monthlyBudget[month]) || 0;

            const actualData = monthlyActuals.find((a) => a.month === month);

            return {
                month,
                items,
                budgeted,
                planned,
                remaining: budgeted - planned,
                actualData,
            };
        });
    }, [
        draftPlan?.monthlyItems,
        monthlyBudget,
        monthsInAyana,
        monthlyActuals,
    ]);

    const totalBudget =
        Number(budgetTotal) || 0;

    const totalMonthlyBudget =
        monthsInAyana.reduce(
            (sum, month) =>
                sum +
                (Number(monthlyBudget[month]) || 0),
            0
        );

    const totalPlanned =
        monthlyTotals.reduce(
            (sum, month) => sum + month.planned,
            0
        );

    const totalActualSpent = useMemo(() => {
        return monthlyActuals.reduce(
            (sum, m) => sum + (m.actualSpent || 0),
            0
        );
    }, [monthlyActuals]);


    const ayanaAnalysis = useMemo(() => {
        const diff = totalActualSpent - totalBudget;
        const isOver = totalBudget > 0 ? diff > 0.005 : totalActualSpent > 0;
        const overAmount = Math.max(0, diff);
        const underAmount = Math.max(0, -diff);
        return {
            totalActualSpent,
            diff,
            isOver,
            overAmount,
            underAmount,
        };
    }, [totalActualSpent, totalBudget]);

    const allocationDifference =
        totalBudget - totalMonthlyBudget;

    const remainingToSpend =
        totalBudget - totalActualSpent;

    // Tooltip of an amount: its formula in words, then with the amounts in it
    const cash = (n) => formatNumber(formatCurrency(n));
    const tip = (key, sum) => t(`admin.budgetSection.formulas.${key}`).replace('. ', '\n') + (sum ? `\n${sum}` : '');
    const minusTip = (key, a, b) => tip(key, `${cash(a)} − ${cash(b)} = ${cash(a - b)}`);
    // How far spending is from a budget, in the direction that is shown
    const spentTip = (budget, spent, isOver) =>
        isOver ? minusTip('spentMinusBudget', spent, budget) : minusTip('budgetMinusSpent', budget, spent);
    const forecastTip = ({ actualSpent, forecast: f }) =>
        tip('forecast', `${cash(actualSpent)} ÷ ${formatNumber(f.daysElapsed)} × ${formatNumber(f.daysInMonth)} = ${cash(f.projected)}`);
    // What is added up, by name, without the amounts of zero; a long list ends in one row for the rest
    const sumTip = (key, parts) => {
        const rows = parts.filter(([, n]) => n);
        const total = parts.reduce((sum, [, n]) => sum + n, 0);
        if (rows.length < 2) return tip(key);
        const shown = rows.length > 8 ? rows.slice(0, 7) : rows;
        const left = rows.slice(shown.length).reduce((sum, [, n]) => sum + n, 0);
        if (shown.length < rows.length) shown.push(['…', left]);
        return tip(key, [...shown, [t('admin.budgetSection.stats.total'), total]].map(([label, n]) => `${label}: ${cash(n)}`).join('\n'));
    };
    const monthsTip = (key, amounts) =>
        sumTip(key, amounts.map((n, i) => [formatMonthLabel(monthsInAyana[i], language, formatNumber), n]));

    const allocationValid =
        totalBudget > 0 &&
        allocationDifference >= -0.005 &&
        isCloseToZero(allocationDifference);

    const handleSavePlan = async () => {
        if (!draftPlan) {
            return;
        }

        if (!allocationValid) {
            const formattedDiff = formatNumber(formatCurrency(Math.abs(allocationDifference)));
            setError(
                allocationDifference < 0
                    ? `${t('admin.budgetSection.planner.budgetExceeded')} ${formattedDiff}.`
                    : `${formattedDiff} ${t('admin.budgetSection.planner.leftToAllocate')}.`
            );
            return;
        }

        setSaving(true);
        setError('');

        const cleanMonthlyBudget = {};

        monthsInAyana.forEach((month) => {
            cleanMonthlyBudget[month] =
                Number(monthlyBudget[month]) || 0;
        });

        const planToSave = {
            ...draftPlan,
            ayanaBudgeted: totalBudget,
            monthlyBudgeted: cleanMonthlyBudget,
            monthlyItems: draftPlan.monthlyItems || [],
        };

        try {
            if (draftPlan.id) {
                const saved =
                    await budgetApi.updateBudgetPlan(
                        draftPlan.id,
                        planToSave
                    );

                setDraftPlan(saved);
                setSelectedPlanId(saved.id);

                await loadPlans(saved.id);
            } else {
                const created =
                    await budgetApi.createBudgetPlan(
                        planToSave
                    );

                setDraftPlan(created);
                setSelectedPlanId(created.id);

                await loadPlans(created.id);
            }
            if (onRefresh) {
                onRefresh();
            }
        } catch (err) {
            setError(
                err.message || t('admin.errors.saveFailed')
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePlan = async () => {
        if (!draftPlan?.id) {
            setDraftPlan(null);
            return;
        }

        if (
            !(await confirmAction(
                t('admin.budgetSection.planner.deleteConfirmPlan')
            ))
        ) {
            return;
        }

        setError('');

        try {
            await budgetApi.deleteBudgetPlan(
                draftPlan.id
            );

            setSelectedPlanId(null);
            setDraftPlan(null);

            await loadPlans();
            if (onRefresh) {
                onRefresh();
            }
            notify(t('admin.dialog.deleted'));
        } catch (err) {
            setError(
                err.message || t('admin.errors.deleteFailed')
            );
        }
    };

    if (loading) {
        return (
            <p className="admin-loading-text">
                {t('admin.budgetSection.planner.loading')}
            </p>
        );
    }

    if (loadFailed) return <LoadError centered onRetry={() => loadPlans()} />;

    return (
        <div className="admin-data-section admin-budget-planner">
            {error && (
                <p className="admin-error">
                    {error}
                </p>
            )}

            {/* =========================================================
                AYANA SELECTOR
            ========================================================== */}

            <div className="admin-planner-tabs">
                <div className="admin-planner-plan-controls">
                    <label className="admin-planner-ayana-selector">
                        <span>{t('admin.budgetSection.planner.planFor')}</span>

                        <select
                            value={
                                draftPlan?.ayanaNumber ||
                                (plans.find(
                                    (plan) =>
                                        plan.id === selectedPlanId
                                )?.ayanaNumber ?? '')
                            }
                            onChange={handleAyanaSelection}
                        >
                            <option value="" disabled>
                                {t('admin.budgetSection.planner.selectAyana')}
                            </option>

                            {availableAyanaNumbers.map((ayanaNumber) => {
                                return (
                                    <option
                                        key={ayanaNumber}
                                        value={ayanaNumber}
                                    >
                                        {`${t('admin.budgetSection.planner.ayana')} ${formatNumber(ayanaNumber)}${
                                            ayanaNumber === currentAyanaNumber
                                                ? ` · ${t('admin.budgetSection.planner.current')}`
                                                : ayanaNumber < currentAyanaNumber
                                                    ? ` · ${t('admin.budgetSection.planner.past')}`
                                                    : ` · ${t('admin.budgetSection.planner.future')}`
                                        }`}
                                    </option>
                                );
                            })}
                        </select>
                    </label>
                </div>
            </div>

            {!draftPlan && !error && (
                <div className="admin-planner-empty">
                    <h3>{t('admin.budgetSection.planner.noPlanSelected')}</h3>

                    <p>
                        {t('admin.budgetSection.planner.selectAyanaPrompt')}
                    </p>
                </div>
            )}

            {draftPlan && (
                <>
                    {/* =================================================
                        PLAN HEADER
                    ================================================== */}

                    <div className="admin-planner-header">
                        <div>
                            <span className="admin-planner-eyebrow">
                                {t('admin.budgetSection.planner.budgetPlanner')}
                            </span>

                            <h3>
                                {formatAyanaLabel(
                                    AYANA_START_DATE,
                                    draftPlan.ayanaNumber,
                                    language,
                                    formatNumber
                                )}
                            </h3>
                        </div>

                        <div className="admin-planner-header-actions">
                            <button
                                type="button"
                                className="danger"
                                onClick={handleDeletePlan}
                            >
                                {t('admin.budgetSection.planner.deletePlan')}
                            </button>

                            <button
                                type="button"
                                onClick={handleSavePlan}
                                disabled={
                                    saving ||
                                    !allocationValid
                                }
                            >
                                {saving
                                    ? t('admin.actions.saving')
                                    : t('admin.budgetSection.planner.savePlan')}
                            </button>
                        </div>
                    </div>

                    <section className="admin-planner-overview">
                        <div className="admin-planner-budget-input">
                            <label>
                                <span>{t('admin.budgetSection.planner.totalAyanaBudget')}</span>

                                <div className="admin-planner-money-input">
                                    <span>$</span>

                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        title={tip('ayanaBudget')}
                                        value={budgetTotal}
                                        onChange={(event) =>
                                            setBudgetTotal(
                                                event.target.value
                                            )
                                        }
                                        placeholder="0.00"
                                    />
                                </div>
                            </label>

                            <button
                                type="button"
                                onClick={handleDistributeEvenly}
                                disabled={totalBudget <= 0}
                            >
                                {t('admin.budgetSection.planner.distributeEvenly')}
                            </button>
                        </div>

                        <div className="admin-planner-overview-stats">
                            <div title={monthsTip('allocated', monthlyTotals.map((m) => m.budgeted))}>
                                <span>{t('admin.budgetSection.planner.totalAllocated')}</span>

                                <strong>
                                    {formatNumber(formatCurrency(
                                        totalMonthlyBudget
                                    ))}
                                </strong>
                            </div>

                            <div title={monthsTip('plannedAyana', monthlyTotals.map((m) => m.planned))}>
                                <span>{t('admin.budgetSection.planner.planned')}</span>

                                <strong>
                                    {formatNumber(formatCurrency(
                                        totalPlanned
                                    ))}
                                </strong>
                            </div>

                            <div title={monthsTip('spentAyana', monthlyActuals.map((m) => m.actualSpent))}>
                                <span>{t('admin.budgetSection.planner.actualSpent')}</span>

                                <strong>
                                    {formatNumber(formatCurrency(
                                        totalActualSpent
                                    ))}
                                </strong>
                            </div>

                            {isPastAyana ? (
                                <div
                                    className={ayanaAnalysis.isOver ? 'negative' : 'positive'}
                                    title={spentTip(totalBudget, totalActualSpent, ayanaAnalysis.isOver)}
                                >
                                    <span>
                                        {ayanaAnalysis.isOver
                                            ? t('admin.budgetSection.planner.overBudget')
                                            : t('admin.budgetSection.planner.underBudget')}
                                    </span>

                                    <strong>
                                        {ayanaAnalysis.isOver
                                            ? `+${formatNumber(formatCurrency(ayanaAnalysis.overAmount))}`
                                            : `${formatNumber(formatCurrency(ayanaAnalysis.underAmount))}`}
                                    </strong>
                                </div>
                            ) : (
                                <div
                                    className={
                                        remainingToSpend < 0
                                            ? 'negative'
                                            : ''
                                    }
                                    title={spentTip(totalBudget, totalActualSpent, remainingToSpend < 0)}
                                >
                                    <span>
                                        {remainingToSpend < 0
                                            ? t('admin.budgetSection.planner.overBudget')
                                            : t('admin.budgetSection.planner.remaining')}
                                    </span>

                                    <strong>
                                        {remainingToSpend < 0 ? '+' : ''}
                                        {formatNumber(formatCurrency(
                                            Math.abs(
                                                remainingToSpend
                                            )
                                        ))}
                                    </strong>
                                </div>
                            )}
                        </div>

                        <div className="admin-planner-allocation">
                            <div className="admin-planner-allocation-bar">
                                <div
                                    className={`admin-planner-allocation-fill${
                                        allocationValid
                                            ? ' balanced'
                                            : allocationDifference < 0
                                                ? ' over'
                                                : ''
                                    }`}
                                    style={{
                                        width: `${
                                            totalBudget > 0
                                                ? Math.min(
                                                    (totalMonthlyBudget /
                                                        totalBudget) *
                                                    100,
                                                    100
                                                )
                                                : 0
                                        }%`,
                                    }}
                                />
                            </div>

                            <span
                                className={
                                    allocationValid
                                        ? 'balanced'
                                        : allocationDifference < 0
                                            ? 'negative'
                                            : ''
                                }
                                title={allocationDifference < 0
                                    ? minusTip('overAllocated', totalMonthlyBudget, totalBudget)
                                    : minusTip('leftToAllocate', totalBudget, totalMonthlyBudget)}
                            >
                                {allocationValid
                                    ? t('admin.budgetSection.planner.allocatedFully')
                                    : allocationDifference < 0
                                        ? `${formatNumber(formatCurrency(
                                            Math.abs(
                                                allocationDifference
                                            )
                                        ))} ${t('admin.budgetSection.planner.overAllocated')}`
                                        : `${formatNumber(formatCurrency(
                                            allocationDifference
                                        ))} ${t('admin.budgetSection.planner.leftToAllocate')}`}
                            </span>
                        </div>
                    </section>

                    {/* =================================================
                        MONTHLY PLAN
                    ================================================== */}

                    <section className="admin-planner-months">
                        <div className="admin-planner-section-heading">
                            <h2>{t('admin.budgetSection.planner.monthlyPlan')}</h2>

                            <p>
                                {t('admin.budgetSection.planner.monthlyPlanDesc')}
                            </p>
                        </div>

                        {monthlyTotals.map(
                            ({
                                 month,
                                 items,
                                 budgeted,
                                 planned,
                                 remaining,
                                 actualData,
                             }) => {
                                const form =
                                    itemForms[month] ||
                                    emptyItemForm;

                                const isOpen =
                                    expandedMonth === month;

                                const isMonthCompleted =
                                    isPastAyana || (isCurrentAyana && month < currentMonthKey);

                                const isMonthCurrent =
                                    isCurrentAyana && month === currentMonthKey;

                                return (
                                    <div
                                        key={month}
                                        className={`admin-planner-month-card${
                                            isOpen
                                                ? ' open'
                                                : ''
                                        }`}
                                    >
                                        {/* Month header */}

                                        <button
                                            type="button"
                                            className="admin-planner-month-header"
                                            onClick={() => {
                                                setShowAllExpenses(false);
                                                setExpandedMonth(
                                                    isOpen
                                                        ? null
                                                        : month
                                                );
                                            }}
                                            aria-expanded={isOpen}
                                        >
                                            <span className="admin-planner-month-name">
                                                {formatMonthLabel(month, language, formatNumber)}
                                            </span>

                                            <span className="admin-planner-month-metrics">
                                                <span title={tip('monthBudget')}>
                                                    {t('admin.budgetSection.planner.budget')}{' '}
                                                    <strong>
                                                        {formatNumber(formatCurrency(
                                                            budgeted
                                                        ))}
                                                    </strong>
                                                </span>

                                                <span title={sumTip('plannedMonth', items.map((i) => [i.item, Number(i.amount) || 0]))}>
                                                    {t('admin.budgetSection.planner.planned')}{' '}
                                                    <strong>
                                                        {formatNumber(formatCurrency(
                                                            planned
                                                        ))}
                                                    </strong>
                                                </span>

                                                <span title={tip('spentMonth')}>
                                                    {t('admin.budgetSection.planner.actualSpent')}{' '}
                                                    <strong>
                                                        {formatNumber(formatCurrency(
                                                            actualData?.actualSpent || 0
                                                        ))}
                                                    </strong>
                                                </span>

                                                <span title={minusTip('net', actualData.actualSpent, actualData.actualSpent - actualData.netSpent)}>
                                                    {t('admin.budgetSection.stats.netExpenses')}{' '}
                                                    <strong>
                                                        {formatNumber(formatCurrency(
                                                            actualData?.netSpent || 0
                                                        ))}
                                                    </strong>
                                                </span>

                                                {isMonthCurrent && actualData?.forecast?.hasSpending && (
                                                    <span className={actualData.forecast.isOver ? 'negative' : ''} title={forecastTip(actualData)}>
                                                        {t('admin.budgetSection.planner.forecast')}{' '}
                                                        <strong>
                                                            {formatNumber(formatCurrency(actualData.forecast.projected))}
                                                        </strong>
                                                    </span>
                                                )}

                                                {isMonthCompleted ? (
                                                    <span className={actualData?.isOver ? 'negative' : 'positive'} title={spentTip(budgeted, actualData.actualSpent, actualData.isOver)}>
                                                        {actualData?.isOver
                                                            ? t('admin.budgetSection.planner.overBudget')
                                                            : t('admin.budgetSection.planner.underBudget')}{': '}
                                                        <strong>
                                                            {actualData?.isOver
                                                                ? `+${formatNumber(formatCurrency(actualData.overAmount))}`
                                                                : `${formatNumber(formatCurrency(actualData?.underAmount || 0))}`}
                                                        </strong>
                                                    </span>
                                                ) : isMonthCurrent ? (
                                                    <span className={actualData?.isOver ? 'negative' : ''} title={spentTip(budgeted, actualData.actualSpent, actualData.isOver)}>
                                                        {actualData?.isOver
                                                            ? t('admin.budgetSection.planner.overBudget')
                                                            : t('admin.budgetSection.planner.left')}{': '}
                                                        <strong>
                                                            {actualData?.isOver
                                                                ? `+${formatNumber(formatCurrency(actualData.overAmount))}`
                                                                : `${formatNumber(formatCurrency(actualData?.underAmount || 0))}`}
                                                        </strong>
                                                    </span>
                                                ) : (
                                                    <span
                                                        className={
                                                            remaining < 0
                                                                ? 'negative'
                                                                : ''
                                                        }
                                                        title={remaining < 0
                                                            ? minusTip('plannedMinusBudget', planned, budgeted)
                                                            : minusTip('budgetMinusPlanned', budgeted, planned)}
                                                    >
                                                        {remaining < 0
                                                            ? t('admin.budgetSection.planner.over')
                                                            : t('admin.budgetSection.planner.left')}{': '}

                                                        <strong>
                                                            {formatNumber(formatCurrency(
                                                                Math.abs(
                                                                    remaining
                                                                )
                                                            ))}
                                                        </strong>
                                                    </span>
                                                )}
                                            </span>

                                            <span
                                                className="admin-planner-month-chevron"
                                                aria-hidden="true"
                                            >
                                                {isOpen ? '−' : '+'}
                                            </span>
                                        </button>

                                        {isOpen && (
                                            <div className="admin-planner-month-content">
                                                {/* Monthly budget */}

                                                <div className="admin-planner-month-budget">
                                                    <label>
                                                        <span>
                                                            {t('admin.budgetSection.planner.monthlyBudget')}
                                                        </span>

                                                        <div className="admin-planner-money-input">
                                                            <span>$</span>

                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                min="0"
                                                                title={tip('monthBudget')}
                                                                value={
                                                                    monthlyBudget[
                                                                        month
                                                                        ] || ''
                                                                }
                                                                onChange={(event) =>
                                                                    handleBudgetMonthChange(
                                                                        month,
                                                                        event.target.value
                                                                    )
                                                                }
                                                                placeholder="0.00"
                                                            />
                                                        </div>
                                                    </label>
                                                </div>

                                                {/* Planned expenses */}

                                                <div className="admin-planner-planned-expenses">
                                                    <div className="admin-planner-subsection-header">
                                                        <h3>
                                                            {t('admin.budgetSection.planner.plannedExpenses')}
                                                        </h3>

                                                        <p>
                                                            {t('admin.budgetSection.planner.plannedExpensesDesc')}
                                                        </p>
                                                    </div>

                                                    <div className="admin-planner-expense-table">
                                                    <form
                                                        className="admin-planner-add-expense"
                                                        onSubmit={(event) =>
                                                            handleAddMonthlyItem(
                                                                event,
                                                                month
                                                            )
                                                        }
                                                    >
                                                        <label>
                                                            <span>
                                                                {t('admin.budgetSection.planner.headers.item')}
                                                            </span>

                                                            <input
                                                                type="text"
                                                                placeholder={t('admin.budgetSection.planner.expenseItemPlaceholder')}
                                                                value={form.item}
                                                                onChange={(event) =>
                                                                    handleItemFormChange(
                                                                        month,
                                                                        'item',
                                                                        event.target.value
                                                                    )
                                                                }
                                                            />
                                                        </label>

                                                        <label>
                                                            <span>
                                                                {t('admin.budgetSection.planner.headers.category')}
                                                            </span>

                                                            <select
                                                                value={
                                                                    form.category
                                                                }
                                                                onChange={(event) =>
                                                                    handleItemFormChange(
                                                                        month,
                                                                        'category',
                                                                        event.target.value
                                                                    )
                                                                }
                                                            >
                                                                {DEFAULT_CATEGORIES.map(
                                                                    (
                                                                        category
                                                                    ) => (
                                                                        <option
                                                                            key={
                                                                                category
                                                                            }
                                                                            value={
                                                                                category
                                                                            }
                                                                        >
                                                                            {
                                                                                category
                                                                            }
                                                                        </option>
                                                                    )
                                                                )}
                                                            </select>
                                                        </label>

                                                        <label>
                                                            <span>
                                                                {t('admin.budgetSection.planner.headers.amount')}
                                                            </span>

                                                            <div className="admin-planner-money-input">
                                                                <span>$</span>

                                                                <input
                                                                    type="number"
                                                                    step="0.01"
                                                                    min="0"
                                                                    placeholder="0.00"
                                                                    value={
                                                                        form.amount
                                                                    }
                                                                    onChange={(
                                                                        event
                                                                    ) =>
                                                                        handleItemFormChange(
                                                                            month,
                                                                            'amount',
                                                                            event
                                                                                .target
                                                                                .value
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                        </label>

                                                        <button
                                                            type="submit"
                                                            disabled={
                                                                !form.item.trim() ||
                                                                form.amount === ''
                                                            }
                                                        >
                                                            {t('admin.budgetSection.planner.addExpenseBtn')}
                                                        </button>
                                                    </form>

                                                    {/* Existing expenses */}

                                                    {items.length > 0 ? (
                                                        <div className="admin-planner-expense-list">
                                                            {items.map(
                                                                (item) => (
                                                                    <div
                                                                        key={
                                                                            item.id
                                                                        }
                                                                        className="admin-planner-expense-row"
                                                                    >
                                                                        <div className="admin-planner-expense-name">
                                                                            <strong>
                                                                                {
                                                                                    item.item
                                                                                }
                                                                            </strong>
                                                                        </div>

                                                                        <div className="admin-planner-expense-category">
                                                                            {
                                                                                item.category
                                                                            }
                                                                        </div>

                                                                        <strong
                                                                            className="admin-planner-expense-amount"
                                                                            title={tip('plannedItem')}>
                                                                            {formatNumber(formatCurrency(
                                                                                Number(
                                                                                    item.amount
                                                                                ) ||
                                                                                0
                                                                            ))}
                                                                        </strong>

                                                                        <button
                                                                            type="button"
                                                                            className="admin-planner-delete-expense"
                                                                            onClick={() =>
                                                                                handleDeleteMonthlyItem(
                                                                                    item.id
                                                                                )
                                                                            }
                                                                            aria-label={`${t('admin.actions.delete')} ${item.item}`}
                                                                            title={t('admin.budgetSection.planner.deleteExpenseTitle')}
                                                                        >
                                                                            ×
                                                                        </button>
                                                                    </div>
                                                                )
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="admin-planner-no-expenses">
                                                            <strong>
                                                                {t('admin.budgetSection.planner.noExpensesYet')}
                                                            </strong>

                                                            <span>
                                                                {t('admin.budgetSection.planner.addExpectedAbove')}
                                                            </span>
                                                        </div>
                                                    )}
                                                    </div>
                                                </div>

                                                {/* Month-end forecast (month in progress) */}

                                                {isMonthCurrent && actualData?.forecast && (() => {
                                                    const f = actualData.forecast;
                                                    const money = (n) => formatNumber(formatCurrency(n));
                                                    return (
                                                        <div className={`admin-planner-forecast${f.isOver ? ' over' : ''}`}>
                                                            <div className="admin-planner-forecast-main">
                                                                <span className="admin-planner-forecast-label">
                                                                    {t('admin.budgetSection.planner.forecastTitle')}
                                                                </span>
                                                                {f.hasSpending ? (
                                                                    <strong title={forecastTip(actualData)}>{money(f.projected)}</strong>
                                                                ) : (
                                                                    <span className="admin-planner-forecast-empty">
                                                                        {t('admin.budgetSection.planner.noSpendingYet')}
                                                                    </span>
                                                                )}
                                                                {f.hasSpending && budgeted > 0 && (
                                                                    <span
                                                                        className="admin-planner-forecast-verdict"
                                                                        title={f.isOver
                                                                            ? minusTip('forecastOver', f.projected, budgeted)
                                                                            : minusTip('forecastUnder', budgeted, f.projected)}
                                                                    >
                                                                        {f.isOver
                                                                            ? t('admin.budgetSection.planner.forecastOver', { amount: money(f.projectedDiff) })
                                                                            : t('admin.budgetSection.planner.forecastUnder', { amount: money(-f.projectedDiff) })}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="admin-planner-forecast-details">
                                                                {f.hasSpending && (
                                                                    <span title={tip('perDay', `${cash(actualData.actualSpent)} ÷ ${formatNumber(f.daysElapsed)} = ${cash(f.perDay)}`)}>
                                                                        {t('admin.budgetSection.planner.forecastPace', { amount: money(f.perDay) })}
                                                                    </span>
                                                                )}
                                                                {f.allowancePerDay !== null && (
                                                                    <span title={tip('allowance', f.allowancePerDay > 0 && `(${cash(budgeted)} − ${cash(actualData.actualSpent)}) ÷ ${formatNumber(f.daysLeft)} = ${cash(f.allowancePerDay)}`)}>
                                                                        {t('admin.budgetSection.planner.forecastAllowance', {
                                                                            amount: money(f.allowancePerDay),
                                                                            days: formatNumber(f.daysLeft),
                                                                        })}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })()}

                                                {/* Where the money went this month */}

                                                {actualData && actualData.transactionCount > 0 && (() => {
                                                    const money = (n) => formatNumber(formatCurrency(n));
                                                    const top = actualData.categories[0]?.total || 1;
                                                    const shown = showAllExpenses ? actualData.byDate : actualData.largest;
                                                    return (
                                                        <div className="admin-planner-spending">
                                                            <div className="admin-planner-subsection-header">
                                                                <h3>{t('admin.budgetSection.planner.spendingSummary')}</h3>
                                                                <p title={tip('spentMonth')}>
                                                                    {t(actualData.transactionCount === 1 ? 'admin.budgetSection.planner.spendingCountOne' : 'admin.budgetSection.planner.spendingCount', {
                                                                        count: formatNumber(actualData.transactionCount),
                                                                        total: money(actualData.actualSpent),
                                                                    })}
                                                                </p>
                                                            </div>

                                                            <ul className="admin-planner-category-list">
                                                                {actualData.categories.map((c) => (
                                                                    <li key={c.category}>
                                                                        <span className="admin-planner-category-name">{c.category}</span>
                                                                        <span className="admin-planner-category-bar" aria-hidden="true">
                                                                            <span style={{ width: `${Math.max(2, (c.total / top) * 100)}%` }} />
                                                                        </span>
                                                                        <strong title={tip('categoryMonth')}>{money(c.total)}</strong>
                                                                    </li>
                                                                ))}
                                                            </ul>

                                                            <div className="admin-planner-spending-list-header">
                                                                <h4>
                                                                    {showAllExpenses
                                                                        ? t('admin.budgetSection.planner.allExpenses')
                                                                        : t('admin.budgetSection.planner.largestExpenses')}
                                                                </h4>
                                                                {actualData.transactionCount > actualData.largest.length && (
                                                                    <button
                                                                        type="button"
                                                                        className="admin-planner-link-button"
                                                                        onClick={() => setShowAllExpenses((v) => !v)}
                                                                    >
                                                                        {showAllExpenses
                                                                            ? t('admin.budgetSection.planner.showLargest')
                                                                            : t('admin.budgetSection.planner.showAll', { count: formatNumber(actualData.transactionCount) })}
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <ul className="admin-planner-spending-list">
                                                                {shown.map((e) => (
                                                                    <li key={e.id}>
                                                                        <span className="admin-planner-spending-date">{formatNumber(formatDate(e.date))}</span>
                                                                        <span className="admin-planner-spending-item">{e.item}</span>
                                                                        <span className="admin-planner-spending-category">{e.category}</span>
                                                                        <strong title={tip('expense')}>{money(Number(e.cost) || 0)}</strong>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        )}
                                    </div>
                                );
                            }
                        )}
                    </section>
                </>
            )}
        </div>
    );
};

export default BudgetPlanner;
