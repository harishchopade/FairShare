import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShoppingBag,
  Plus,
  Check,
  Trash2,
  Edit2,
  X,
  Search,
  Tag,
  FileText,
  AlertCircle,
  CheckCircle2,
  Package,
  CalendarPlus,
  CalendarCheck2,
  Flag,
} from 'lucide-react';
import {
  getShoppingItems,
  createShoppingItem,
  updateShoppingItem,
  toggleShoppingItem,
  deleteShoppingItem,
  clearPurchasedShoppingItems,
  getCategories,
} from '../api';
import { extractApiError } from '../types/expense';
import type { Category } from '../types/expense';

type Priority = 'HIGH' | 'MEDIUM' | 'LOW';
type PriorityFilter = 'ALL' | Priority;
type FilterMode = 'ALL' | 'TO_BUY' | 'BOUGHT';

interface ShoppingItem {
  id: number;
  name: string;
  quantity?: string | null;
  category?: string | null;
  note?: string | null;
  priority?: Priority;
  purchased: boolean;
  createdAt?: string | null;
  purchasedAt?: string | null;
}

const PRIORITY_META: Record<
  Priority,
  {
    label: string;
    rank: number;
    badge: string;
    activeBtn: string;
    cardAccent: string;
    dot: string;
  }
> = {
  HIGH: {
    label: 'High',
    rank: 0,
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    activeBtn: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    cardAccent: 'border-l-4 border-l-rose-500/80',
    dot: 'bg-rose-400',
  },
  MEDIUM: {
    label: 'Medium',
    rank: 1,
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    activeBtn: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    cardAccent: 'border-l-4 border-l-amber-400/70',
    dot: 'bg-amber-400',
  },
  LOW: {
    label: 'Low',
    rank: 2,
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    activeBtn: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    cardAccent: 'border-l-4 border-l-sky-400/60',
    dot: 'bg-sky-400',
  },
};

const PRIORITIES: Priority[] = ['HIGH', 'MEDIUM', 'LOW'];

function normalizePriority(p?: string | null): Priority {
  if (p === 'HIGH' || p === 'LOW' || p === 'MEDIUM') return p;
  return 'MEDIUM';
}

function formatDateLabel(value?: string | null): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function sortShoppingItems(list: ShoppingItem[]): ShoppingItem[] {
  return [...list].sort((a, b) => {
    const boughtDiff = Number(a.purchased) - Number(b.purchased);
    if (boughtDiff !== 0) return boughtDiff;

    const prioDiff =
      PRIORITY_META[normalizePriority(a.priority)].rank -
      PRIORITY_META[normalizePriority(b.priority)].rank;
    if (prioDiff !== 0) return prioDiff;

    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  });
}

