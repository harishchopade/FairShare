import React, { useState, useEffect, useMemo } from 'react';
import {
  getBankAccounts,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
  setDefaultBankAccount,
  getAccountSpending,
} from '../api';
import {
  Building,
  Plus,
  Trash2,
  Edit2,
  AlertTriangle,
  Wallet,
  TrendingDown,
  Scale,
} from 'lucide-react';
import {
  LOW_BALANCE_THRESHOLD,
  extractApiError,
  formatMoney,
  roundMoney,
} from '../types/expense';
import type { BankAccount } from '../types/expense';
import { useAuth } from '../context/AuthContext';

export default function BankAccounts() {
  const { user } = useAuth();
  const userId = user?.id;

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [accountSpending, setAccountSpending] = useState<Record<string, number>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Form State
  const [isEditing, setIsEditing] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const fetchAccounts = () => {
    if (!userId) return;
    getBankAccounts(userId).then(setAccounts).catch(console.error);
    getAccountSpending(userId).then(setAccountSpending).catch(console.error);
  };

  useEffect(() => {
    fetchAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const summary = useMemo(() => {
    const totalBalance = roundMoney(
      accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0)
    );
    const totalSpent = roundMoney(
      Object.values(accountSpending).reduce((sum, val) => sum + Number(val || 0), 0)
    );
    const remaining = roundMoney(totalBalance - totalSpent);
    const lowBalanceCount = accounts.filter(
      (a) => Number(a.balance || 0) < LOW_BALANCE_THRESHOLD
    ).length;
    return { totalBalance, totalSpent, remaining, lowBalanceCount };
  }, [accounts, accountSpending]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || balance === '') return;

    const numericBalance = Number(balance);
    if (!Number.isFinite(numericBalance) || numericBalance < 0) {
      setFormError('Balance cannot be negative.');
      return;
    }

    try {
      if (isEditing) {
        await updateBankAccount(isEditing, {
          name: name.trim(),
          balance: numericBalance,
        });
      } else {
        await createBankAccount({
          name: name.trim(),
          balance: numericBalance,
          default: isDefault,
          userId,
        });
      }
      setName('');
      setBalance('');
      setIsDefault(false);
      setIsEditing(null);
      fetchAccounts();
    } catch (err) {
      setFormError(extractApiError(err, 'Error saving account'));
    }
  };

  const handleEdit = (acc: BankAccount) => {
    setFormError(null);
    setIsEditing(acc.id);
    setName(acc.name);
    setBalance(String(acc.balance ?? 0));
    setIsDefault(Boolean(acc.default));
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this account?')) return;
    try {
      await deleteBankAccount(id);
      if (isEditing === id) {
        setIsEditing(null);
        setName('');
        setBalance('');
        setIsDefault(false);
      }
      fetchAccounts();
    } catch (err) {
      alert(extractApiError(err, 'Error deleting account'));
    }
  };

  const handleSetDefault = async (id: number) => {
    try {
      await setDefaultBankAccount(id);
      fetchAccounts();
    } catch (err) {
      alert(extractApiError(err, 'Error setting default account'));
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto animate-in fade-in duration-500 space-y-6 lg:space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Bank Accounts</h1>
        <p className="text-slate-400 text-sm mt-1">
          Balances update automatically as expenses are added, edited, or deleted
        </p>
      </header>

      {/* Low Balance Summary Banner */}
      {summary.lowBalanceCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-300">
          <AlertTriangle size={20} className="shrink-0 mt-0.5 text-amber-400" />
          <div>
            <p className="font-bold text-sm">
              Low Balance Warning ({summary.lowBalanceCount}{' '}
              {summary.lowBalanceCount === 1 ? 'account' : 'accounts'} below{' '}
              {formatMoney(LOW_BALANCE_THRESHOLD)})
            </p>
            <p className="text-xs text-amber-200/80 mt-0.5">
              Top up highlighted accounts to avoid running out of balance when recording expenses.
            </p>
          </div>
        </div>
      )}

      {/* Account Overview KPIs */}
      {accounts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Total
              </p>
              <p className="text-2xl font-extrabold text-white mt-1">
                {formatMoney(summary.totalBalance)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Wallet size={20} />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Spent
              </p>
              <p className="text-2xl font-extrabold text-cyan-400 mt-1">
                {formatMoney(summary.totalSpent)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <TrendingDown size={20} />
            </div>
          </div>

          <div
            className={`border rounded-2xl p-5 flex items-center justify-between ${
              summary.remaining < 0
                ? 'bg-rose-500/5 border-rose-500/30'
                : summary.remaining < LOW_BALANCE_THRESHOLD
                ? 'bg-amber-500/5 border-amber-500/30'
                : 'bg-slate-900 border-slate-800'
            }`}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Remaining
              </p>
              <p
                className={`text-2xl font-extrabold mt-1 tabular-nums ${
                  summary.remaining < 0
                    ? 'text-rose-400'
                    : summary.remaining < LOW_BALANCE_THRESHOLD
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {formatMoney(summary.remaining)}
              </p>
            </div>
            <div
              className={`p-2.5 rounded-xl border ${
                summary.remaining < 0
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : summary.remaining < LOW_BALANCE_THRESHOLD
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              }`}
            >
              <Scale size={20} />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-1 bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-4 sm:p-6 shadow-xl h-fit lg:sticky lg:top-8">
          <h2 className="text-xl font-bold mb-4 flex items-center">
            {isEditing ? (
              <Edit2 className="mr-2 text-amber-400" size={20} />
            ) : (
              <Plus className="mr-2 text-emerald-400" size={20} />
            )}
            {isEditing ? 'Edit Account' : 'Add Account'}
          </h2>

          {formError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
              {formError}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">
                Bank Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. HDFC Savings"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">
                Current Balance (₹)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-500 font-bold">₹</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg pl-8 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>
              {balance !== '' &&
                Number.isFinite(Number(balance)) &&
                Number(balance) >= 0 &&
                Number(balance) < LOW_BALANCE_THRESHOLD && (
                  <p className="text-xs text-amber-400 mt-1.5 flex items-center gap-1 font-medium">
                    <AlertTriangle size={12} />
                    Below {formatMoney(LOW_BALANCE_THRESHOLD)} minimum threshold
                  </p>
                )}
            </div>
            {!isEditing && (
              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="defaultCheck"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-slate-900"
                />
                <label htmlFor="defaultCheck" className="text-sm font-medium text-slate-300">
                  Set as Default Account
                </label>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-2 rounded-lg font-bold transition-colors"
              >
                {isEditing ? 'Update' : 'Save'}
              </button>
              {isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(null);
                    setName('');
                    setBalance('');
                    setIsDefault(false);
                    setFormError(null);
                  }}
                  className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-2 rounded-lg font-bold transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {accounts.map((acc) => {
            const accBalance = Number(acc.balance || 0);
            const isLow = accBalance < LOW_BALANCE_THRESHOLD;
            const spent = Number(accountSpending[acc.name] || 0);

            return (
              <div
                key={acc.id}
                className={`bg-slate-900 border rounded-2xl p-6 shadow-xl transition-colors ${
                  isLow
                    ? 'border-amber-500/40 hover:border-amber-400/60'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex items-center space-x-4">
                    <div
                      className={`p-3 rounded-xl ${
                        isLow
                          ? 'bg-amber-500/15 text-amber-400'
                          : acc.default
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-cyan-500/20 text-cyan-400'
                      }`}
                    >
                      <Building size={24} />
                    </div>
                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <h3 className="font-bold text-lg">{acc.name}</h3>
                        {acc.default && (
                          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/20">
                            Default
                          </span>
                        )}
                        {isLow && (
                          <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            <AlertTriangle size={10} />
                            Low Balance
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mt-1">
                        <p className="text-slate-400">
                          Balance:{' '}
                          <span
                            className={`font-mono font-bold ${
                              isLow ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {formatMoney(accBalance)}
                          </span>
                        </p>
                        {spent > 0 && (
                          <p className="text-slate-400">
                            Spent:{' '}
                            <span className="font-mono font-semibold text-slate-200">
                              {formatMoney(spent)}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto w-full md:w-auto mt-2 md:mt-0">
                    {!acc.default && (
                      <button
                        onClick={() => handleSetDefault(acc.id)}
                        className="flex-1 md:flex-none flex items-center justify-center px-3 py-2 text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700 hover:text-emerald-400"
                        title="Set as Default"
                      >
                        Set Default
                      </button>
                    )}
                    <button
                      onClick={() => handleEdit(acc)}
                      className="p-2 text-slate-400 hover:text-amber-400 transition-colors bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button
                      onClick={() => handleDelete(acc.id)}
                      className="p-2 text-slate-400 hover:text-rose-400 transition-colors bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>

                {isLow && (
                  <div className="mt-4 pt-3 border-t border-amber-500/20 flex items-center gap-2 text-xs text-amber-300 font-medium">
                    <AlertTriangle size={14} className="shrink-0 text-amber-400" />
                    <span>
                      Warning: Balance is below {formatMoney(LOW_BALANCE_THRESHOLD)}. Consider
                      adding funds before recording larger expenses.
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {accounts.length === 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400">
              No bank accounts found. Add one to get started!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
