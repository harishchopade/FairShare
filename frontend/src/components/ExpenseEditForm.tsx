import { useState, useMemo } from 'react';
import {
  CheckCircle,
  X,
  Users,
  Equal,
  Sliders,
  AlertCircle,
  AlertTriangle,
  Building,
  Check,
  Wand2,
  Lock,
  ShoppingBag,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  LOW_BALANCE_THRESHOLD,
  extractApiError,
  formatMoney,
  getInitials,
  getSharePalette,
  roundMoney,
  splitEqually,
} from '../types/expense';
import type {
  AppUser,
  BankAccount,
  Category,
  Expense,
  ExpenseUpdatePayload,
} from '../types/expense';
import { useAuth } from '../context/AuthContext';

interface ExpenseEditFormProps {
  expense: Expense;
  users: AppUser[];
  categories: Category[];
  bankAccounts: BankAccount[];
  onSave: (payload: ExpenseUpdatePayload) => Promise<void>;
  onCancel: () => void;
  saving?: boolean;
}

interface EditableItem {
  id: number;
  name: string;
  quantity: string;
  unitPrice: string;
  beneficiaryIds: number[];
}

export default function ExpenseEditForm({
  expense,
  users,
  categories,
  bankAccounts,
  onSave,
  onCancel,
  saving = false,
}: ExpenseEditFormProps) {
  const { user: currentUser } = useAuth();
  const currentUserId = currentUser?.id ?? 0;

  const allUsers = useMemo(() => {
    const map = new Map<number, AppUser>();
    for (const u of users) map.set(u.id, u);
    if (expense.paidBy?.id != null && !map.has(expense.paidBy.id)) {
      map.set(expense.paidBy.id, expense.paidBy);
    }
    for (const s of expense.shares || []) {
      const uid = s.user?.id ?? s.userId;
      if (uid != null && !map.has(uid)) {
        map.set(uid, s.user || { id: uid, name: `User ${uid}` });
      }
    }
    for (const item of expense.items || []) {
      for (const b of item.beneficiaries || []) {
        if (!map.has(b.id)) map.set(b.id, b);
      }
    }
    return Array.from(map.values());
  }, [users, expense]);

  const initialShares = expense.shares || [];
  const initialItems = expense.items || [];
  const initialSelectedIds = initialShares
    .map((s) => s.user?.id ?? s.userId)
    .filter((id): id is number => id != null);

  const initialCustomMap: Record<number, string> = {};
  for (const s of initialShares) {
    const uid = s.user?.id ?? s.userId;
    if (uid != null) {
      initialCustomMap[uid] = String(roundMoney(s.amountOwed));
    }
  }

  const [description, setDescription] = useState(expense.description);
  const [date, setDate] = useState(String(expense.date).slice(0, 10));
  const [category, setCategory] = useState(expense.category || '');
  const [type, setType] = useState<'PERSONAL' | 'GROUP'>(expense.type);
  const [amountInput, setAmountInput] = useState(String(roundMoney(expense.amount)));
  const [paidById, setPaidById] = useState<number>(expense.paidBy?.id ?? currentUserId);
  const [bankAccountId, setBankAccountId] = useState<string>(() => {
    if (expense.bankAccount?.id != null) return String(expense.bankAccount.id);
    return '';
  });
  const [privateNote, setPrivateNote] = useState(expense.privateNote || '');

  const [splitMode, setSplitMode] = useState<'ITEMS' | 'EQUAL' | 'CUSTOM'>(() => {
    if (initialItems.length > 0) return 'ITEMS';
    if (initialShares.length === 0) return 'EQUAL';
    const expected = splitEqually(expense.amount, initialShares.length);
    const allMatch = initialShares.every(
      (s, i) => Math.abs(roundMoney(s.amountOwed) - expected[i]) <= 0.01
    );
    return allMatch ? 'EQUAL' : 'CUSTOM';
  });

  const [editableItems, setEditableItems] = useState<EditableItem[]>(() =>
    initialItems.length > 0
      ? initialItems.map((item, idx) => ({
          id: item.id ?? Date.now() + idx,
          name: item.name,
          quantity: String(item.quantity ?? 1),
          unitPrice: String(roundMoney(item.unitPrice)),
          beneficiaryIds: (item.beneficiaries || []).map((b) => b.id),
        }))
      : [
          {
            id: Date.now(),
            name: '',
            quantity: '1',
            unitPrice: String(roundMoney(expense.amount)),
            beneficiaryIds: initialSelectedIds.length > 0 ? initialSelectedIds : [currentUserId],
          },
        ]
  );

  const [selectedUserIds, setSelectedUserIds] = useState<number[]>(initialSelectedIds);
  const [customAmounts, setCustomAmounts] = useState<Record<number, string>>(initialCustomMap);
  const [error, setError] = useState<string | null>(null);

  const getItemSubtotal = (item: EditableItem): number => {
    const qty = Math.max(0, parseFloat(item.quantity) || 0);
    const unit = Math.max(0, parseFloat(item.unitPrice) || 0);
    return roundMoney(qty * unit);
  };

  const [personalItemized, setPersonalItemized] = useState<boolean>(
    expense.type === 'PERSONAL' && initialItems.length > 0
  );

  // Total amount is derived from items when in ITEMS mode (group) or personalItemized (personal)
  const useItemized =
    (type === 'GROUP' && splitMode === 'ITEMS') ||
    (type === 'PERSONAL' && personalItemized);

  const totalAmount = useMemo(() => {
    if (useItemized) {
      return roundMoney(editableItems.reduce((sum, i) => sum + getItemSubtotal(i), 0));
    }
    const parsed = parseFloat(amountInput);
    return Number.isFinite(parsed) && parsed > 0 ? roundMoney(parsed) : 0;
  }, [useItemized, editableItems, amountInput]);

  // Live bank account balance check
  const selectedAccount =
    paidById === currentUserId && bankAccountId
      ? bankAccounts.find((b) => String(b.id) === bankAccountId) || null
      : null;
  const sameAsOriginalAccount =
    selectedAccount != null &&
    expense.bankAccount?.id != null &&
    selectedAccount.id === expense.bankAccount.id;
  const effectiveAvailable = selectedAccount
    ? roundMoney(
        Number(selectedAccount.balance || 0) +
          (sameAsOriginalAccount ? Number(expense.amount || 0) : 0)
      )
    : null;
  const projectedBalance =
    effectiveAvailable !== null ? roundMoney(effectiveAvailable - totalAmount) : null;
  const exceedsBalance = effectiveAvailable !== null && totalAmount > effectiveAvailable;
  const willDropLow =
    projectedBalance !== null && !exceedsBalance && projectedBalance < LOW_BALANCE_THRESHOLD;

  // Compute current shares preview based on split mode
  const computedShares = useMemo(() => {
    if (type !== 'GROUP') return [];
    if (splitMode === 'ITEMS') {
      const paiseMap: Record<number, number> = {};
      editableItems.forEach((item) => {
        const sub = getItemSubtotal(item);
        if (sub > 0 && item.beneficiaryIds.length > 0) {
          const split = splitEqually(sub, item.beneficiaryIds.length);
          item.beneficiaryIds.forEach((uid, i) => {
            paiseMap[uid] = (paiseMap[uid] || 0) + Math.round(split[i] * 100);
          });
        }
      });
      return Object.entries(paiseMap).map(([uid, paise]) => ({
        userId: Number(uid),
        amountOwed: roundMoney(paise / 100),
      }));
    }
    if (selectedUserIds.length === 0) return [];
    if (splitMode === 'EQUAL') {
      const amounts = splitEqually(totalAmount, selectedUserIds.length);
      return selectedUserIds.map((userId, i) => ({
        userId,
        amountOwed: amounts[i],
      }));
    }
    return selectedUserIds.map((userId) => {
      const val = parseFloat(customAmounts[userId] ?? '');
      return {
        userId,
        amountOwed: Number.isFinite(val) ? roundMoney(val) : 0,
      };
    });
  }, [type, splitMode, editableItems, selectedUserIds, totalAmount, customAmounts]);

  const allocatedTotal = useMemo(
    () => roundMoney(computedShares.reduce((sum, s) => sum + s.amountOwed, 0)),
    [computedShares]
  );

  const remaining = roundMoney(totalAmount - allocatedTotal);
  const isBalanced = Math.abs(remaining) <= 0.01;
  const barDenom = Math.max(totalAmount, allocatedTotal, 0.01);

  const getUserName = (uid: number) =>
    allUsers.find((u) => u.id === uid)?.name || `User ${uid}`;

  const handleToggleUser = (userId: number) => {
    setError(null);
    setSelectedUserIds((prev) => {
      const exists = prev.includes(userId);
      if (exists) return prev.filter((id) => id !== userId);
      const next = [...prev, userId];
      if (splitMode === 'CUSTOM' && customAmounts[userId] === undefined) {
        setCustomAmounts((m) => ({ ...m, [userId]: '0' }));
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setError(null);
    const ids = allUsers.map((u) => u.id);
    setSelectedUserIds(ids);
    if (splitMode === 'CUSTOM') {
      const shares = splitEqually(totalAmount, ids.length);
      const nextMap: Record<number, string> = {};
      ids.forEach((id, idx) => {
        nextMap[id] = String(shares[idx]);
      });
      setCustomAmounts(nextMap);
    }
  };

  const handleSwitchMode = (nextMode: 'ITEMS' | 'EQUAL' | 'CUSTOM') => {
    setError(null);
    if (splitMode === 'ITEMS' && nextMode !== 'ITEMS') {
      setAmountInput(String(totalAmount));
      const idsFromItems = computedShares.map((s) => s.userId);
      if (idsFromItems.length > 0) setSelectedUserIds(idsFromItems);
      if (nextMode === 'CUSTOM') {
        const nextMap: Record<number, string> = {};
        computedShares.forEach((s) => {
          nextMap[s.userId] = String(s.amountOwed);
        });
        setCustomAmounts(nextMap);
      }
    } else if (nextMode === 'CUSTOM' && splitMode === 'EQUAL') {
      const shares = splitEqually(totalAmount, selectedUserIds.length);
      const nextMap: Record<number, string> = { ...customAmounts };
      selectedUserIds.forEach((id, idx) => {
        nextMap[id] = String(shares[idx]);
      });
      setCustomAmounts(nextMap);
    }
    setSplitMode(nextMode);
  };

  const handleApplyEqualToCustom = () => {
    setError(null);
    if (selectedUserIds.length === 0) return;
    const shares = splitEqually(totalAmount, selectedUserIds.length);
    const nextMap: Record<number, string> = {};
    selectedUserIds.forEach((id, idx) => {
      nextMap[id] = String(shares[idx]);
    });
    setCustomAmounts(nextMap);
  };

  const handleFillRemaining = (userId: number) => {
    setError(null);
    const currentVal = parseFloat(customAmounts[userId] ?? '');
    const currentNum = Number.isFinite(currentVal) ? currentVal : 0;
    const nextVal = roundMoney(currentNum + remaining);
    if (nextVal < 0) return;
    setCustomAmounts((prev) => ({ ...prev, [userId]: String(nextVal) }));
  };

  const handleMatchTotalToShares = () => {
    setError(null);
    if (allocatedTotal > 0) setAmountInput(String(allocatedTotal));
  };

  const handlePaidByChange = (newPayerId: number) => {
    setPaidById(newPayerId);
    if (newPayerId === currentUserId && !bankAccountId && bankAccounts.length > 0) {
      const def = bankAccounts.find((b) => b.default);
      setBankAccountId(String(def ? def.id : bankAccounts[0].id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError('Description is required.');
      return;
    }
    if (!date) {
      setError('Date is required.');
      return;
    }
    if (totalAmount <= 0) {
      setError('Total amount must be greater than 0₹.');
      return;
    }

    if (selectedAccount && exceedsBalance && effectiveAvailable !== null) {
      const shortBy = roundMoney(totalAmount - effectiveAvailable);
      setError(
        `Insufficient balance in ${selectedAccount.name}. Available for this expense: ${formatMoney(effectiveAvailable)}, Updated amount: ${formatMoney(totalAmount)} (short by ${formatMoney(shortBy)}).`
      );
      return;
    }

    if (useItemized) {
      const invalidItem = editableItems.find((i) => !i.name.trim() || getItemSubtotal(i) <= 0);
      if (invalidItem) {
        setError('Each item must have a name and a subtotal greater than 0₹.');
        return;
      }
      if (type === 'GROUP') {
        const missingBen = editableItems.some((i) => i.beneficiaryIds.length === 0);
        if (missingBen) {
          setError('Select at least one beneficiary for every item.');
          return;
        }
      }
    } else if (type === 'GROUP') {
      if (selectedUserIds.length === 0) {
        setError('Select at least one participant for a group expense.');
        return;
      }
      if (splitMode === 'CUSTOM') {
        if (computedShares.some((s) => s.amountOwed < 0)) {
          setError('Share amounts cannot be negative.');
          return;
        }
        if (!isBalanced) {
          setError(
            `Split shares (${formatMoney(allocatedTotal)}) must equal the total amount (${formatMoney(totalAmount)}).`
          );
          return;
        }
      }
    }

    const payload: ExpenseUpdatePayload = {
      description: description.trim(),
      amount: totalAmount,
      date,
      category,
      paidById,
      type,
      bankAccountId:
        paidById === currentUserId && bankAccountId ? Number(bankAccountId) : null,
      privateNote: privateNote.trim(),
      items: useItemized
        ? editableItems.map((i) => {
            const qty = roundMoney(Math.max(0.01, parseFloat(i.quantity) || 1));
            const unit = roundMoney(Math.max(0, parseFloat(i.unitPrice) || 0));
            return {
              name: i.name.trim(),
              quantity: qty,
              unitPrice: unit,
              totalPrice: roundMoney(qty * unit),
              beneficiaryIds:
                type === 'PERSONAL' ? (paidById ? [paidById] : []) : i.beneficiaryIds,
            };
          })
        : [],
      shares: type === 'GROUP' ? computedShares.filter((s) => s.amountOwed > 0) : [],
    };

    try {
      await onSave(payload);
    } catch (err) {
      console.error(err);
      setError(extractApiError(err, 'Failed to save changes. Please try again.'));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-start gap-2">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Basic Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Store / Description
          </label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Expense Type
          </label>
          <div className="flex bg-slate-800 p-1 rounded-lg border border-slate-700">
            <button
              type="button"
              onClick={() => setType('GROUP')}
              className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-colors ${
                type === 'GROUP'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Group / Shared
            </button>
            <button
              type="button"
              onClick={() => setType('PERSONAL')}
              className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-colors ${
                type === 'PERSONAL'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Personal
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Total Amount (₹)
          </label>
          {useItemized ? (
            <div className="bg-slate-800/60 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-extrabold text-emerald-400 tabular-nums">
              {formatMoney(totalAmount)}{' '}
              <span className="text-[10px] font-sans font-medium text-slate-400">
                (auto from items)
              </span>
            </div>
          ) : (
            <div className="relative">
              <span className="absolute left-3 top-2 text-slate-400 text-sm font-bold">₹</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-7 pr-3 py-2 text-sm font-mono font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Date
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            <option value="">Select Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Paid By
          </label>
          <select
            value={paidById}
            onChange={(e) => handlePaidByChange(Number(e.target.value))}
            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            {allUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {u.id === currentUserId ? ' (You)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Personal Itemized Products Editor */}
      {type === 'PERSONAL' && (
        <div className="rounded-2xl bg-slate-950/60 border border-slate-800 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <ShoppingBag size={16} className="text-cyan-400" />
              <span>Itemized Products</span>
            </div>

            <div className="inline-flex bg-slate-800 p-1 rounded-lg border border-slate-700 w-fit">
              <button
                type="button"
                onClick={() => setPersonalItemized(true)}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                  personalItemized
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Itemized
              </button>
              <button
                type="button"
                onClick={() => {
                  setAmountInput(String(totalAmount));
                  setPersonalItemized(false);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                  !personalItemized
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Single Amount
              </button>
            </div>
          </div>

          {personalItemized ? (
            <div className="space-y-3">
              {editableItems.map((item) => {
                const sub = getItemSubtotal(item);
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/70"
                  >
                    <div className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-12 sm:col-span-5">
                        <input
                          type="text"
                          placeholder="Item name"
                          value={item.name}
                          onChange={(e) =>
                            setEditableItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-cyan-500 outline-none"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) =>
                            setEditableItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, quantity: e.target.value } : x
                              )
                            )
                          }
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-2 py-1.5 text-xs font-mono focus:ring-2 focus:ring-cyan-500 outline-none"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-3">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          placeholder="Unit ₹"
                          value={item.unitPrice}
                          onChange={(e) =>
                            setEditableItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, unitPrice: e.target.value } : x
                              )
                            )
                          }
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-2 py-1.5 text-xs font-mono focus:ring-2 focus:ring-cyan-500 outline-none"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2 flex items-center justify-end gap-1.5">
                        <span className="text-xs font-extrabold text-emerald-400 tabular-nums">
                          {formatMoney(sub)}
                        </span>
                        {editableItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditableItems((prev) => prev.filter((x) => x.id !== item.id))
                            }
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setEditableItems((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      name: '',
                      quantity: '1',
                      unitPrice: '',
                      beneficiaryIds: paidById ? [paidById] : [],
                    },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-cyan-400 hover:text-cyan-300 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25"
              >
                <Plus size={13} />
                Add Item
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Using a single total amount. Switch to <strong>Itemized</strong> to record each
              purchased product.
            </p>
          )}
        </div>
      )}

      {/* Interactive Split / Itemized Breakdown Editor */}
      {type === 'GROUP' && (
        <div className="rounded-2xl bg-slate-950/60 border border-slate-800 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Users size={16} className="text-emerald-400" />
              <span>Edit Split Breakdown</span>
            </div>

            <div className="inline-flex bg-slate-800 p-1 rounded-lg border border-slate-700 w-fit overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => handleSwitchMode('ITEMS')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                  splitMode === 'ITEMS'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShoppingBag size={12} />
                Items
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('EQUAL')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                  splitMode === 'EQUAL'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Equal size={12} />
                Equal
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('CUSTOM')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                  splitMode === 'CUSTOM'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sliders size={12} />
                Custom
              </button>
            </div>
          </div>

          {splitMode === 'ITEMS' ? (
            <div className="space-y-3">
              {editableItems.map((item) => {
                const sub = getItemSubtotal(item);
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/70 space-y-2.5"
                  >
                    <div className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-12 sm:col-span-5">
                        <input
                          type="text"
                          placeholder="Item name"
                          value={item.name}
                          onChange={(e) =>
                            setEditableItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) =>
                            setEditableItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, quantity: e.target.value } : x
                              )
                            )
                          }
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-2 py-1.5 text-xs font-mono focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-3">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          placeholder="Unit ₹"
                          value={item.unitPrice}
                          onChange={(e) =>
                            setEditableItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, unitPrice: e.target.value } : x
                              )
                            )
                          }
                          className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-2 py-1.5 text-xs font-mono focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2 flex items-center justify-end gap-1.5">
                        <span className="text-xs font-extrabold text-emerald-400 tabular-nums">
                          {formatMoney(sub)}
                        </span>
                        {editableItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditableItems((prev) => prev.filter((x) => x.id !== item.id))
                            }
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {allUsers.map((u) => {
                        const active = item.beneficiaryIds.includes(u.id);
                        return (
                          <button
                            type="button"
                            key={u.id}
                            onClick={() =>
                              setEditableItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? {
                                        ...x,
                                        beneficiaryIds: active
                                          ? x.beneficiaryIds.filter((id) => id !== u.id)
                                          : [...x.beneficiaryIds, u.id],
                                      }
                                    : x
                                )
                              )
                            }
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                              active
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                          >
                            {u.name.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setEditableItems((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      name: '',
                      quantity: '1',
                      unitPrice: '',
                      beneficiaryIds: [],
                    },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-cyan-400 hover:text-cyan-300 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25"
              >
                <Plus size={13} />
                Add Item
              </button>

              {computedShares.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-1.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Resulting Shares
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {computedShares.map((s) => (
                      <span
                        key={s.userId}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-semibold tabular-nums"
                      >
                        {getUserName(s.userId).split(' ')[0]}:{' '}
                        <strong className="text-emerald-400">{formatMoney(s.amountOwed)}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-medium text-slate-400">
                    Participants ({selectedUserIds.length}/{allUsers.length})
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-emerald-400 hover:text-emerald-300"
                    >
                      Select All
                    </button>
                    {selectedUserIds.length > 0 && (
                      <>
                        <span className="text-slate-600">•</span>
                        <button
                          type="button"
                          onClick={() => setSelectedUserIds([])}
                          className="text-slate-400 hover:text-rose-400"
                        >
                          Clear
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {allUsers.map((user) => {
                    const active = selectedUserIds.includes(user.id);
                    return (
                      <button
                        type="button"
                        key={user.id}
                        onClick={() => handleToggleUser(user.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                          active
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:border-slate-500 hover:text-slate-200'
                        }`}
                      >
                        {active && <Check size={12} />}
                        <span>{user.name}</span>
                        {user.id === currentUserId && (
                          <span className="text-[10px] opacity-75">(You)</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {splitMode === 'CUSTOM' && selectedUserIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyEqualToCustom}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  >
                    <Equal size={12} />
                    Split Equally
                  </button>
                  {!isBalanced && allocatedTotal > 0 && (
                    <button
                      type="button"
                      onClick={handleMatchTotalToShares}
                      className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30"
                    >
                      <Wand2 size={12} />
                      Match Total to {formatMoney(allocatedTotal)}
                    </button>
                  )}
                </div>
              )}

              {selectedUserIds.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-700 text-center text-xs text-slate-400">
                  Select at least one participant above to configure shares.
                </div>
              ) : (
                <>
                  <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden flex gap-0.5 p-0.5">
                    {computedShares.map((s, idx) => {
                      const palette = getSharePalette(idx);
                      const widthPct = Math.max(0, (s.amountOwed / barDenom) * 100);
                      return (
                        <div
                          key={s.userId}
                          style={{ width: `${widthPct}%` }}
                          className={`h-full first:rounded-l-full last:rounded-r-full transition-all duration-200 ${palette.bar}`}
                        />
                      );
                    })}
                    {remaining > 0.01 && (
                      <div
                        style={{ width: `${(remaining / barDenom) * 100}%` }}
                        className="h-full bg-slate-700/80 last:rounded-r-full"
                      />
                    )}
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {computedShares.map((share, idx) => {
                      const name = getUserName(share.userId);
                      const palette = getSharePalette(idx);
                      const pct =
                        totalAmount > 0 ? ((share.amountOwed / totalAmount) * 100).toFixed(1) : '0.0';
                      const isMe = share.userId === currentUserId;
                      const isPayer = share.userId === paidById;

                      const currentCustomNum = Number.isFinite(
                        parseFloat(customAmounts[share.userId] ?? '')
                      )
                        ? parseFloat(customAmounts[share.userId] ?? '')
                        : 0;
                      const canFillRest =
                        splitMode === 'CUSTOM' &&
                        !isBalanced &&
                        roundMoney(currentCustomNum + remaining) >= 0;

                      return (
                        <div
                          key={share.userId}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[11px] font-extrabold border ${palette.avatarBg} ${palette.avatarText} ${palette.border}`}
                            >
                              {getInitials(name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-slate-100 text-sm truncate">
                                  {name}
                                </span>
                                {isMe && (
                                  <span className="text-[10px] font-bold px-1.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                    You
                                  </span>
                                )}
                                {isPayer && (
                                  <span className="text-[10px] font-bold px-1.5 rounded bg-cyan-500/15 text-cyan-400 border border-cyan-500/25">
                                    Payer
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-400">{pct}% of bill</span>
                            </div>
                          </div>

                          {splitMode === 'EQUAL' ? (
                            <span className="font-extrabold text-emerald-400 text-sm shrink-0 tabular-nums">
                              {formatMoney(share.amountOwed)}
                            </span>
                          ) : (
                            <div className="flex items-center gap-2 shrink-0">
                              {canFillRest && (
                                <button
                                  type="button"
                                  onClick={() => handleFillRemaining(share.userId)}
                                  className="text-[10px] font-bold px-2 py-1 rounded-md bg-slate-700 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 border border-slate-600"
                                >
                                  Fill Rest
                                </button>
                              )}
                              <div className="relative w-24 sm:w-28">
                                <span className="absolute left-2.5 top-1.5 text-slate-400 text-xs font-bold">
                                  ₹
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={customAmounts[share.userId] ?? ''}
                                  onChange={(e) => {
                                    setError(null);
                                    setCustomAmounts((prev) => ({
                                      ...prev,
                                      [share.userId]: e.target.value,
                                    }));
                                  }}
                                  className="w-full bg-slate-900 border border-slate-600 focus:border-emerald-400 text-white rounded-lg pl-6 pr-2 py-1.5 text-xs font-mono font-bold outline-none"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t border-slate-800 text-xs">
                    <span className="text-slate-400 font-medium tabular-nums">
                      Allocated:{' '}
                      <strong className="text-slate-100">{formatMoney(allocatedTotal)}</strong> /{' '}
                      {formatMoney(totalAmount)}
                    </span>
                    {isBalanced ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                        <CheckCircle size={13} />
                        Split matches total
                      </span>
                    ) : (
                      <span
                        className={`font-bold tabular-nums ${
                          remaining > 0 ? 'text-amber-400' : 'text-rose-400'
                        }`}
                      >
                        {remaining > 0
                          ? `${formatMoney(remaining)} remaining`
                          : `${formatMoney(Math.abs(remaining))} over total`}
                      </span>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Private Details Section */}
      <div className="rounded-2xl bg-amber-500/5 border border-amber-500/25 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Lock size={13} className="text-amber-400" />
            Private Details
          </span>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25">
            Only visible to you
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {paidById === currentUserId && (
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Bank Account
              </label>
              <div className="relative">
                <Building size={15} className="absolute left-3 top-2.5 text-slate-400" />
                <select
                  value={bankAccountId}
                  onChange={(e) => {
                    setError(null);
                    setBankAccountId(e.target.value);
                  }}
                  className={`w-full bg-slate-900 border text-white rounded-lg pl-9 pr-3 py-2 text-sm focus:ring-2 outline-none ${
                    exceedsBalance
                      ? 'border-rose-500 focus:ring-rose-500'
                      : willDropLow
                      ? 'border-amber-500/70 focus:ring-amber-500'
                      : 'border-slate-700 focus:ring-amber-400'
                  }`}
                >
                  <option value="">Not specified / Cash</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name}
                      {b.default ? ' (Default)' : ''} — {formatMoney(Number(b.balance || 0))}
                    </option>
                  ))}
                </select>
              </div>

              {selectedAccount && effectiveAvailable !== null && projectedBalance !== null && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
                    <span>
                      Available{sameAsOriginalAccount ? ' (incl. current expense)' : ''}:{' '}
                      <strong className="text-slate-200 tabular-nums">
                        {formatMoney(effectiveAvailable)}
                      </strong>
                    </span>
                    <span>
                      After save:{' '}
                      <strong
                        className={`tabular-nums ${
                          exceedsBalance
                            ? 'text-rose-400'
                            : projectedBalance < LOW_BALANCE_THRESHOLD
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {formatMoney(projectedBalance)}
                      </strong>
                    </span>
                  </div>

                  {exceedsBalance && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 font-medium">
                      <AlertCircle size={14} className="shrink-0 mt-0.5 text-rose-400" />
                      <span>
                        Exceeds available balance in <strong>{selectedAccount.name}</strong> (short
                        by <strong>{formatMoney(totalAmount - effectiveAvailable)}</strong>).
                      </span>
                    </div>
                  )}

                  {!exceedsBalance && willDropLow && (
                    <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2 font-medium">
                      <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-400" />
                      <span>
                        Low balance warning: <strong>{selectedAccount.name}</strong> will be below{' '}
                        {formatMoney(LOW_BALANCE_THRESHOLD)}.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Private Note (Optional)
            </label>
            <textarea
              rows={2}
              value={privateNote}
              onChange={(e) => setPrivateNote(e.target.value)}
              placeholder="Private note visible only to you..."
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 outline-none resize-none"
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg text-sm font-bold border border-slate-700 transition-colors"
        >
          <X size={15} />
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || exceedsBalance}
          className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors"
        >
          <CheckCircle size={15} />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
