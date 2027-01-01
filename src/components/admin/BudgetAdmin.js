import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import LoadError from '../LoadError';
import BudgetStats from './BudgetStats';
import ExpenseTable from './ExpenseTable';
import IncomeTable from './IncomeTable';
import BudgetPlanner from './BudgetPlanner';
import { budgetApi } from '../../utils/budgetApi';

const VALID_TAB_IDS = ['expenses', 'income', 'planner', 'statistics'];

const normalizeTab = (tab) => {
    if (!tab) return 'expenses';
    const lower = tab.toLowerCase();
    if (lower === 'stats') return 'statistics';
    if (VALID_TAB_IDS.includes(lower)) return lower;
    return 'expenses';
};

const BudgetAdmin = () => {
    const { t } = useContent();
    const { tab: urlTab } = useParams();
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState(() => normalizeTab(urlTab));

    useEffect(() => {
        const resolved = normalizeTab(urlTab);
        setActiveTab(resolved);
    }, [urlTab]);

    const handleTabClick = (tabId) => {
        setActiveTab(tabId);
        navigate(`/admin/budget/${tabId}`);
    };

    const tabs = [
        { id: 'expenses', label: t('admin.budgetSection.tabs.expenses') },
        { id: 'income', label: t('admin.budgetSection.tabs.income') },
        { id: 'planner', label: t('admin.budgetSection.tabs.planner') },
        { id: 'statistics', label: t('admin.budgetSection.tabs.statistics') },
    ];
    const [expenses, setExpenses] = useState([]);
    const [income, setIncome] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    const loadData = useCallback(async () => {
        try {
            const [expensesData, incomeData, statsData] = await Promise.all([
                budgetApi.getExpenses(),
                budgetApi.getIncome(),
                budgetApi.getStats(),
            ]);
            setExpenses(expensesData);
            setIncome(incomeData);
            setStats(statsData);
            setFailed(false);
        } catch (err) {
            console.error('Budget failed to load:', err);
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        document.title = t('pageTitles.adminBudget');
    }, [t]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleRefresh = async () => {
        await loadData();
    };

    return (
        <AdminLayout title={t('admin.budgetSection.title')}>
            <div className="admin-tabs" data-shortcut="tabs">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        className={activeTab === tab.id ? 'active' : ''}
                        onClick={() => handleTabClick(tab.id)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {loading && <p className="admin-loading-text">{t('admin.budgetSection.loading')}</p>}
            {failed && <LoadError centered={!stats} onRetry={loadData} />}

            {!loading && stats && (
                <>
                    {activeTab === 'expenses' && (
                        <ExpenseTable expenses={expenses} onRefresh={handleRefresh} />
                    )}
                    {activeTab === 'income' && (
                        <IncomeTable income={income} onRefresh={handleRefresh} />
                    )}
                    {activeTab === 'statistics' && <BudgetStats stats={stats} />}
                    {activeTab === 'planner' && <BudgetPlanner expenses={expenses} income={income} onRefresh={handleRefresh} />}
                </>
            )}
        </AdminLayout>
    );
};

export default BudgetAdmin;
