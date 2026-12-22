import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, ArrowDownRight, Wallet, TrendingUp, Building, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getDashboard, getAccountSpending, getBankAccounts } from '../api';
import ExpenseCalendar from '../components/ExpenseCalendar';
import { LOW_BALANCE_THRESHOLD, formatMoney } from '../types/expense';
import type { BankAccount } from '../types/expense';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const userId = user?.id;
  const [searchParams, setSearchParams] = useSearchParams();
  const showLinkedNotice = searchParams.get('linked') === '1';

  const [data, setData] = useState({
    totalSpending: 0,
    personalSpending: 0,
    moneyOthersOweMe: 0,
    moneyIOweOthers: 0
  });

  const [accountSpending, setAccountSpending] = useState<Record<string, number>>({});
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);

  const refreshDashboard = useCallback(() => {
    if (!userId) return;
    getDashboard(userId).then(setData).catch(console.error);
    getAccountSpending(userId).then(setAccountSpending).catch(console.error);
    getBankAccounts(userId).then(setBankAccounts).catch(console.error);
  }, [userId]);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 lg:space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Welcome, {user?.name?.split(' ')[0] || 'there'}
        </h1>
        <p className="text-slate-400 text-sm sm:text-base mt-1">Your financial position at a glance</p>
      </header>

      {showLinkedNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-sm flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong>Account linked!</strong> Your previous shared expenses and balances added by
              roommates are now visible in your account.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSearchParams({}, { replace: true })}
            className="text-xs font-bold underline text-emerald-300 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
        <StatCard
          title="Total Spending"
          amount={data.totalSpending}
          icon={<Wallet className="text-emerald-400" />}
          trend="Total"
          color="emerald"
        />
        <StatCard
          title="Personal Spending"
          amount={data.personalSpending}
          icon={<TrendingUp className="text-cyan-400" />}
          trend="Personal"
          color="cyan"
        />
        <StatCard
          title="You Are Owed"
          amount={data.moneyOthersOweMe}
          icon={<ArrowDownRight className="text-amber-400" />}
          trend="Receivable"
          color="amber"
        />
        <StatCard
          title="You Owe"
          amount={data.moneyIOweOthers}
          icon={<ArrowUpRight className="text-rose-400" />}
          trend="Payable"
          color="rose"
        />
      </div>

      {/* Central Interactive Expense Calendar */}
      <ExpenseCalendar onExpensesChange={refreshDashboard} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 lg:gap-8">
        <div className="lg:col-span-2 bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-slate-800/80">
            <h2 className="text-lg sm:text-xl font-bold">Bank Account Usage</h2>
            <p className="text-slate-400 text-xs sm:text-sm mt-1">Spending broken down by payment method</p>
          </div>
          <div className="p-4 sm:p-6 flex-1 bg-slate-800/20">
            {bankAccounts.length === 0 && Object.keys(accountSpending).length === 0 ? (
              <p className="text-slate-400 text-center py-4">No bank account spending data yet.</p>
            ) : (
              <div className="space-y-4">
                {(bankAccounts.length > 0
                  ? bankAccounts
                  : Object.entries(accountSpending).map(([name], idx) => ({
                      id: idx,
                      name,
                      balance: undefined,
                    }))
                ).map((acc) => {
                  const spent = Number(accountSpending[acc.name] || 0);
                  const hasBalance = acc.balance !== undefined;
                  const bal = Number(acc.balance || 0);
                  const isLow = hasBalance && bal < LOW_BALANCE_THRESHOLD;

                  return (
                    <div
                      key={acc.id}
                      className={`flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 p-4 bg-slate-800 rounded-xl border ${
                        isLow ? 'border-amber-500/40' : 'border-slate-700'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`p-2 rounded-lg ${
                            isLow
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-cyan-500/10 text-cyan-400'
                          }`}
                        >
                          <Building size={20} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-lg">{acc.name}</span>
                            {isLow && (
                              <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                <AlertTriangle size={10} />
                                Low Balance
                              </span>
                            )}
                          </div>
                          {hasBalance && (
                            <p className="text-xs text-slate-400 mt-0.5">
                              Remaining:{' '}
                              <span
                                className={`font-mono font-bold ${
                                  isLow ? 'text-amber-400' : 'text-slate-200'
                                }`}
                              >
                                {formatMoney(bal)}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="sm:text-right">
                        <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                          Spent
                        </p>
                        <span className="font-bold text-xl text-emerald-400">
                          {formatMoney(spent)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col">
          <h2 className="text-lg sm:text-xl font-bold mb-4 sm:mb-6">Quick Actions</h2>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 flex-1">
            <Link
              to="/settlements"
              className="flex items-center justify-center text-center py-3.5 sm:py-4 px-4 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 rounded-xl font-bold shadow-lg shadow-emerald-500/20 transition-all active:scale-95 text-sm sm:text-base"
            >
              Settle Up
            </Link>
            <Link
              to="/accounts"
              className="flex items-center justify-center text-center py-3.5 sm:py-4 px-4 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition-all border border-slate-700 active:scale-95 text-sm sm:text-base"
            >
              Bank Accounts
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, amount, icon, trend, color }: any) {
  const blurClass = color === 'emerald' ? 'bg-emerald-500/10' : color === 'cyan' ? 'bg-cyan-500/10' : color === 'amber' ? 'bg-amber-500/10' : 'bg-rose-500/10';
  const textClass = color === 'emerald' ? 'text-emerald-400' : color === 'cyan' ? 'text-cyan-400' : color === 'amber' ? 'text-amber-400' : 'text-rose-400';

  return (
    <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-3.5 sm:p-5 lg:p-6 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-colors">
      <div className={`absolute top-0 right-0 w-28 h-28 ${blurClass} rounded-full blur-3xl -mr-10 -mt-10 transition-transform group-hover:scale-150 duration-700`}></div>
      <div className="flex justify-between items-start gap-2 relative z-10">
        <div className="min-w-0">
          <p className="text-slate-400 font-medium text-[11px] sm:text-sm mb-1 truncate">{title}</p>
          <h3 className="text-lg sm:text-2xl xl:text-3xl font-extrabold tracking-tight text-white tabular-nums truncate">
            {amount?.toFixed(2) || '0.00'}₹
          </h3>
        </div>
        <div className="p-2 sm:p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 shrink-0">
          {icon}
        </div>
      </div>
      <div className="mt-2.5 sm:mt-4 flex items-center space-x-2 text-xs sm:text-sm relative z-10">
        <span className={`${textClass} font-semibold`}>{trend}</span>
      </div>
    </div>
  );
}
