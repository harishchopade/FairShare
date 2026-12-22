import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Plus,
  Receipt,
  User,
  Tag,
  Edit2,
  Trash2,
  X,
  Eye,
  AlertCircle,
} from 'lucide-react';
import {
  getExpenses,
  getCategories,
  getUsers,
  getBankAccounts,
  updateExpense,
  deleteExpense,
} from '../api';
import { formatLocalDate, parseLocalDate } from '../utils/date';
import {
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
import ExpenseDetailsView from './ExpenseDetailsView';
import ExpenseEditForm from './ExpenseEditForm';
import { useAuth } from '../context/AuthContext';

interface ExpenseCalendarProps {
  onExpensesChange?: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatReadableDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatShortDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

function formatCompactAmount(amount: number): string {
  if (amount >= 100000) return `${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`;
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(0);
}

function getGroupBalanceHint(
  expense: Expense,
  currentUserId: number
): { text: string; className: string } | null {
  if (expense.type !== 'GROUP') return null;
  const shares = expense.shares || [];
  if (shares.length === 0) {
    return { text: 'No split set', className: 'text-amber-400' };
  }
  const iPaid = expense.paidBy?.id === currentUserId;
  if (iPaid) {
    const othersOwe = roundMoney(
      shares
        .filter((s) => (s.user?.id ?? s.userId) !== currentUserId)
        .reduce((sum, s) => sum + Number(s.amountOwed || 0), 0)
    );
    if (othersOwe > 0) {
      return { text: `Get back ${formatMoney(othersOwe)}`, className: 'text-emerald-400' };
    }
    return { text: `${shares.length} in split`, className: 'text-slate-400' };
  }
  const myShare = roundMoney(
    shares
      .filter((s) => (s.user?.id ?? s.userId) === currentUserId)
      .reduce((sum, s) => sum + Number(s.amountOwed || 0), 0)
  );
  if (myShare > 0) {
    return { text: `You owe ${formatMoney(myShare)}`, className: 'text-rose-400' };
  }
  return { text: `Split (${shares.length})`, className: 'text-slate-400' };
}

export default function ExpenseCalendar({ onExpensesChange }: ExpenseCalendarProps) {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const currentUserId = currentUser?.id;

  const [todayKey, setTodayKey] = useState(() => formatLocalDate(new Date()));
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState(() => formatLocalDate(new Date()));

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state for viewing / editing / deleting a selected expense
  const [activeExpense, setActiveExpense] = useState<Expense | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async () => {
    if (!currentUserId) return;
    setError(null);
    try {
      const [expData, catData, userData, bankData] = await Promise.all([
        getExpenses(),
        getCategories(),
        getUsers(),
        getBankAccounts(currentUserId),
      ]);
      setExpenses(Array.isArray(expData) ? expData : []);
      setCategories(Array.isArray(catData) ? catData : []);
      setUsers(Array.isArray(userData) ? userData : []);
      setBankAccounts(Array.isArray(bankData) ? bankData : []);
    } catch (err) {
      console.error(err);
      setError('Unable to load expenses for the calendar.');
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Close modal on Escape key
  useEffect(() => {
    if (!activeExpense) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveExpense(null);
        setIsEditing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeExpense]);

  // Group expenses by YYYY-MM-DD key
  const expensesByDate = useMemo(() => {
    const map: Record<string, Expense[]> = {};
    for (const exp of expenses) {
      const key = String(exp.date).slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(exp);
    }
    return map;
  }, [expenses]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthStats = useMemo(() => {
    let count = 0;
    let total = 0;
    let activeDays = 0;
    for (const [dateKey, list] of Object.entries(expensesByDate)) {
      if (dateKey.startsWith(monthPrefix)) {
        activeDays += 1;
        count += list.length;
        total += list.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      }
    }
    return { count, total, activeDays };
  }, [expensesByDate, monthPrefix]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      dateKey: string;
      day: number;
      inCurrentMonth: boolean;
      dateObj: Date;
    }> = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const dateObj = new Date(viewYear, viewMonth - 1, day);
      cells.push({
        dateKey: formatLocalDate(dateObj),
        day,
        inCurrentMonth: false,
        dateObj,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(viewYear, viewMonth, day);
      cells.push({
        dateKey: formatLocalDate(dateObj),
        day,
        inCurrentMonth: true,
        dateObj,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const trailingCount = 7 - remainder;
      for (let day = 1; day <= trailingCount; day++) {
        const dateObj = new Date(viewYear, viewMonth + 1, day);
        cells.push({
          dateKey: formatLocalDate(dateObj),
          day,
          inCurrentMonth: false,
          dateObj,
        });
      }
    }

    return cells;
  }, [viewYear, viewMonth]);

  const selectedExpenses = useMemo(
    () => expensesByDate[selectedDate] || [],
    [expensesByDate, selectedDate]
  );

  const selectedDayTotal = useMemo(
    () => selectedExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [selectedExpenses]
  );

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToToday = () => {
    const now = new Date();
    const key = formatLocalDate(now);
    setTodayKey(key);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(key);
  };

  const handleSelectCell = (dateKey: string, dateObj: Date, inCurrentMonth: boolean) => {
    setSelectedDate(dateKey);
    if (!inCurrentMonth) {
      setViewYear(dateObj.getFullYear());
      setViewMonth(dateObj.getMonth());
    }
  };

  const handleAddForSelectedDate = () => {
    navigate(`/add?date=${encodeURIComponent(selectedDate)}`);
  };

  const openExpenseModal = (expense: Expense, startInEditMode = false) => {
    setActiveExpense(expense);
    setIsEditing(startInEditMode);
  };

  const closeModal = () => {
    setActiveExpense(null);
    setIsEditing(false);
  };

  const handleSaveEdit = async (payload: ExpenseUpdatePayload) => {
    if (!activeExpense) return;
    setSaving(true);
    try {
      const updated = await updateExpense(activeExpense.id, payload);
      await fetchData();
      onExpensesChange?.();

      const newDateKey = String(updated?.date || payload.date).slice(0, 10);
      const parsedNewDate = parseLocalDate(newDateKey);
      setSelectedDate(newDateKey);
      setViewYear(parsedNewDate.getFullYear());
      setViewMonth(parsedNewDate.getMonth());

      if (updated) {
        setActiveExpense(updated);
      }
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (expense: Expense) => {
    if (
      !window.confirm(
        `Delete "${expense.description}" (${formatMoney(expense.amount)})? This action cannot be undone.`
      )
    ) {
      return;
    }

    setDeleting(true);
    try {
      await deleteExpense(expense.id);
      await fetchData();
      onExpensesChange?.();
      if (activeExpense?.id === expense.id) {
        closeModal();
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting expense');
    } finally {
      setDeleting(false);
    }
  };

  const isViewingCurrentMonth =
    viewYear === Number(todayKey.slice(0, 4)) &&
    viewMonth === Number(todayKey.slice(5, 7)) - 1;

  return (
    <section className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden">
      {/* Top Bar */}
      <div className="p-4 sm:p-6 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <CalendarIcon size={22} />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Expense Calendar</h2>
            <p className="text-slate-400 text-sm">
              Select any date to view, manage, or add daily expenses
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <div className="text-xs font-medium text-slate-400 bg-slate-800/80 border border-slate-700/80 px-3 py-1.5 rounded-lg">
            <span className="text-slate-200 font-bold">{monthStats.count}</span>{' '}
            {monthStats.count === 1 ? 'expense' : 'expenses'} ·{' '}
            <span className="text-emerald-400 font-bold">
              {formatMoney(monthStats.total)}
            </span>
          </div>
          {(!isViewingCurrentMonth || selectedDate !== todayKey) && (
            <button
              type="button"
              onClick={handleGoToToday}
              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} />
            {error}
          </span>
          <button
            type="button"
            onClick={fetchData}
            className="text-xs font-bold underline hover:text-rose-200"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="lg:col-span-7 p-3.5 sm:p-6 lg:border-r border-b lg:border-b-0 border-slate-800/80">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/80 transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            <h3 className="text-lg font-bold tracking-tight text-white">{monthLabel}</h3>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/80 transition-colors"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 py-1"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {calendarCells.map((cell) => {
              const dayExpenses = expensesByDate[cell.dateKey] || [];
              const hasExpenses = dayExpenses.length > 0;
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDate;
              const dayTotal = hasExpenses
                ? dayExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0)
                : 0;
              const hasGroup = dayExpenses.some((e) => e.type === 'GROUP');
              const hasPersonal = dayExpenses.some((e) => e.type === 'PERSONAL');

              let cellClasses =
                'relative h-12 sm:h-16 md:h-[72px] rounded-lg sm:rounded-xl border p-1 sm:p-1.5 flex flex-col items-start justify-between text-left transition-all cursor-pointer select-none ';

              if (!cell.inCurrentMonth) {
                cellClasses += 'opacity-40 hover:opacity-80 ';
              }

              if (isSelected) {
                cellClasses +=
                  'bg-emerald-500/20 border-emerald-400 shadow-lg shadow-emerald-500/10 text-white ';
              } else if (hasExpenses) {
                cellClasses +=
                  'bg-slate-800/80 border-emerald-500/35 hover:border-emerald-400/60 hover:bg-slate-800 text-slate-100 ';
              } else {
                cellClasses +=
                  'bg-slate-800/25 border-slate-800 hover:bg-slate-800/60 hover:border-slate-700 text-slate-300 ';
              }

              if (isToday) {
                cellClasses += 'ring-2 ring-amber-400/80 ring-offset-1 ring-offset-slate-900 ';
              }

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() =>
                    handleSelectCell(cell.dateKey, cell.dateObj, cell.inCurrentMonth)
                  }
                  aria-label={`${formatReadableDate(cell.dateKey)}${
                    hasExpenses
                      ? `, ${dayExpenses.length} expense${dayExpenses.length > 1 ? 's' : ''}, ${dayTotal.toFixed(2)} rupees`
                      : ''
                  }`}
                  className={cellClasses}
                >
                  <div className="w-full flex items-center justify-between">
                    <span
                      className={`text-xs sm:text-sm font-bold leading-none ${
                        isToday
                          ? 'text-amber-300'
                          : isSelected
                          ? 'text-emerald-300'
                          : ''
                      }`}
                    >
                      {cell.day}
                    </span>
                    {hasExpenses && (
                      <div className="flex items-center space-x-1">
                        {hasGroup && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-red-400"
                            title="Group expense"
                          />
                        )}
                        {hasPersonal && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-cyan-400"
                            title="Personal expense"
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {hasExpenses && (
                    <div className="w-full flex items-end justify-between gap-1">
                      <span className="hidden sm:inline text-[10px] font-bold text-emerald-400 truncate leading-none">
                        {formatCompactAmount(dayTotal)}₹
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 leading-none ml-auto">
                        {dayExpenses.length}
                      </span>
                    </div>
                  )}

                  {!hasExpenses && isToday && (
                    <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400/90 leading-none">
                      Today
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm ring-2 ring-amber-400/80 bg-slate-800" />
              Today
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-500/20 border border-emerald-400" />
              Selected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-400" />
              Group Expense
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              Personal Expense
            </span>
          </div>
        </div>

        {/* Selected Date Details Panel */}
        <div className="lg:col-span-5 p-4 sm:p-6 bg-slate-900/40 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-white leading-tight">
                  {formatReadableDate(selectedDate)}
                </h3>
                {selectedDate === todayKey && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                    Today
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-400 mt-1">
                {selectedExpenses.length === 0
                  ? 'No expenses recorded'
                  : `${selectedExpenses.length} ${
                      selectedExpenses.length === 1 ? 'expense' : 'expenses'
                    } · Total `}
                {selectedExpenses.length > 0 && (
                  <span className="text-emerald-400 font-bold">
                    {formatMoney(selectedDayTotal)}
                  </span>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddForSelectedDate}
              className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white text-sm font-bold shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
            >
              <Plus size={16} />
              <span>Add</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[420px] pr-1 space-y-3">
            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-20 rounded-xl bg-slate-800/50 border border-slate-800 animate-pulse"
                  />
                ))}
              </div>
            ) : selectedExpenses.length === 0 ? (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-dashed border-slate-700/80 bg-slate-800/20">
                <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-500 mb-3">
                  <Receipt size={22} />
                </div>
                <p className="font-semibold text-slate-200">
                  No expenses on {formatShortDate(selectedDate)}
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-[240px]">
                  Record a shared or personal expense with this date prefilled automatically.
                </p>
                <button
                  type="button"
                  onClick={handleAddForSelectedDate}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-sm font-bold transition-colors"
                >
                  <Plus size={16} />
                  Add Expense for {formatShortDate(selectedDate)}
                </button>
              </div>
            ) : (
              selectedExpenses.map((expense) => {
                const balanceHint = currentUserId
                  ? getGroupBalanceHint(expense, currentUserId)
                  : null;
                return (
                  <div
                    key={expense.id}
                    onClick={() => openExpenseModal(expense, false)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openExpenseModal(expense, false);
                      }
                    }}
                    className="group p-4 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 hover:border-emerald-500/40 transition-all cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start space-x-3 min-w-0">
                        <div
                          className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
                            expense.type === 'PERSONAL'
                              ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/20'
                              : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                          }`}
                        >
                          <Receipt size={18} />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-100 truncate group-hover:text-white">
                            {expense.description}
                          </h4>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                            <span className="inline-flex items-center gap-1">
                              <Tag size={12} />
                              {expense.category || 'Uncategorized'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <User size={12} />
                              {expense.paidBy?.name || 'Unknown'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-extrabold text-emerald-400 text-base">
                          {formatMoney(expense.amount)}
                        </p>
                        <span
                          className={`inline-block mt-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                            expense.type === 'PERSONAL'
                              ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/25'
                              : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                          }`}
                        >
                          {expense.type}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-700/50 flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-slate-500 group-hover:text-emerald-400 inline-flex items-center gap-1 transition-colors font-medium shrink-0">
                          <Eye size={13} />
                          Details
                        </span>
                        {balanceHint && (
                          <span className={`font-bold truncate ${balanceHint.className}`}>
                            • {balanceHint.text}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {expense.canEdit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openExpenseModal(expense, true);
                            }}
                            className="p-1.5 rounded-lg text-amber-400 hover:bg-amber-500/15 transition-colors"
                            title="Edit expense & split"
                            aria-label={`Edit ${expense.description}`}
                          >
                            <Edit2 size={13} />
                          </button>
                        )}
                        {expense.canDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(expense);
                            }}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 transition-colors"
                            title="Delete expense"
                            aria-label={`Delete ${expense.description}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Expense Details / Edit Modal */}
      {activeExpense && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={closeModal}
        >
          <div
            className={`w-full ${
              isEditing ? 'max-w-2xl' : 'max-w-xl'
            } max-h-[92dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden transition-all`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${
                    activeExpense.type === 'PERSONAL'
                      ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}
                >
                  <Receipt size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl font-bold text-white truncate">
                    {isEditing ? 'Edit Expense & Split' : activeExpense.description}
                  </h3>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="font-extrabold text-emerald-400 text-lg">
                      {formatMoney(activeExpense.amount)}
                    </span>
                    <span
                      className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                        activeExpense.type === 'PERSONAL'
                          ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/25'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/25'
                      }`}
                    >
                      {activeExpense.type}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close details"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
              {isEditing ? (
                <ExpenseEditForm
                  expense={activeExpense}
                  users={users}
                  categories={categories}
                  bankAccounts={bankAccounts}
                  saving={saving}
                  onSave={handleSaveEdit}
                  onCancel={() => setIsEditing(false)}
                />
              ) : (
                <>
                  <ExpenseDetailsView
                    expense={activeExpense}
                    onEditSplit={activeExpense.canEdit ? () => setIsEditing(true) : undefined}
                  />

                  {(activeExpense.canEdit || activeExpense.canDelete) && (
                    <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                      {activeExpense.canEdit && (
                        <button
                          type="button"
                          onClick={() => setIsEditing(true)}
                          className="flex items-center gap-1.5 text-sm font-bold text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-2 rounded-lg transition-colors border border-amber-500/20"
                        >
                          <Edit2 size={15} />
                          Edit Expense
                        </button>
                      )}
                      {activeExpense.canDelete && (
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => handleDelete(activeExpense)}
                          className="flex items-center gap-1.5 text-sm font-bold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 px-4 py-2 rounded-lg transition-colors border border-rose-500/20"
                        >
                          <Trash2 size={15} />
                          {deleting ? 'Deleting...' : 'Delete'}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
