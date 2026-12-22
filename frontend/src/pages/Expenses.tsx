import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getExpensesHistory,
  deleteExpense,
  updateExpense,
  getCategories,
  getUsers,
  getBankAccounts,
} from '../api';
import {
  Receipt,
  Calendar,
  User,
  Tag,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import {
  extractApiError,
  formatMoney,
  roundMoney,
} from '../types/expense';
import type {
  AppUser,
  BankAccount,
  Category,
  Expense,
  ExpenseUpdatePayload,
} from '../types/expense';
import ExpenseDetailsView from '../components/ExpenseDetailsView';
import ExpenseEditForm from '../components/ExpenseEditForm';
import { useAuth } from '../context/AuthContext';

const PAGE_SIZE = 10;

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

interface ExpensePageData {
  content: Expense[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  totalAmount: number;
  year: number;
  month: number;
}

function getBalancePill(
  expense: Expense,
  currentUserId: number
): { label: string; className: string } | null {
  if (expense.type !== 'GROUP') return null;
  const shares = expense.shares || [];
  if (shares.length === 0) {
    return {
      label: 'No split',
      className: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    };
  }
  const iPaid = expense.paidBy?.id === currentUserId;
  if (iPaid) {
    const othersOwe = roundMoney(
      shares
        .filter((s) => (s.user?.id ?? s.userId) !== currentUserId)
        .reduce((sum, s) => sum + Number(s.amountOwed || 0), 0)
    );
    if (othersOwe > 0) {
      return {
        label: `Get back ${formatMoney(othersOwe)}`,
        className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
      };
    }
    return null;
  }
  const myShare = roundMoney(
    shares
      .filter((s) => (s.user?.id ?? s.userId) === currentUserId)
      .reduce((sum, s) => sum + Number(s.amountOwed || 0), 0)
  );
  if (myShare > 0) {
    return {
      label: `You owe ${formatMoney(myShare)}`,
      className: 'bg-rose-500/15 text-rose-400 border-rose-500/25',
    };
  }
  return null;
}

function buildPageNumbers(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const pages: Array<number | 'ellipsis'> = [0];
  const start = Math.max(1, currentPage - 1);
  const end = Math.min(totalPages - 2, currentPage + 1);
  if (start > 1) pages.push('ellipsis');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 2) pages.push('ellipsis');
  pages.push(totalPages - 1);
  return pages;
}

export default function Expenses() {
  const { user: currentUser } = useAuth();
  const currentUserId = currentUser?.id;

  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const currentMonth = useMemo(() => new Date().getMonth() + 1, []);

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [page, setPage] = useState(0);

  const [pageData, setPageData] = useState<ExpensePageData>({
    content: [],
    page: 0,
    size: PAGE_SIZE,
    totalElements: 0,
    totalPages: 0,
    hasNext: false,
    hasPrevious: false,
    totalAmount: 0,
    year: currentYear,
    month: currentMonth,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const yearOptions = useMemo(() => {
    const startYear = Math.min(currentYear - 5, selectedYear);
    const endYear = Math.max(currentYear + 1, selectedYear);
    const list: number[] = [];
    for (let y = endYear; y >= startYear; y--) list.push(y);
    return list;
  }, [currentYear, selectedYear]);

  const fetchHistory = useCallback(
    async (targetYear: number, targetMonth: number, targetPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const data: ExpensePageData = await getExpensesHistory({
          year: targetYear,
          month: targetMonth,
          page: targetPage,
          size: PAGE_SIZE,
        });
        setPageData({
          ...data,
          content: Array.isArray(data.content) ? data.content : [],
        });
      } catch (err) {
        console.error(err);
        setError(extractApiError(err, 'Unable to load expense history.'));
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const refreshBankAccounts = useCallback(() => {
    if (!currentUserId) return;
    getBankAccounts(currentUserId)
      .then((banks) => setBankAccounts(Array.isArray(banks) ? banks : []))
      .catch(console.error);
  }, [currentUserId]);

  useEffect(() => {
    fetchHistory(selectedYear, selectedMonth, page);
  }, [fetchHistory, selectedYear, selectedMonth, page]);

  useEffect(() => {
    if (!currentUserId) return;
    Promise.all([getCategories(), getUsers(), getBankAccounts(currentUserId)])
      .then(([cats, usr, banks]) => {
        setCategories(Array.isArray(cats) ? cats : []);
        setUsers(Array.isArray(usr) ? usr : []);
        setBankAccounts(Array.isArray(banks) ? banks : []);
      })
      .catch(console.error);
  }, [currentUserId]);

  const handleMonthChange = (month: number) => {
    setSelectedMonth(month);
    setPage(0);
    setExpandedId(null);
    setEditingId(null);
  };

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
    setPage(0);
    setExpandedId(null);
    setEditingId(null);
  };

  const handleResetToCurrentMonth = () => {
    setSelectedYear(currentYear);
    setSelectedMonth(currentMonth);
    setPage(0);
    setExpandedId(null);
    setEditingId(null);
  };

  const toggleExpand = (id: number) => {
    if (expandedId === id) {
      setExpandedId(null);
      setEditingId(null);
    } else {
      setExpandedId(id);
      setEditingId(null);
    }
  };

  const handleSaveEdit = async (expenseId: number, payload: ExpenseUpdatePayload) => {
    setSaving(true);
    try {
      await updateExpense(expenseId, payload);
      setEditingId(null);
      refreshBankAccounts();
      await fetchHistory(selectedYear, selectedMonth, page);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (expense: Expense) => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${expense.description}" (${formatMoney(expense.amount)})? This action cannot be undone.`
      )
    ) {
      return;
    }
    try {
      await deleteExpense(expense.id);
      if (expandedId === expense.id) setExpandedId(null);
      if (editingId === expense.id) setEditingId(null);
      refreshBankAccounts();

      // If we just deleted the last item on a page beyond the first, step back one page
      if (pageData.content.length === 1 && page > 0) {
        setPage(page - 1);
      } else {
        await fetchHistory(selectedYear, selectedMonth, page);
      }
    } catch (err) {
      alert(extractApiError(err, 'Error deleting expense'));
    }
  };

  const expenses = pageData.content;
  const isCurrentMonthSelected =
    selectedYear === currentYear && selectedMonth === currentMonth;
  const selectedMonthLabel =
    MONTHS.find((m) => m.value === selectedMonth)?.label || '';

  const rangeStart = pageData.totalElements === 0 ? 0 : page * pageData.size + 1;
  const rangeEnd = Math.min(pageData.totalElements, rangeStart + expenses.length - 1);
  const pageNumbers = buildPageNumbers(page, pageData.totalPages);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto animate-in fade-in duration-500">
      <header className="mb-5 sm:mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Expenses</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            {selectedMonthLabel} {selectedYear} ·{' '}
            <span className="text-slate-200 font-semibold">
              {pageData.totalElements}{' '}
              {pageData.totalElements === 1 ? 'record' : 'records'}
            </span>{' '}
            · Total{' '}
            <span className="text-emerald-400 font-bold">
              {formatMoney(Number(pageData.totalAmount || 0))}
            </span>
          </p>
        </div>

        {/* Single Unified Month & Year Filter */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {!isCurrentMonthSelected && (
            <button
              type="button"
              onClick={handleResetToCurrentMonth}
              className="text-xs font-bold px-3 py-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
            >
              This Month
            </button>
          )}
          <div className="inline-flex items-center bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 shadow-lg focus-within:ring-2 focus-within:ring-emerald-500/60 focus-within:border-emerald-500 transition-all">
            <Calendar size={16} className="text-emerald-400 mr-2 shrink-0" />
            <select
              aria-label="Filter by month"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
              className="bg-transparent text-white text-sm font-semibold pr-2 py-1 focus:outline-none cursor-pointer"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value} className="bg-slate-900 text-white">
                  {m.label}
                </option>
              ))}
            </select>
            <span className="h-4 w-px bg-slate-700 mx-1" />
            <select
              aria-label="Filter by year"
              value={selectedYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              className="bg-transparent text-white text-sm font-semibold pl-1 pr-1 py-1 focus:outline-none cursor-pointer"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y} className="bg-slate-900 text-white">
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {error && (
        <div className="mb-5 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {error}
          </span>
          <button
            type="button"
            onClick={() => fetchHistory(selectedYear, selectedMonth, page)}
            className="text-xs font-bold underline hover:text-rose-200"
          >
            Retry
          </button>
        </div>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : expenses.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
            No expenses recorded for {selectedMonthLabel} {selectedYear}.
          </div>
        ) : (
          expenses.map((expense) => {
            const balancePill = currentUserId
              ? getBalancePill(expense, currentUserId)
              : null;
            const isExpanded = expandedId === expense.id;
            const isEditing = editingId === expense.id;

            return (
              <div
                key={expense.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl transition-all"
              >
                <div
                  className="p-4 sm:p-6 cursor-pointer hover:bg-slate-800/50 flex flex-col md:flex-row justify-between md:items-center gap-3 md:gap-4 transition-colors"
                  onClick={() => toggleExpand(expense.id)}
                >
                  <div className="flex items-center space-x-4 min-w-0">
                    <div
                      className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center ${
                        expense.type === 'PERSONAL'
                          ? 'bg-cyan-500/20 text-cyan-400'
                          : 'bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      <Receipt size={24} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-lg truncate">{expense.description}</h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400 mt-1">
                        <span className="flex items-center">
                          <Calendar size={14} className="mr-1" /> {expense.date}
                        </span>
                        <span className="flex items-center">
                          <User size={14} className="mr-1" /> {expense.paidBy?.name || 'Unknown'}
                        </span>
                        <span className="flex items-center">
                          <Tag size={14} className="mr-1" /> {expense.category || 'Uncategorized'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between md:justify-end md:space-x-6 w-full md:w-auto shrink-0">
                    <div className="text-left md:text-right">
                      <p className="font-bold text-xl text-emerald-400">
                        {formatMoney(expense.amount)}
                      </p>
                      <div className="flex items-center md:justify-end gap-1.5 mt-1 flex-wrap">
                        <span
                          className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                            expense.type === 'PERSONAL'
                              ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/20'
                              : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/20'
                          }`}
                        >
                          {expense.type}
                        </span>
                        {balancePill && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${balancePill.className}`}
                          >
                            {balancePill.label}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-slate-500">
                      {isExpanded ? <ChevronUp /> : <ChevronDown />}
                    </div>
                  </div>
                </div>

                {/* Expanded Details / Edit Split */}
                {isExpanded && (
                  <div className="p-4 sm:p-6 bg-slate-800/30 border-t border-slate-800 animate-in slide-in-from-top-2">
                    <div className="flex justify-between items-center mb-4">
                      <h4 className="font-bold text-slate-300 uppercase tracking-wider text-sm">
                        {isEditing ? 'Edit Expense & Split Breakdown' : 'Expense Details'}
                      </h4>
                      {!isEditing && (expense.canEdit || expense.canDelete) && (
                        <div className="flex space-x-2">
                          {expense.canEdit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingId(expense.id);
                              }}
                              className="flex items-center text-xs font-bold text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 rounded-lg transition-colors border border-amber-500/20"
                            >
                              <Edit2 size={14} className="mr-1" /> Edit
                            </button>
                          )}
                          {expense.canDelete && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(expense);
                              }}
                              className="flex items-center text-xs font-bold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 rounded-lg transition-colors border border-rose-500/20"
                            >
                              <Trash2 size={14} className="mr-1" /> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-700/80">
                        <ExpenseEditForm
                          expense={expense}
                          users={users}
                          categories={categories}
                          bankAccounts={bankAccounts}
                          saving={saving}
                          onSave={(payload) => handleSaveEdit(expense.id, payload)}
                          onCancel={() => setEditingId(null)}
                        />
                      </div>
                    ) : (
                      <ExpenseDetailsView
                        expense={expense}
                        compact
                        onEditSplit={expense.canEdit ? () => setEditingId(expense.id) : undefined}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Bar */}
      {!loading && pageData.totalElements > 0 && (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl px-5 py-3.5 shadow-lg">
          <p className="text-sm text-slate-400">
            Showing{' '}
            <strong className="text-slate-200">
              {rangeStart}–{rangeEnd}
            </strong>{' '}
            of <strong className="text-slate-200">{pageData.totalElements}</strong>{' '}
            {pageData.totalElements === 1 ? 'expense' : 'expenses'}
          </p>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={!pageData.hasPrevious}
              onClick={() => {
                setExpandedId(null);
                setEditingId(null);
                setPage((p) => Math.max(0, p - 1));
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 border border-slate-700 transition-colors"
            >
              <ChevronLeft size={14} />
              Prev
            </button>

            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span key={`e-${idx}`} className="px-2 text-slate-500 text-xs">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setExpandedId(null);
                    setEditingId(null);
                    setPage(item);
                  }}
                  className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition-colors border ${
                    item === page
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800/70 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  {item + 1}
                </button>
              )
            )}

            <button
              type="button"
              disabled={!pageData.hasNext}
              onClick={() => {
                setExpandedId(null);
                setEditingId(null);
                setPage((p) => p + 1);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 border border-slate-700 transition-colors"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
