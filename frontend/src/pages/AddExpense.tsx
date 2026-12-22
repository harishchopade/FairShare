import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  getUsers,
  createExpense,
  getCategories,
  createCategory,
  createUser,
  getBankAccounts,
} from '../api';
import {
  Plus,
  Trash2,
  Receipt,
  Tags,
  Check,
  Building,
  ArrowLeft,
  AlertTriangle,
  AlertCircle,
  Lock,
  ShieldCheck,
  Clock,
  FileText,
} from 'lucide-react';
import { formatLocalDate } from '../utils/date';
import {
  LOW_BALANCE_THRESHOLD,
  extractApiError,
  formatMoney,
  roundMoney,
  splitEqually,
} from '../types/expense';
import type { AppUser, BankAccount, Category } from '../types/expense';
import { useAuth } from '../context/AuthContext';

const DATE_PARAM_REGEX = /^\d{4}-\d{2}-\d{2}$/;

interface ItemDraft {
  id: number;
  name: string;
  quantity: string;
  unitPrice: string;
  beneficiaries: number[];
}

export default function AddExpense() {
  const { user: currentUser } = useAuth();
  const currentUserId = currentUser?.id;

  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get('date');

  const [users, setUsers] = useState<AppUser[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Form State
  const [type, setType] = useState<'GROUP' | 'PERSONAL'>('GROUP');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() =>
    dateParam && DATE_PARAM_REGEX.test(dateParam)
      ? dateParam
      : formatLocalDate(new Date())
  );
  const [category, setCategory] = useState('');
  const [paidById, setPaidById] = useState<number | string>(currentUserId ?? '');
  const [bankAccountId, setBankAccountId] = useState<number | string>('');
  const [privateNote, setPrivateNote] = useState('');

  // Inline Creation State
  const [showNewUser, setShowNewUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Items State (with quantity & unit price — used for both GROUP and PERSONAL)
  const [personalMode, setPersonalMode] = useState<'ITEMS' | 'SIMPLE'>('ITEMS');
  const [items, setItems] = useState<ItemDraft[]>([
    {
      id: 1,
      name: '',
      quantity: '1',
      unitPrice: '',
      beneficiaries: currentUserId ? [currentUserId] : [],
    },
  ]);
  const [personalAmount, setPersonalAmount] = useState('');

  const fetchData = useCallback(async () => {
    if (!currentUserId) return;
    const [u, c, b] = await Promise.all([
      getUsers(),
      getCategories(),
      getBankAccounts(currentUserId),
    ]);
    setUsers(Array.isArray(u) ? u : []);
    setCategories(Array.isArray(c) ? c : []);
    setBankAccounts(Array.isArray(b) ? b : []);

    setPaidById((prev) => prev || currentUserId);
    if (Array.isArray(c) && c.length > 0) {
      setCategory((prev) => prev || c[0].name);
    }
    if (Array.isArray(b) && b.length > 0) {
      setBankAccountId((prev) => {
        if (prev) return prev;
        const def = b.find((x: BankAccount) => x.default);
        return def ? def.id : b[0].id;
      });
    }
  }, [currentUserId]);

  useEffect(() => {
    fetchData().catch(console.error);
  }, [fetchData]);

  useEffect(() => {
    if (dateParam && DATE_PARAM_REGEX.test(dateParam)) {
      setDate(dateParam);
    }
  }, [dateParam]);

  const handleCreateUser = async () => {
    if (!newUserName.trim() || !newUserEmail.trim()) return;
    try {
      const added: AppUser = await createUser({
        name: newUserName.trim(),
        email: newUserEmail.trim(),
      });
      setUsers((prev) => (prev.some((x) => x.id === added.id) ? prev : [...prev, added]));
      setPaidById(added.id);
      setShowNewUser(false);
      setNewUserName('');
      setNewUserEmail('');
    } catch (err) {
      setSubmitError(extractApiError(err, 'Error creating friend'));
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const cat = await createCategory({ name: newCategoryName.trim() });
      setCategories((prev) => [...prev, cat]);
      setCategory(cat.name);
      setShowNewCategory(false);
      setNewCategoryName('');
    } catch (err) {
      setSubmitError(extractApiError(err, 'Error creating category'));
    }
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now() + Math.floor(Math.random() * 1000),
        name: '',
        quantity: '1',
        unitPrice: '',
        beneficiaries: [],
      },
    ]);
  };

  const removeItem = (id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateItem = (id: number, field: keyof ItemDraft, value: string | number[]) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const toggleBeneficiary = (itemId: number, userId: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const has = item.beneficiaries.includes(userId);
        return {
          ...item,
          beneficiaries: has
            ? item.beneficiaries.filter((id) => id !== userId)
            : [...item.beneficiaries, userId],
        };
      })
    );
  };

  const selectAllBeneficiaries = (itemId: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, beneficiaries: users.map((u) => u.id) } : item
      )
    );
  };

  const getItemSubtotal = (item: ItemDraft): number => {
    const qty = Math.max(0, parseFloat(item.quantity) || 0);
    const unit = Math.max(0, parseFloat(item.unitPrice) || 0);
    return roundMoney(qty * unit);
  };

  const useItemized = type === 'GROUP' || personalMode === 'ITEMS';

  const expenseTotal = useItemized
    ? roundMoney(items.reduce((acc, item) => acc + getItemSubtotal(item), 0))
    : roundMoney(Math.max(0, parseFloat(personalAmount) || 0));

  const isCurrentUserPayer = currentUserId != null && Number(paidById) === currentUserId;
  const selectedAccount =
    isCurrentUserPayer && bankAccountId
      ? bankAccounts.find((b) => String(b.id) === String(bankAccountId)) || null
      : null;
  const selectedBalance = selectedAccount ? roundMoney(Number(selectedAccount.balance || 0)) : null;
  const projectedRemaining =
    selectedBalance !== null ? roundMoney(selectedBalance - expenseTotal) : null;
  const exceedsBalance = selectedBalance !== null && expenseTotal > selectedBalance;
  const willDropLow =
    selectedBalance !== null &&
    !exceedsBalance &&
    projectedRemaining !== null &&
    projectedRemaining < LOW_BALANCE_THRESHOLD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!description.trim()) {
      setSubmitError('Please enter a store or expense description.');
      return;
    }
    if (expenseTotal <= 0) {
      setSubmitError('Expense amount must be greater than 0₹.');
      return;
    }

    if (type === 'GROUP') {
      const hasMissingBeneficiary = items.some(
        (item) => getItemSubtotal(item) > 0 && item.beneficiaries.length === 0
      );
      if (hasMissingBeneficiary) {
        setSubmitError('Please select at least one roommate beneficiary for each priced item.');
        return;
      }
    }

    if (selectedAccount && exceedsBalance && selectedBalance !== null) {
      const shortBy = roundMoney(expenseTotal - selectedBalance);
      setSubmitError(
        `Insufficient balance in ${selectedAccount.name}. Available: ${formatMoney(selectedBalance)}, Expense: ${formatMoney(expenseTotal)} (short by ${formatMoney(shortBy)}).`
      );
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        description: description.trim(),
        date,
        category,
        type,
        paidById: Number(paidById),
        privateNote: privateNote.trim() || null,
      };

      if (isCurrentUserPayer && bankAccountId) {
        payload.bankAccountId = Number(bankAccountId);
      }

      if (type === 'PERSONAL') {
        payload.amount = expenseTotal;
        payload.shares = [];
        payload.items =
          personalMode === 'ITEMS'
            ? items
                .filter((item) => item.name.trim())
                .map((item) => {
                  const qty = roundMoney(Math.max(0.01, parseFloat(item.quantity) || 1));
                  const unit = roundMoney(Math.max(0, parseFloat(item.unitPrice) || 0));
                  return {
                    name: item.name.trim(),
                    quantity: qty,
                    unitPrice: unit,
                    totalPrice: roundMoney(qty * unit),
                    beneficiaryIds: paidById ? [Number(paidById)] : [],
                  };
                })
            : [];
      } else {
        const sharesPaiseMap: Record<number, number> = {};
        const itemPayloads = items.map((item) => {
          const qty = roundMoney(Math.max(0.01, parseFloat(item.quantity) || 1));
          const unit = roundMoney(Math.max(0, parseFloat(item.unitPrice) || 0));
          const subtotal = roundMoney(qty * unit);
          if (item.beneficiaries.length > 0 && subtotal > 0) {
            const perPerson = splitEqually(subtotal, item.beneficiaries.length);
            item.beneficiaries.forEach((uid, i) => {
              sharesPaiseMap[uid] =
                (sharesPaiseMap[uid] || 0) + Math.round(perPerson[i] * 100);
            });
          }
          return {
            name: item.name.trim(),
            quantity: qty,
            unitPrice: unit,
            totalPrice: subtotal,
            beneficiaryIds: item.beneficiaries,
          };
        });

        payload.amount = expenseTotal;
        payload.items = itemPayloads;
        payload.shares = Object.entries(sharesPaiseMap).map(([uid, paise]) => ({
          userId: Number(uid),
          amountOwed: roundMoney(paise / 100),
        }));
      }

      await createExpense(payload);
      if (currentUserId) {
        getBankAccounts(currentUserId).then(setBankAccounts).catch(console.error);
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3500);
      setDescription('');
      setPrivateNote('');
      setItems([
        {
          id: Date.now(),
          name: '',
          quantity: '1',
          unitPrice: '',
          beneficiaries: currentUserId ? [currentUserId] : [],
        },
      ]);
      setPersonalAmount('');
    } catch (error) {
      console.error(error);
      setSubmitError(extractApiError(error, 'Error adding expense'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto animate-in fade-in duration-500">
      <header className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Add Expense
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Record itemized purchases transparently — private payment details stay strictly yours
          </p>
        </div>
        {dateParam && DATE_PARAM_REGEX.test(dateParam) && (
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-emerald-400 bg-slate-900 border border-slate-800 hover:border-emerald-500/30 px-3.5 py-2 rounded-xl transition-colors w-fit"
          >
            <ArrowLeft size={16} />
            Back to Calendar
          </Link>
        )}
      </header>

      {success && (
        <div className="bg-emerald-500/20 text-emerald-400 p-4 rounded-xl mb-6 border border-emerald-500/30 flex items-center justify-between gap-3">
          <span className="font-bold">Expense recorded successfully!</span>
          <Link to="/" className="text-sm font-semibold underline hover:text-emerald-300">
            View on Calendar
          </Link>
        </div>
      )}

      {submitError && (
        <div className="bg-rose-500/15 text-rose-300 p-4 rounded-xl mb-6 border border-rose-500/30 flex items-start gap-2.5">
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-400" />
          <span className="font-medium text-sm">{submitError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
        {/* Basic Public Details */}
        <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-4 sm:p-6 shadow-xl">
          <h2 className="text-lg sm:text-xl font-bold mb-5 sm:mb-6 flex items-center">
            <Receipt className="mr-2 text-cyan-400" size={20} /> Basic Details
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Expense Type</label>
              <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700/80">
                <button
                  type="button"
                  onClick={() => setType('GROUP')}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    type === 'GROUP'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Group / Shared
                </button>
                <button
                  type="button"
                  onClick={() => setType('PERSONAL')}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    type === 'PERSONAL'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Personal
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Paid By</label>
              {showNewUser ? (
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="text"
                    placeholder="Name"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    className="flex-1 min-w-[110px] bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-cyan-500 outline-none"
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    className="flex-1 min-w-[130px] bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-cyan-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateUser}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white p-2 rounded-lg transition-colors shrink-0"
                  >
                    <Check size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewUser(false)}
                    className="bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-2 rounded-lg transition-colors shrink-0"
                  >
                    X
                  </button>
                </div>
              ) : (
                <select
                  value={paidById}
                  onChange={(e) => {
                    if (e.target.value === 'NEW') setShowNewUser(true);
                    else setPaidById(e.target.value);
                  }}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  required
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {u.id === currentUserId
                        ? ' (You)'
                        : u.isAuthorizedUser
                        ? ' ✓'
                        : ' (Manual)'}
                    </option>
                  ))}
                  <option value="NEW" className="font-bold text-cyan-400">
                    + Add New Friend
                  </option>
                </select>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-400 mb-2">
                Store / Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. D-Mart Monthly Groceries"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Category</label>
              <div className="relative">
                {showNewCategory ? (
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      placeholder="New Category"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 focus:ring-2 focus:ring-cyan-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCreateCategory}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white p-2 rounded-lg transition-colors"
                    >
                      <Check size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewCategory(false)}
                      className="bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-2 rounded-lg transition-colors"
                    >
                      X
                    </button>
                  </div>
                ) : (
                  <>
                    <Tags className="absolute left-3 top-3 text-slate-500" size={18} />
                    <select
                      value={category}
                      onChange={(e) => {
                        if (e.target.value === 'NEW') setShowNewCategory(true);
                        else setCategory(e.target.value);
                      }}
                      className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                      <option value="NEW" className="font-bold text-cyan-400">
                        + Add New Category
                      </option>
                    </select>
                  </>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                required
              />
            </div>
          </div>
        </div>

        {/* Itemized Products / Amount Section */}
        <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-4 sm:p-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg sm:text-xl font-bold">
                {useItemized ? 'Itemized Products' : 'Amount'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {type === 'GROUP'
                  ? 'Every participating roommate will see these items, quantities, prices, and splits'
                  : useItemized
                  ? 'Record every item you bought with its quantity and unit price'
                  : 'Enter a single total amount or switch to Itemized to list products'}
              </p>
            </div>

            {type === 'PERSONAL' && (
              <div className="inline-flex bg-slate-800 p-1 rounded-xl border border-slate-700 w-fit">
                <button
                  type="button"
                  onClick={() => setPersonalMode('ITEMS')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    personalMode === 'ITEMS'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Itemized
                </button>
                <button
                  type="button"
                  onClick={() => setPersonalMode('SIMPLE')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    personalMode === 'SIMPLE'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Single Amount
                </button>
              </div>
            )}
          </div>

          {useItemized ? (
            <>
              <div className="space-y-4">
                {items.map((item) => {
                  const subtotal = getItemSubtotal(item);
                  const perPerson =
                    item.beneficiaries.length > 0
                      ? roundMoney(subtotal / item.beneficiaries.length)
                      : 0;

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                            Product / Item
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Amul Milk 1L"
                            value={item.name}
                            onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            required
                          />
                        </div>

                        <div className="grid grid-cols-2 sm:contents gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                              Qty
                            </label>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={item.quantity}
                              onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                              className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              required
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">
                              Unit Price (₹)
                            </label>
                            <div className="relative">
                              <span className="absolute left-3 top-2 text-slate-500 text-sm">₹</span>
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                placeholder="0.00"
                                value={item.unitPrice}
                                onChange={(e) => updateItem(item.id, 'unitPrice', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg pl-7 pr-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                required
                              />
                            </div>
                          </div>
                        </div>

                        <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                          <div className="sm:text-right">
                            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                              Subtotal
                            </p>
                            <p className="text-sm font-extrabold text-emerald-400 tabular-nums">
                              {formatMoney(subtotal)}
                            </p>
                          </div>
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label="Remove item"
                              className="p-2 text-slate-500 hover:text-rose-400 transition-colors bg-slate-900 rounded-lg border border-slate-700 shrink-0"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>

                      {type === 'GROUP' && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-700/40">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="text-xs text-slate-400 mr-1">Shared by:</span>
                            {users.map((u) => {
                              const selected = item.beneficiaries.includes(u.id);
                              return (
                                <button
                                  type="button"
                                  key={u.id}
                                  onClick={() => toggleBeneficiary(item.id, u.id)}
                                  className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-bold transition-colors border ${
                                    selected
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:border-slate-500'
                                  }`}
                                >
                                  <span>{u.name.split(' ')[0]}</span>
                                  {u.id === currentUserId ? (
                                    <span className="text-[9px] opacity-75">(You)</span>
                                  ) : u.isAuthorizedUser ? (
                                    <ShieldCheck size={11} className="text-emerald-400" />
                                  ) : (
                                    <Clock size={11} className="text-amber-400" />
                                  )}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => selectAllBeneficiaries(item.id)}
                              className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 ml-1"
                            >
                              All
                            </button>
                          </div>

                          {item.beneficiaries.length > 0 && subtotal > 0 && (
                            <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                              {formatMoney(perPerson)} / person
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                <button
                  type="button"
                  onClick={addItem}
                  className="flex items-center justify-center text-sm font-bold text-emerald-400 hover:text-emerald-300 transition-colors px-4 py-2 bg-emerald-500/10 rounded-xl border border-emerald-500/25 w-full sm:w-auto"
                >
                  <Plus size={16} className="mr-1" /> Add Another Item
                </button>

                <div className="text-right">
                  <span className="text-slate-400 mr-2 text-sm">Total Bill:</span>
                  <span className="text-2xl font-extrabold tracking-tight text-emerald-400 tabular-nums">
                    {formatMoney(expenseTotal)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="relative max-w-xs">
              <span className="absolute left-4 top-3.5 text-slate-500 text-xl font-bold">₹</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={personalAmount}
                onChange={(e) => setPersonalAmount(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-4 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-mono text-2xl font-bold"
                required
              />
            </div>
          )}
        </div>

        {/* Private Information Section (Strictly private to payer/creator) */}
        <div className="bg-amber-500/5 border border-amber-500/25 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-amber-300 flex items-center gap-2">
              <Lock size={18} className="text-amber-400" />
              Private Details
            </h2>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25 w-fit">
              Only visible to you / payer — never shown to roommates
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {isCurrentUserPayer && (
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Bank Account Used
                </label>
                <div className="relative">
                  <Building className="absolute left-3 top-3 text-slate-500" size={18} />
                  <select
                    value={bankAccountId}
                    onChange={(e) => {
                      setBankAccountId(e.target.value);
                      setSubmitError(null);
                    }}
                    className={`w-full bg-slate-900 border text-white rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 ${
                      exceedsBalance
                        ? 'border-rose-500 focus:ring-rose-500'
                        : willDropLow
                        ? 'border-amber-500/70 focus:ring-amber-500'
                        : 'border-slate-700 focus:ring-amber-400'
                    }`}
                  >
                    <option value="">Cash / Do not link bank</option>
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} {b.default ? '(Default)' : ''} —{' '}
                        {formatMoney(Number(b.balance || 0))}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedAccount && selectedBalance !== null && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                      <span>
                        Available:{' '}
                        <strong className="text-slate-200 tabular-nums">
                          {formatMoney(selectedBalance)}
                        </strong>
                      </span>
                      {expenseTotal > 0 && projectedRemaining !== null && (
                        <span>
                          After expense:{' '}
                          <strong
                            className={`tabular-nums ${
                              exceedsBalance
                                ? 'text-rose-400'
                                : projectedRemaining < LOW_BALANCE_THRESHOLD
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {formatMoney(projectedRemaining)}
                          </strong>
                        </span>
                      )}
                    </div>

                    {exceedsBalance && (
                      <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 font-medium">
                        <AlertCircle size={14} className="shrink-0 mt-0.5 text-rose-400" />
                        <span>
                          Expense ({formatMoney(expenseTotal)}) exceeds available balance in{' '}
                          <strong>{selectedAccount.name}</strong> ({formatMoney(selectedBalance)}).
                          Short by <strong>{formatMoney(expenseTotal - selectedBalance)}</strong>.
                        </span>
                      </div>
                    )}

                    {!exceedsBalance && willDropLow && projectedRemaining !== null && (
                      <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2 font-medium">
                        <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-400" />
                        <span>
                          Low balance warning: <strong>{selectedAccount.name}</strong> will drop
                          below {formatMoney(LOW_BALANCE_THRESHOLD)} (remaining:{' '}
                          <strong>{formatMoney(projectedRemaining)}</strong>).
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className={isCurrentUserPayer ? '' : 'md:col-span-2'}>
              <label className="block text-sm font-medium text-slate-300 mb-2 flex items-center gap-1.5">
                <FileText size={14} className="text-amber-400" />
                Private Note (Optional)
              </label>
              <textarea
                rows={2}
                value={privateNote}
                onChange={(e) => setPrivateNote(e.target.value)}
                placeholder="e.g. Paid via UPI ref #4321, cashback received..."
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={loading || exceedsBalance}
            className="px-8 py-4 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 rounded-xl font-extrabold shadow-lg shadow-emerald-500/20 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-base sm:text-lg w-full md:w-auto"
          >
            {loading ? 'Saving...' : 'Save Expense'}
          </button>
        </div>
      </form>
    </div>
  );
}
