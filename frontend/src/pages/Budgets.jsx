import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import API from '../api';

export default function Budgets() {
  const { user, logout } = useAuth();
  const { dark } = useTheme();
  const navigate = useNavigate();
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ categoryId: '', limitAmount: '' });
  const [error, setError] = useState('');

  const currentMonth = new Date().toISOString().substring(0, 7);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [budgetRes, catRes] = await Promise.all([
        API.get(`/budgets?month=${currentMonth}`),
        API.get('/categories'),
      ]);
      setBudgets(budgetRes.data);
      setCategories(catRes.data);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        logout();
        navigate('/login');
      }
    }
  };

  const handleAddBudget = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await API.post('/budgets', {
        categoryId: parseInt(form.categoryId),
        limitAmount: parseFloat(form.limitAmount),
        month: currentMonth,
      });
      setForm({ categoryId: '', limitAmount: '' });
      fetchData();
    } catch (err) {
      setError(err.response?.data || 'Failed to set budget');
    }
  };

  const handleDelete = async (id) => {
    await API.delete(`/budgets/${id}`);
    setBudgets(budgets.filter(b => b.id !== id));
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
      <header className="bg-white dark:bg-gray-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Budget Goals</h1>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 text-sm cursor-pointer">
              Back to Dashboard
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8">
        {/* Set Budget Form */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 sm:p-8 mb-8">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Set Monthly Budget</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Month: {currentMonth}</p>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-4 py-3 rounded-lg mb-4 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleAddBudget} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Category</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                required
                className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
              >
                <option value="">Select a category</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Monthly Limit ($)</label>
              <input
                type="number"
                value={form.limitAmount}
                onChange={(e) => setForm({ ...form, limitAmount: e.target.value })}
                required
                min="1"
                step="0.01"
                className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
                placeholder="e.g. 500"
              />
            </div>
            <button type="submit" className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 transition cursor-pointer">
              Set Budget
            </button>
          </form>
        </div>

        {/* Budget List */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Your Budgets ({currentMonth})</h2>
          {budgets.length === 0 ? (
            <p className="text-gray-400 dark:text-gray-500 text-center py-8">No budgets set yet. Set your first budget above!</p>
          ) : (
            <div className="space-y-3">
              {budgets.map(b => (
                <div key={b.id} className="flex items-center justify-between p-4 border border-gray-100 dark:border-gray-700 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-800 dark:text-gray-200">{b.category?.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Limit: ${Number(b.limitAmount).toFixed(2)}</p>
                  </div>
                  <button onClick={() => handleDelete(b.id)} className="text-red-400 hover:text-red-600 text-sm cursor-pointer">
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
