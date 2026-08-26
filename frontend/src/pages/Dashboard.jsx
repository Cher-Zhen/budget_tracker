import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import API from '../api';
import {
  PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer
} from 'recharts';

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#f43f5e', '#84cc16'];

function DarkModeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      className="p-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition cursor-pointer"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {dark ? (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
      ) : (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
      )}
    </button>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { dark } = useTheme();
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState([]);
  const [budgetProgress, setBudgetProgress] = useState([]);
  const [loading, setLoading] = useState(true);

  const currentMonth = new Date().toISOString().substring(0, 7);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [txnRes, budgetRes] = await Promise.all([
        API.get('/transactions'),
        API.get(`/budgets/progress?month=${currentMonth}`).catch(() => ({ data: [] })),
      ]);
      setTransactions(txnRes.data);
      setBudgetProgress(budgetRes.data);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        logout();
        navigate('/login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    await API.delete(`/transactions/${id}`);
    setTransactions(transactions.filter((t) => t.id !== id));
  };

  const handleExportCsv = async () => {
    try {
      const response = await API.get('/transactions/export', {
        params: { month: currentMonth },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `transactions-${currentMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed', err);
    }
  };

  // Summary calculations
  const monthlyTxns = transactions.filter(t => t.date?.startsWith(currentMonth));
  const totalIncome = monthlyTxns.filter(t => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
  const totalExpense = monthlyTxns.filter(t => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
  const balance = totalIncome - totalExpense;

  // Over-budget alerts
  const overBudgetItems = budgetProgress.filter(b => b.overBudget);

  // Pie chart data (expenses by category this month)
  const categoryMap = {};
  monthlyTxns.filter(t => t.type === 'EXPENSE').forEach(t => {
    const name = t.category?.name || 'Uncategorized';
    categoryMap[name] = (categoryMap[name] || 0) + Number(t.amount);
  });
  const pieData = Object.entries(categoryMap).map(([name, value]) => ({ name, value }));

  // Bar chart data (monthly)
  const monthlyMap = {};
  transactions.forEach(t => {
    const month = t.date?.substring(0, 7) || 'Unknown';
    if (!monthlyMap[month]) monthlyMap[month] = { month, income: 0, expense: 0 };
    if (t.type === 'INCOME') monthlyMap[month].income += Number(t.amount);
    else monthlyMap[month].expense += Number(t.amount);
  });
  const barData = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-gray-500 dark:text-gray-400 text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Budget Tracker</h1>
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            <span className="text-gray-600 dark:text-gray-300 text-sm hidden sm:inline">Hi, {user?.name}</span>
            <DarkModeToggle />
            <button onClick={() => navigate('/budgets')} className="bg-purple-600 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700 transition cursor-pointer">
              Budgets
            </button>
            <button onClick={() => navigate('/import')} className="bg-orange-500 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-medium hover:bg-orange-600 transition cursor-pointer">
              Import CSV
            </button>
            <button onClick={() => navigate('/import/pdf')} className="bg-blue-500 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-600 transition cursor-pointer">
              Import PDF
            </button>
            <button onClick={() => navigate('/add')} className="bg-indigo-600 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition cursor-pointer">
              + Add
            </button>
            <button onClick={handleExportCsv} className="bg-green-600 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition cursor-pointer">
              Export CSV
            </button>
            <button onClick={() => { logout(); navigate('/login'); }} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 text-sm cursor-pointer">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
        {/* Spending Alerts */}
        {overBudgetItems.length > 0 && (
          <div className="mb-6 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl p-4">
            <h3 className="text-red-700 dark:text-red-300 font-semibold mb-2 flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              Over Budget Alerts
            </h3>
            {overBudgetItems.map(item => (
              <p key={item.categoryId} className="text-red-600 dark:text-red-400 text-sm">
                <span className="font-medium">{item.categoryName}</span>: Spent ${Number(item.spent).toFixed(2)} of ${Number(item.limit).toFixed(2)} limit (over by ${Math.abs(Number(item.remaining)).toFixed(2)})
              </p>
            ))}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 sm:p-6">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Balance (This Month)</p>
            <p className={`text-2xl sm:text-3xl font-bold ${balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              ${balance.toFixed(2)}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 sm:p-6">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Income</p>
            <p className="text-2xl sm:text-3xl font-bold text-green-600">${totalIncome.toFixed(2)}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 sm:p-6">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Expenses</p>
            <p className="text-2xl sm:text-3xl font-bold text-red-600">${totalExpense.toFixed(2)}</p>
          </div>
        </div>

        {/* Budget Progress Bars */}
        {budgetProgress.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 sm:p-6 mb-6 sm:mb-8">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Budget Progress (This Month)</h2>
            <div className="space-y-4">
              {budgetProgress.map(item => (
                <div key={item.categoryId}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700 dark:text-gray-300 font-medium">{item.categoryName}</span>
                    <span className={`${item.overBudget ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-gray-500 dark:text-gray-400'}`}>
                      ${Number(item.spent).toFixed(2)} / ${Number(item.limit).toFixed(2)}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                    <div
                      className={`h-3 rounded-full transition-all ${
                        item.overBudget ? 'bg-red-500' : item.percentage > 75 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  {item.overBudget && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">
                      Over budget by ${Math.abs(Number(item.remaining)).toFixed(2)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Spending by Category</h2>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => `$${Number(v).toFixed(2)}`} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-400 dark:text-gray-500 text-center py-12">No expense data yet</p>
            )}
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Monthly Overview</h2>
            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#374151' : '#e5e7eb'} />
                  <XAxis dataKey="month" tick={{ fill: dark ? '#9ca3af' : '#6b7280' }} />
                  <YAxis tick={{ fill: dark ? '#9ca3af' : '#6b7280' }} />
                  <Tooltip formatter={(v) => `$${Number(v).toFixed(2)}`} />
                  <Legend />
                  <Bar dataKey="income" fill="#10b981" name="Income" />
                  <Bar dataKey="expense" fill="#ef4444" name="Expense" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-400 dark:text-gray-500 text-center py-12">No transaction data yet</p>
            )}
          </div>
        </div>

        {/* Transaction List */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Recent Transactions</h2>
          {transactions.length === 0 ? (
            <p className="text-gray-400 dark:text-gray-500 text-center py-8">No transactions yet. Add your first one!</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700">
                    <th className="pb-3 text-sm font-medium text-gray-500 dark:text-gray-400">Date</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 dark:text-gray-400">Description</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 dark:text-gray-400 hidden sm:table-cell">Category</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 dark:text-gray-400 hidden sm:table-cell">Type</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 dark:text-gray-400 text-right">Amount</th>
                    <th className="pb-3 text-sm font-medium text-gray-500 dark:text-gray-400 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.sort((a, b) => new Date(b.date) - new Date(a.date)).map(t => (
                    <tr key={t.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30">
                      <td className="py-3 text-sm text-gray-600 dark:text-gray-300">{t.date}</td>
                      <td className="py-3 text-sm text-gray-800 dark:text-gray-200">
                        {t.description}
                        {t.recurring && <span className="ml-2 text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">Recurring</span>}
                      </td>
                      <td className="py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell">{t.category?.name || '-'}</td>
                      <td className="py-3 hidden sm:table-cell">
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${t.type === 'INCOME' ? 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300' : 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300'}`}>
                          {t.type}
                        </span>
                      </td>
                      <td className={`py-3 text-sm font-semibold text-right ${t.type === 'INCOME' ? 'text-green-600' : 'text-red-600'}`}>
                        {t.type === 'INCOME' ? '+' : '-'}${Number(t.amount).toFixed(2)}
                      </td>
                      <td className="py-3 text-right">
                        <button onClick={() => handleDelete(t.id)} className="text-red-400 hover:text-red-600 text-sm cursor-pointer">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
