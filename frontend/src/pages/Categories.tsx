import React, { useState, useEffect } from 'react';
import { getCategories, createCategory, getExpenses } from '../api';
import { Tags, Plus, ChevronRight, ArrowLeft, Receipt, Calendar, User, X } from 'lucide-react';
import { formatMoney } from '../types/expense';
import type { Category, Expense } from '../types/expense';
import ExpenseDetailsView from '../components/ExpenseDetailsView';

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [name, setName] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeExpense, setActiveExpense] = useState<Expense | null>(null);

  useEffect(() => {
    getCategories().then(setCategories).catch(console.error);
    getExpenses().then(setExpenses).catch(console.error);
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const c = await createCategory({ name: name.trim() });
      setCategories((prev) => [...prev, c]);
      setName('');
    } catch {
      alert('Error adding category');
    }
  };

  if (selectedCategory) {
    const categoryExpenses = expenses
      .filter((e) => e.category === selectedCategory)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const totalSpent = categoryExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto animate-in fade-in slide-in-from-right-4 duration-300">
        <button
          onClick={() => setSelectedCategory(null)}
          className="flex items-center text-slate-400 hover:text-white mb-5 sm:mb-6 transition-colors text-sm font-medium"
        >
          <ArrowLeft size={16} className="mr-1" /> Back to Categories
        </button>

        <header className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-pink-400 flex items-center">
              <Tags className="mr-2.5 sm:mr-3" size={24} /> {selectedCategory}
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Click any expense to inspect its full itemized details
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
              Total Spent
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
              {formatMoney(totalSpent)}
            </p>
          </div>
        </header>

        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider px-2">
            <span>{categoryExpenses.length} Expenses</span>
          </div>

          {categoryExpenses.length === 0 ? (
            <div className="bg-slate-900/85 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
              No expenses found in this category.
            </div>
          ) : (
            categoryExpenses.map((expense) => (
              <div
                key={expense.id}
                onClick={() => setActiveExpense(expense)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveExpense(expense);
                  }
                }}
                className="bg-slate-900/85 border border-slate-800/80 rounded-xl p-3.5 sm:p-4 shadow-lg flex items-center justify-between gap-3 hover:border-pink-500/40 hover:bg-slate-800/50 cursor-pointer transition-all"
              >
                <div className="flex items-center space-x-3 sm:space-x-4 min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-lg bg-pink-500/10 text-pink-400 flex items-center justify-center">
                    <Receipt size={19} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm sm:text-base truncate">
                      {expense.description}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400 mt-1">
                      <span className="flex items-center">
                        <Calendar size={12} className="mr-1" /> {expense.date}
                      </span>
                      <span className="flex items-center">
                        <User size={12} className="mr-1" /> {expense.paidBy?.name || 'Unknown'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-emerald-400 tabular-nums text-sm sm:text-base">
                    {formatMoney(expense.amount)}
                  </p>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {expense.type}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Full Transparent Expense Details Modal */}
        {activeExpense && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={() => setActiveExpense(null)}
          >
            <div
              className="w-full max-w-xl max-h-[92dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-xl font-bold text-white truncate">
                    {activeExpense.description}
                  </h3>
                  <p className="text-emerald-400 font-extrabold text-base tabular-nums mt-0.5">
                    {formatMoney(activeExpense.amount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveExpense(null)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-5 overflow-y-auto flex-1">
                <ExpenseDetailsView expense={activeExpense} />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto animate-in fade-in duration-500">
      <header className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Categories
        </h1>
        <p className="text-slate-400 text-sm mt-1">Manage expense categories</p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
        <div className="bg-slate-900/50 border border-slate-800 border-dashed rounded-2xl p-4 sm:p-5 hover:bg-slate-800/50 transition-all flex flex-col justify-center min-h-[140px] sm:min-h-[160px]">
          {isAdding ? (
            <form
              onSubmit={(e) => {
                handleAdd(e);
                setIsAdding(false);
              }}
              className="space-y-3 animate-in fade-in zoom-in-95 duration-200"
            >
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Category name"
                className="w-full bg-slate-800 border border-emerald-500/50 text-white rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
              />
              <div className="flex space-x-2">
                <button
                  type="submit"
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-1.5 rounded-lg text-sm font-bold transition-colors"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-1.5 rounded-lg text-sm transition-colors border border-slate-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setIsAdding(true)}
              className="w-full h-full flex flex-col items-center justify-center text-slate-400 hover:text-emerald-400 group"
            >
              <div className="w-11 h-11 rounded-full bg-slate-800 group-hover:bg-emerald-500/20 flex items-center justify-center mb-2.5 transition-colors">
                <Plus size={22} />
              </div>
              <span className="font-bold text-sm">Add Category</span>
            </button>
          )}
        </div>

        {categories.map((c) => {
          const catExpenses = expenses.filter((e) => e.category === c.name);
          const catTotal = catExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

          return (
            <div
              key={c.id}
              onClick={() => setSelectedCategory(c.name)}
              className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-3.5 sm:p-5 shadow-xl hover:border-pink-500/50 hover:bg-slate-800/50 cursor-pointer transition-all group flex flex-col justify-between min-h-[140px] sm:min-h-[160px]"
            >
              <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
                <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
                  <div className="p-1.5 sm:p-2 bg-pink-500/10 rounded-xl group-hover:bg-pink-500/20 transition-colors shrink-0">
                    <Tags size={18} className="text-pink-400" />
                  </div>
                  <span className="font-bold text-sm sm:text-lg truncate">{c.name}</span>
                </div>
                <ChevronRight
                  size={16}
                  className="text-slate-500 shrink-0 group-hover:text-pink-400 group-hover:translate-x-1 transition-transform"
                />
              </div>

              <div className="flex items-end justify-between gap-2 mt-auto">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-wider mb-0.5 sm:mb-1">
                    Total Spent
                  </p>
                  <p className="font-extrabold text-base sm:text-2xl tabular-nums truncate">
                    {formatMoney(catTotal)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] sm:text-xs font-bold bg-slate-800 group-hover:bg-slate-700 text-slate-300 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full transition-colors">
                    {catExpenses.length}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