export default function ShoppingList() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add form state
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    quantity: '',
    category: '',
    priority: 'MEDIUM' as Priority,
    note: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Filter & search
  const [filter, setFilter] = useState<FilterMode>('TO_BUY');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadItems = useCallback(async () => {
    setError(null);
    try {
      const data = await getShoppingItems();
      setItems(sortShoppingItems(Array.isArray(data) ? data : []));
    } catch (err) {
      console.error(err);
      setError(extractApiError(err, 'Unable to load your shopping list.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
    getCategories()
      .then((cats) => setCategories(Array.isArray(cats) ? cats : []))
      .catch(console.error);
  }, [loadItems]);

  const counts = useMemo(() => {
    const bought = items.filter((i) => i.purchased).length;
    const toBuy = items.length - bought;
    return { all: items.length, toBuy, bought };
  }, [items]);

  // Priority counts scoped to the currently active status tab
  const priorityCounts = useMemo(() => {
    const inTab = items.filter((item) => {
      if (filter === 'TO_BUY') return !item.purchased;
      if (filter === 'BOUGHT') return item.purchased;
      return true;
    });
    return {
      ALL: inTab.length,
      HIGH: inTab.filter((i) => normalizePriority(i.priority) === 'HIGH').length,
      MEDIUM: inTab.filter((i) => normalizePriority(i.priority) === 'MEDIUM').length,
      LOW: inTab.filter((i) => normalizePriority(i.priority) === 'LOW').length,
    };
  }, [items, filter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'TO_BUY' && item.purchased) return false;
      if (filter === 'BOUGHT' && !item.purchased) return false;
      if (priorityFilter !== 'ALL' && normalizePriority(item.priority) !== priorityFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.quantity || ''} ${item.category || ''} ${
          item.note || ''
        } ${normalizePriority(item.priority)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, priorityFilter, searchQuery]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setAdding(true);
    try {
      const created: ShoppingItem = await createShoppingItem({
        name: name.trim(),
        quantity: quantity.trim() || null,
        category: category || null,
        priority,
        note: note.trim() || null,
        purchased: false,
      });
      setItems((prev) => sortShoppingItems([created, ...prev]));
      setName('');
      setQuantity('');
      setNote('');
      setPriority('MEDIUM');
      if (filter === 'BOUGHT') setFilter('TO_BUY');
    } catch (err) {
      setError(extractApiError(err, 'Failed to add item.'));
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (item: ShoppingItem) => {
    setError(null);
    const optimisticPurchased = !item.purchased;
    const optimisticPurchasedAt = optimisticPurchased ? new Date().toISOString() : null;

    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, purchased: optimisticPurchased, purchasedAt: optimisticPurchasedAt }
          : i
      )
    );
    try {
      const updated: ShoppingItem = await toggleShoppingItem(item.id);
      setItems((prev) =>
        sortShoppingItems(prev.map((i) => (i.id === updated.id ? updated : i)))
      );
    } catch (err) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, purchased: item.purchased, purchasedAt: item.purchasedAt }
            : i
        )
      );
      setError(extractApiError(err, 'Failed to update item status.'));
    }
  };

  const startEdit = (item: ShoppingItem) => {
    setEditingId(item.id);
    setEditForm({
      name: item.name,
      quantity: item.quantity || '',
      category: item.category || '',
      priority: normalizePriority(item.priority),
      note: item.note || '',
    });
  };

  const handleSaveEdit = async (item: ShoppingItem) => {
    if (!editForm.name.trim()) {
      setError('Item name is required.');
      return;
    }
    setSavingEdit(true);
    setError(null);
    try {
      const updated: ShoppingItem = await updateShoppingItem(item.id, {
        name: editForm.name.trim(),
        quantity: editForm.quantity.trim() || null,
        category: editForm.category || null,
        priority: editForm.priority,
        note: editForm.note.trim() || null,
        purchased: item.purchased,
      });
      setItems((prev) =>
        sortShoppingItems(prev.map((i) => (i.id === updated.id ? updated : i)))
      );
      setEditingId(null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update item.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (item: ShoppingItem) => {
    setError(null);
    try {
      await deleteShoppingItem(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete item.'));
    }
  };

  const handleClearBought = async () => {
    if (
      !window.confirm(
        `Remove all ${counts.bought} bought ${counts.bought === 1 ? 'item' : 'items'} from your list?`
      )
    ) {
      return;
    }
    setError(null);
    try {
      await clearPurchasedShoppingItems();
      setItems((prev) => prev.filter((i) => !i.purchased));
    } catch (err) {
      setError(extractApiError(err, 'Failed to clear bought items.'));
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2.5">
            <ShoppingBag className="text-teal-400" size={28} />
            Things to Buy
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Track items by priority with added and bought dates
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold flex-wrap">
          <span className="px-3 py-1.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
            {counts.toBuy} to buy
          </span>
          <span className="px-3 py-1.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            {counts.bought} bought
          </span>
        </div>
      </header>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-rose-400" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-300 hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Quick Add Form */}
      <form
        onSubmit={handleAdd}
        className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              What do you need to buy?
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Milk, Detergent, Phone Charger"
              className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="grid grid-cols-2 sm:contents gap-3">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Quantity
              </label>
              <input
                type="text"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 2L / 1 pack"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">Optional</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Priority Section */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 shrink-0">
            <Flag size={13} className="text-slate-400" />
            Priority
          </span>
          <div className="inline-flex bg-slate-800/90 border border-slate-700/80 p-1 rounded-xl w-fit">
            {PRIORITIES.map((level) => {
              const meta = PRIORITY_META[level];
              const active = priority === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriority(level)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    active
                      ? meta.activeBtn
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. brand preference, store name...)"
            className="flex-1 bg-slate-800/70 border border-slate-700/80 text-white rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={adding || !name.trim()}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 disabled:opacity-50 transition-all active:scale-[0.98]"
          >
            <Plus size={17} strokeWidth={2.6} />
            {adding ? 'Adding...' : 'Add to List'}
          </button>
        </div>
      </form>

      {/* Filter & Search Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-xl">
              {(
                [
                  { id: 'TO_BUY', label: `To Buy (${counts.toBuy})` },
                  { id: 'ALL', label: `All (${counts.all})` },
                  { id: 'BOUGHT', label: `Bought (${counts.bought})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {counts.bought > 0 && (
              <button
                type="button"
                onClick={handleClearBought}
                className="text-xs font-bold text-rose-400 hover:text-rose-300 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors"
              >
                Clear Bought
              </button>
            )}
          </div>

          <div className="relative">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search list..."
              className="w-full sm:w-52 bg-slate-900 border border-slate-800 text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        {/* Priority Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1 shrink-0 mr-1">
            <Flag size={12} />
            Priority:
          </span>

          <button
            type="button"
            onClick={() => setPriorityFilter('ALL')}
            className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
              priorityFilter === 'ALL'
                ? 'bg-slate-700 text-white border-slate-500'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600'
            }`}
          >
            All ({priorityCounts.ALL})
          </button>

          {PRIORITIES.map((level) => {
            const meta = PRIORITY_META[level];
            const active = priorityFilter === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setPriorityFilter(level)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? meta.activeBtn
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                {meta.label} ({priorityCounts[level]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Checklist */}
      <div className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 rounded-2xl bg-slate-900/70 border border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-slate-900/60 border border-dashed border-slate-700/80 rounded-2xl p-10 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-500 flex items-center justify-center mx-auto mb-2">
              {filter === 'TO_BUY' && priorityFilter === 'ALL' && counts.bought > 0 ? (
                <CheckCircle2 size={24} className="text-emerald-400" />
              ) : (
                <ShoppingBag size={22} />
              )}
            </div>
            <p className="font-bold text-slate-200 text-sm">
              {searchQuery
                ? 'No items match your search.'
                : priorityFilter !== 'ALL'
                ? `No ${PRIORITY_META[priorityFilter].label.toLowerCase()} priority items here.`
                : filter === 'TO_BUY' && counts.bought > 0
                ? 'All caught up! Nothing left to buy.'
                : filter === 'BOUGHT'
                ? 'No bought items yet.'
                : 'Your shopping list is empty.'}
            </p>
            <p className="text-xs text-slate-500">
              {searchQuery || priorityFilter !== 'ALL'
                ? 'Try clearing your filters to see all items.'
                : 'Jot down items above anytime you remember something you need.'}
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const isEditing = editingId === item.id;
            const itemPriority = normalizePriority(item.priority);
            const meta = PRIORITY_META[itemPriority];
            const addedLabel = formatDateLabel(item.createdAt);
            const boughtLabel = formatDateLabel(item.purchasedAt);

            return (
              <div
                key={item.id}
                className={`bg-slate-900/85 border rounded-2xl p-3.5 sm:p-4 shadow-lg transition-all ${
                  item.purchased
                    ? 'border-slate-800/70 opacity-75'
                    : `border-slate-800 hover:border-teal-500/40 ${meta.cardAccent}`
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        placeholder="Item name"
                        className="sm:col-span-5 bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                      />
                      <input
                        type="text"
                        value={editForm.quantity}
                        onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })}
                        placeholder="Quantity"
                        className="sm:col-span-3 bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                      />
                      <select
                        value={editForm.category}
                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                        className="sm:col-span-4 bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                      >
                        <option value="">No category</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <div className="inline-flex bg-slate-800 border border-slate-700 p-1 rounded-lg w-fit">
                        {PRIORITIES.map((level) => {
                          const pMeta = PRIORITY_META[level];
                          const active = editForm.priority === level;
                          return (
                            <button
                              key={level}
                              type="button"
                              onClick={() => setEditForm({ ...editForm, priority: level })}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold border transition-colors ${
                                active
                                  ? pMeta.activeBtn
                                  : 'border-transparent text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${pMeta.dot}`} />
                              {pMeta.label}
                            </button>
                          );
                        })}
                      </div>

                      <input
                        type="text"
                        value={editForm.note}
                        onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                        placeholder="Optional note"
                        className="flex-1 bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(item)}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50"
                      >
                        {savingEdit ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleToggle(item)}
                        aria-label={
                          item.purchased
                            ? `Mark ${item.name} as not bought`
                            : `Mark ${item.name} as bought`
                        }
                        className={`mt-0.5 w-6 h-6 rounded-full shrink-0 flex items-center justify-center border-2 transition-all active:scale-90 ${
                          item.purchased
                            ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                            : 'border-slate-500 hover:border-teal-400 bg-slate-800/50'
                        }`}
                      >
                        {item.purchased && <Check size={14} strokeWidth={3} />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`font-bold text-sm sm:text-base break-words ${
                              item.purchased ? 'line-through text-slate-500' : 'text-white'
                            }`}
                          >
                            {item.name}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${meta.badge}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                          </span>

                          {item.quantity && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/25">
                              <Package size={10} />
                              {item.quantity}
                            </span>
                          )}
                          {item.category && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-300 border border-pink-500/20">
                              <Tag size={10} />
                              {item.category}
                            </span>
                          )}
                        </div>

                        {item.note && (
                          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 break-words">
                            <FileText size={11} className="shrink-0 text-slate-500" />
                            <span>{item.note}</span>
                          </p>
                        )}

                        {/* Dates: Added & Bought */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 mt-2">
                          {addedLabel && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarPlus size={12} className="text-slate-500 shrink-0" />
                              Added: <strong className="text-slate-300">{addedLabel}</strong>
                            </span>
                          )}
                          {item.purchased && boughtLabel && (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CalendarCheck2 size={12} className="shrink-0" />
                              Bought: <strong>{boughtLabel}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        title="Edit item"
                        className="p-2 rounded-lg text-slate-500 hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        title="Delete item"
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
