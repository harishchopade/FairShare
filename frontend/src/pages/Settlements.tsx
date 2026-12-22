import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  Scale,
  History,
  Handshake,
  Building,
  Calendar,
  FileText,
  Trash2,
  X,
  AlertCircle,
  AlertTriangle,
  Receipt,
  Search,
  ListChecks,
  Tag,
} from 'lucide-react';
import {
  getSettlementSummary,
  getSettlements,
  getPairwiseBreakdown,
  createSettlement,
  deleteSettlement,
  getBankAccounts,
} from '../api';
import {
  LOW_BALANCE_THRESHOLD,
  extractApiError,
  formatMoney,
  getInitials,
  getSharePalette,
  roundMoney,
} from '../types/expense';
import type { AppUser, BankAccount } from '../types/expense';
import { formatLocalDate, parseLocalDate } from '../utils/date';
import { useAuth } from '../context/AuthContext';

interface FriendBalance {
  friendId: number;
  friendName: string;
  friendEmail?: string;
  owedToMeFromExpenses: number;
  iOweFromExpenses: number;
  settledToMe: number;
  settledByMe: number;
  netBalance: number;
  status: 'THEY_OWE_ME' | 'I_OWE_THEM' | 'SETTLED';
}

interface SettlementSummary {
  totalToReceive: number;
  totalToPay: number;
  netPosition: number;
  totalSettledCount: number;
  totalSettledAmount: number;
  balances: FriendBalance[];
}

interface SettlementRecord {
  id: number;
  paidBy: AppUser;
  paidTo: AppUser;
  amount: number;
  date: string;
  bankAccount?: BankAccount | null;
  note?: string | null;
}

interface PairwiseExpenseItem {
  expenseId: number;
  description: string;
  category?: string;
  date: string;
  totalAmount: number;
  paidById: number;
  paidByName: string;
  netImpact: number;
}

type BalanceFilter = 'ALL' | 'THEY_OWE_ME' | 'I_OWE_THEM' | 'SETTLED';
type HistoryFilter = 'ALL' | 'PAID_BY_ME' | 'RECEIVED';

function formatReadableDate(dateStr: string): string {
  return parseLocalDate(String(dateStr).slice(0, 10)).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function Settlements() {
  const { user: currentUser } = useAuth();
  const CURRENT_USER_ID = currentUser?.id ?? 0;

  const [summary, setSummary] = useState<SettlementSummary>({
    totalToReceive: 0,
    totalToPay: 0,
    netPosition: 0,
    totalSettledCount: 0,
    totalSettledAmount: 0,
    balances: [],
  });
  const [history, setHistory] = useState<SettlementRecord[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('ALL');

  // Settle Up Modal state
  const [settleTarget, setSettleTarget] = useState<FriendBalance | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleDate, setSettleDate] = useState(() => formatLocalDate(new Date()));
  const [settleBankId, setSettleBankId] = useState<string>('');
  const [settleNote, setSettleNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Breakdown Modal state
  const [breakdownFriend, setBreakdownFriend] = useState<FriendBalance | null>(null);
  const [breakdownItems, setBreakdownItems] = useState<PairwiseExpenseItem[]>([]);
  const [breakdownLoading, setBreakdownLoading] = useState(false);

  const loadAll = useCallback(async () => {
    if (!CURRENT_USER_ID) return;
    setPageError(null);
    try {
      const [sumData, histData, bankData] = await Promise.all([
        getSettlementSummary(CURRENT_USER_ID),
        getSettlements(CURRENT_USER_ID),
        getBankAccounts(CURRENT_USER_ID),
      ]);
      setSummary(sumData);
      setHistory(Array.isArray(histData) ? histData : []);
      setBankAccounts(Array.isArray(bankData) ? bankData : []);
    } catch (err) {
      console.error(err);
      setPageError(extractApiError(err, 'Failed to load settlement data.'));
    } finally {
      setLoading(false);
    }
  }, [CURRENT_USER_ID]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Close modals on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettleTarget(null);
        setBreakdownFriend(null);
        setModalError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filteredBalances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.balances.filter((b) => {
      if (balanceFilter !== 'ALL' && b.status !== balanceFilter) return false;
      if (
        q &&
        !b.friendName.toLowerCase().includes(q) &&
        !(b.friendEmail || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [summary.balances, balanceFilter, searchQuery]);

  const filteredHistory = useMemo(() => {
    return history.filter((s) => {
      if (historyFilter === 'PAID_BY_ME') return s.paidBy?.id === CURRENT_USER_ID;
      if (historyFilter === 'RECEIVED') return s.paidTo?.id === CURRENT_USER_ID;
      return true;
    });
  }, [history, historyFilter, CURRENT_USER_ID]);

  const openSettleModal = (friend: FriendBalance) => {
    if (friend.status === 'SETTLED') return;
    const pending = roundMoney(Math.abs(friend.netBalance));
    const defaultAcc = bankAccounts.find((b) => b.default) || bankAccounts[0];
    setSettleTarget(friend);
    setSettleAmount(String(pending));
    setSettleDate(formatLocalDate(new Date()));
    setSettleBankId(defaultAcc ? String(defaultAcc.id) : '');
    setSettleNote('');
    setModalError(null);
  };

  const openBreakdownModal = async (friend: FriendBalance) => {
    setBreakdownFriend(friend);
    setBreakdownItems([]);
    setBreakdownLoading(true);
    try {
      const items = await getPairwiseBreakdown(CURRENT_USER_ID, friend.friendId);
      setBreakdownItems(Array.isArray(items) ? items : []);
    } catch (err) {
      console.error(err);
    } finally {
      setBreakdownLoading(false);
    }
  };

  // Live calculations inside Settle Up modal
  const isPayingFriend = settleTarget?.status === 'I_OWE_THEM';
  const maxPending = settleTarget ? roundMoney(Math.abs(settleTarget.netBalance)) : 0;
  const parsedAmount = useMemo(() => {
    const val = parseFloat(settleAmount);
    return Number.isFinite(val) && val > 0 ? roundMoney(val) : 0;
  }, [settleAmount]);
  const exceedsPending = settleTarget !== null && parsedAmount > maxPending;
  const remainingAfterSettle = roundMoney(Math.max(0, maxPending - parsedAmount));

  const selectedBank = settleBankId
    ? bankAccounts.find((b) => String(b.id) === settleBankId) || null
    : null;
  const selectedBankBalance = selectedBank ? roundMoney(Number(selectedBank.balance || 0)) : null;
  const projectedBankBalance =
    selectedBankBalance !== null
      ? roundMoney(
          isPayingFriend
            ? selectedBankBalance - parsedAmount
            : selectedBankBalance + parsedAmount
        )
      : null;
  const bankInsufficient =
    isPayingFriend && selectedBankBalance !== null && parsedAmount > selectedBankBalance;
  const bankWillDropLow =
    isPayingFriend &&
    !bankInsufficient &&
    projectedBankBalance !== null &&
    projectedBankBalance < LOW_BALANCE_THRESHOLD;

  const handleConfirmSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    setModalError(null);

    if (parsedAmount <= 0) {
      setModalError('Settlement amount must be greater than 0₹.');
      return;
    }
    if (exceedsPending) {
      setModalError(
        `Amount cannot exceed the pending balance of ${formatMoney(maxPending)}.`
      );
      return;
    }
    if (!settleDate) {
      setModalError('Please choose a settlement date.');
      return;
    }
    if (bankInsufficient && selectedBank && selectedBankBalance !== null) {
      setModalError(
        `Insufficient balance in ${selectedBank.name}. Available: ${formatMoney(selectedBankBalance)}, Settlement: ${formatMoney(parsedAmount)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        paidById: isPayingFriend ? CURRENT_USER_ID : settleTarget.friendId,
        paidToId: isPayingFriend ? settleTarget.friendId : CURRENT_USER_ID,
        amount: parsedAmount,
        date: settleDate,
        bankAccountId: settleBankId ? Number(settleBankId) : null,
        note: settleNote.trim() || null,
      };
      await createSettlement(payload);
      const friendName = settleTarget.friendName;
      setSettleTarget(null);
      await loadAll();
      showToast(
        isPayingFriend
          ? `Recorded payment of ${formatMoney(parsedAmount)} to ${friendName}.`
          : `Recorded ${formatMoney(parsedAmount)} received from ${friendName}.`
      );
    } catch (err) {
      console.error(err);
      setModalError(extractApiError(err, 'Failed to record settlement.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUndoSettlement = async (record: SettlementRecord) => {
    const iPaid = record.paidBy?.id === CURRENT_USER_ID;
    const otherName = iPaid ? record.paidTo?.name : record.paidBy?.name;
    const bankHint = record.bankAccount
      ? iPaid
        ? `\n${formatMoney(record.amount)} will be refunded back to ${record.bankAccount.name}.`
        : `\n${formatMoney(record.amount)} will be deducted back from ${record.bankAccount.name}.`
      : '';

    if (
      !window.confirm(
        `Undo settlement of ${formatMoney(record.amount)} ${
          iPaid ? `to ${otherName}` : `from ${otherName}`
        }?${bankHint}\nOriginal expenses will stay intact.`
      )
    ) {
      return;
    }

    try {
      await deleteSettlement(record.id);
      await loadAll();
      showToast('Settlement undone successfully.');
    } catch (err) {
      console.error(err);
      alert(extractApiError(err, 'Failed to undo settlement.'));
    }
  };

  const countByStatus = useMemo(() => {
    let receive = 0;
    let pay = 0;
    let settled = 0;
    for (const b of summary.balances) {
      if (b.status === 'THEY_OWE_ME') receive += 1;
      else if (b.status === 'I_OWE_THEM') pay += 1;
      else settled += 1;
    }
    return { all: summary.balances.length, receive, pay, settled };
  }, [summary.balances]);

  const breakdownSettlements = useMemo(() => {
    if (!breakdownFriend) return [];
    return history.filter(
      (s) =>
        s.paidBy?.id === breakdownFriend.friendId ||
        s.paidTo?.id === breakdownFriend.friendId
    );
  }, [history, breakdownFriend]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 lg:space-y-8 animate-in fade-in duration-500">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Settlements</h1>
          <p className="text-slate-400 text-sm mt-1">
            Track net balances per roommate and settle debts without losing expense history
          </p>
        </div>
      </header>

      {toast && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {pageError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {pageError}
          </span>
          <button
            type="button"
            onClick={loadAll}
            className="text-xs font-bold underline hover:text-rose-200"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-3.5 sm:p-5 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl -mr-8 -mt-8" />
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400 truncate">
                You Are Owed
              </p>
              <p className="text-lg sm:text-2xl font-extrabold text-emerald-400 mt-1 tabular-nums truncate">
                {formatMoney(summary.totalToReceive)}
              </p>
            </div>
            <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shrink-0">
              <ArrowDownLeft size={18} />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3 relative z-10">
            From {countByStatus.receive}{' '}
            {countByStatus.receive === 1 ? 'roommate' : 'roommates'}
          </p>
        </div>

        <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-3.5 sm:p-5 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/10 rounded-full blur-2xl -mr-8 -mt-8" />
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400 truncate">
                You Owe
              </p>
              <p className="text-lg sm:text-2xl font-extrabold text-rose-400 mt-1 tabular-nums truncate">
                {formatMoney(summary.totalToPay)}
              </p>
            </div>
            <div className="p-2 sm:p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 shrink-0">
              <ArrowUpRight size={18} />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3 relative z-10">
            To {countByStatus.pay} {countByStatus.pay === 1 ? 'roommate' : 'roommates'}
          </p>
        </div>

        <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-3.5 sm:p-5 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl -mr-8 -mt-8" />
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400 truncate">
                Net Position
              </p>
              <p
                className={`text-lg sm:text-2xl font-extrabold mt-1 tabular-nums truncate ${
                  summary.netPosition > 0
                    ? 'text-emerald-400'
                    : summary.netPosition < 0
                    ? 'text-rose-400'
                    : 'text-slate-200'
                }`}
              >
                {summary.netPosition > 0
                  ? `+${formatMoney(summary.netPosition)}`
                  : summary.netPosition < 0
                  ? `-${formatMoney(Math.abs(summary.netPosition))}`
                  : '0.00₹'}
              </p>
            </div>
            <div className="p-2 sm:p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
              <Scale size={18} />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3 relative z-10">
            {summary.netPosition > 0
              ? 'Net receivable'
              : summary.netPosition < 0
              ? 'Net payable'
              : 'All balanced'}
          </p>
        </div>

        <div className="bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-3.5 sm:p-5 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full blur-2xl -mr-8 -mt-8" />
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400 truncate">
                Total Settled
              </p>
              <p className="text-lg sm:text-2xl font-extrabold text-cyan-400 mt-1 tabular-nums truncate">
                {formatMoney(summary.totalSettledAmount)}
              </p>
            </div>
            <div className="p-2 sm:p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 shrink-0">
              <Handshake size={18} />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3 relative z-10">
            {summary.totalSettledCount}{' '}
            {summary.totalSettledCount === 1 ? 'settlement' : 'settlements'} recorded
          </p>
        </div>
      </div>

      {/* Friend Balances Section */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
              <Handshake size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Roommate Balances</h2>
              <p className="text-slate-400 text-sm">
                Net amounts after offsetting mutual shared expenses and past settlements
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search friend..."
                className="w-full sm:w-48 bg-slate-800 border border-slate-700 text-white rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'ALL', label: `All (${countByStatus.all})` },
                  { id: 'THEY_OWE_ME', label: `Owed (${countByStatus.receive})` },
                  { id: 'I_OWE_THEM', label: `You Owe (${countByStatus.pay})` },
                  { id: 'SETTLED', label: `Settled (${countByStatus.settled})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBalanceFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                    balanceFilter === tab.id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-36 rounded-2xl bg-slate-800/40 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredBalances.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-slate-700 bg-slate-800/20 text-center text-slate-400">
              {summary.balances.length === 0
                ? 'Add friends first to start tracking shared balances and settlements.'
                : 'No roommates match this filter.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBalances.map((friend, idx) => {
                const palette = getSharePalette(idx);
                const isOwedToMe = friend.status === 'THEY_OWE_ME';
                const iOwe = friend.status === 'I_OWE_THEM';
                const settledTotal = roundMoney(friend.settledToMe + friend.settledByMe);

                return (
                  <div
                    key={friend.friendId}
                    className={`rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 ${
                      isOwedToMe
                        ? 'bg-slate-800/50 border-emerald-500/25 hover:border-emerald-500/45'
                        : iOwe
                        ? 'bg-slate-800/50 border-rose-500/25 hover:border-rose-500/45'
                        : 'bg-slate-800/30 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-sm font-extrabold border ${palette.avatarBg} ${palette.avatarText} ${palette.border}`}
                        >
                          {getInitials(friend.friendName)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-lg text-white truncate">
                            {friend.friendName}
                          </h3>
                          {friend.friendEmail && (
                            <p className="text-xs text-slate-400 truncate">
                              {friend.friendEmail}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-xl font-extrabold ${
                            isOwedToMe
                              ? 'text-emerald-400'
                              : iOwe
                              ? 'text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatMoney(Math.abs(friend.netBalance))}
                        </p>
                        <span
                          className={`inline-block mt-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                            isOwedToMe
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                              : iOwe
                              ? 'bg-rose-500/15 text-rose-400 border-rose-500/25'
                              : 'bg-slate-700/60 text-slate-300 border-slate-600'
                          }`}
                        >
                          {isOwedToMe
                            ? 'Owes You'
                            : iOwe
                            ? 'You Owe'
                            : 'Settled Up'}
                        </span>
                      </div>
                    </div>

                    {/* Mini stats row */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 bg-slate-900/60 px-3 py-2 rounded-xl border border-slate-800">
                      <span>
                        They owe:{' '}
                        <strong className="text-emerald-400">
                          {formatMoney(friend.owedToMeFromExpenses)}
                        </strong>
                      </span>
                      <span>
                        You owe:{' '}
                        <strong className="text-rose-400">
                          {formatMoney(friend.iOweFromExpenses)}
                        </strong>
                      </span>
                      {settledTotal > 0 && (
                        <span>
                          Settled:{' '}
                          <strong className="text-cyan-400">
                            {formatMoney(settledTotal)}
                          </strong>
                        </span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => openBreakdownModal(friend)}
                        className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                      >
                        <ListChecks size={14} />
                        Breakdown
                      </button>

                      {friend.status !== 'SETTLED' ? (
                        <button
                          type="button"
                          onClick={() => openSettleModal(friend)}
                          className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-lg transition-all active:scale-[0.98] ${
                            isOwedToMe
                              ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 shadow-emerald-500/20'
                              : 'bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 shadow-rose-500/20'
                          }`}
                        >
                          <Handshake size={14} />
                          {isOwedToMe ? 'Record Received' : 'Settle Up'}
                        </button>
                      ) : (
                        <span className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-400/90 bg-emerald-500/5 border border-emerald-500/15">
                          <CheckCircle2 size={14} />
                          All clear
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Settlement History Section */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-cyan-500/10 border border-cyan-500/20 rounded-xl text-cyan-400">
              <History size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Settlement History</h2>
              <p className="text-slate-400 text-sm">
                All completed full and partial settlements (original expenses remain intact)
              </p>
            </div>
          </div>

          <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700 w-fit">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'PAID_BY_ME', label: 'Paid by You' },
                { id: 'RECEIVED', label: 'Received' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  historyFilter === tab.id
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {filteredHistory.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-slate-700 bg-slate-800/20 text-center text-slate-400 text-sm">
              {history.length === 0
                ? 'No settlements recorded yet. Click "Settle Up" or "Record Received" on a roommate card above.'
                : 'No settlements match this filter.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHistory.map((record) => {
                const iPaid = record.paidBy?.id === CURRENT_USER_ID;
                const otherName = iPaid
                  ? record.paidTo?.name || 'Unknown'
                  : record.paidBy?.name || 'Unknown';

                return (
                  <div
                    key={record.id}
                    className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 hover:border-slate-600 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div
                        className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center border ${
                          iPaid
                            ? 'bg-rose-500/15 text-rose-400 border-rose-500/25'
                            : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                        }`}
                      >
                        {iPaid ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-100 text-sm sm:text-base flex items-center gap-1.5 flex-wrap">
                          <span>{iPaid ? 'You paid' : otherName}</span>
                          <ArrowRight size={13} className="text-slate-500" />
                          <span>{iPaid ? otherName : 'paid you'}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={12} />
                            {formatReadableDate(record.date)}
                          </span>
                          {record.bankAccount && (
                            <span className="inline-flex items-center gap-1 text-cyan-400 font-medium">
                              <Building size={12} />
                              {record.bankAccount.name}
                            </span>
                          )}
                          {!record.bankAccount && (
                            <span className="text-slate-500">Cash / Untracked</span>
                          )}
                          {record.note && (
                            <span className="inline-flex items-center gap-1 text-slate-300">
                              <FileText size={12} className="text-slate-500" />
                              {record.note}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <span
                        className={`font-extrabold text-lg ${
                          iPaid ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {iPaid ? '-' : '+'}
                        {formatMoney(record.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUndoSettlement(record)}
                        title="Undo settlement"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors"
                      >
                        <Trash2 size={13} />
                        Undo
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Settle Up Modal */}
      {settleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setSettleTarget(null)}
        >
          <div
            className="w-full max-w-lg max-h-[92dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {isPayingFriend ? 'Settle Up Payment' : 'Record Received Payment'}
                </h3>
                <p className="text-sm text-slate-400 mt-0.5">
                  Pending balance:{' '}
                  <strong
                    className={isPayingFriend ? 'text-rose-400' : 'text-emerald-400'}
                  >
                    {formatMoney(maxPending)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleConfirmSettlement}
              className="p-6 space-y-5 overflow-y-auto flex-1"
            >
              {/* Direction Banner */}
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center justify-center text-xs font-extrabold shrink-0">
                    {isPayingFriend ? 'ME' : getInitials(settleTarget.friendName)}
                  </div>
                  <span className="font-bold text-sm text-white truncate">
                    {isPayingFriend ? 'You' : settleTarget.friendName}
                  </span>
                </div>

                <ArrowRight size={18} className="text-slate-400 shrink-0" />

                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-sm text-white truncate">
                    {isPayingFriend ? settleTarget.friendName : 'You'}
                  </span>
                  <div className="w-9 h-9 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center justify-center text-xs font-extrabold shrink-0">
                    {isPayingFriend ? getInitials(settleTarget.friendName) : 'ME'}
                  </div>
                </div>
              </div>

              {modalError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-400" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Amount + Quick Presets */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Amount (₹)
                  </label>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setSettleAmount(String(maxPending));
                        setModalError(null);
                      }}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-emerald-500/20 text-emerald-400 border border-slate-700 transition-colors"
                    >
                      Full ({formatMoney(maxPending)})
                    </button>
                    {maxPending > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSettleAmount(String(roundMoney(maxPending / 2)));
                          setModalError(null);
                        }}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-cyan-500/20 text-cyan-400 border border-slate-700 transition-colors"
                      >
                        Half
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={settleAmount}
                    onChange={(e) => {
                      setSettleAmount(e.target.value);
                      setModalError(null);
                    }}
                    className={`w-full bg-slate-800 border text-white rounded-xl pl-8 pr-4 py-2.5 font-mono text-lg font-bold outline-none focus:ring-2 ${
                      exceedsPending
                        ? 'border-rose-500 focus:ring-rose-500'
                        : 'border-slate-700 focus:ring-emerald-500'
                    }`}
                  />
                </div>
                {parsedAmount > 0 && !exceedsPending && (
                  <p className="text-xs text-slate-400 mt-1.5">
                    {remainingAfterSettle === 0 ? (
                      <span className="text-emerald-400 font-semibold">
                        This will fully settle your balance with {settleTarget.friendName}.
                      </span>
                    ) : (
                      <>
                        Partial settlement — remaining pending:{' '}
                        <strong className="text-amber-400">
                          {formatMoney(remainingAfterSettle)}
                        </strong>
                      </>
                    )}
                  </p>
                )}
                {exceedsPending && (
                  <p className="text-xs text-rose-400 mt-1.5 font-medium">
                    Cannot exceed pending balance of {formatMoney(maxPending)}.
                  </p>
                )}
              </div>

              {/* Bank Account */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  {isPayingFriend ? 'Pay From Bank Account' : 'Deposit Into Bank Account'}
                </label>
                <div className="relative">
                  <Building size={15} className="absolute left-3.5 top-3 text-slate-400" />
                  <select
                    value={settleBankId}
                    onChange={(e) => {
                      setSettleBankId(e.target.value);
                      setModalError(null);
                    }}
                    className={`w-full bg-slate-800 border text-white rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 ${
                      bankInsufficient
                        ? 'border-rose-500 focus:ring-rose-500'
                        : bankWillDropLow
                        ? 'border-amber-500/70 focus:ring-amber-500'
                        : 'border-slate-700 focus:ring-emerald-500'
                    }`}
                  >
                    <option value="">Cash / Not tracked in bank</option>
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={String(acc.id)}>
                        {acc.name}
                        {acc.default ? ' (Default)' : ''} — {formatMoney(Number(acc.balance || 0))}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedBank && selectedBankBalance !== null && projectedBankBalance !== null && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex justify-between items-center text-xs text-slate-400 px-1">
                      <span>
                        Current: <strong className="text-slate-200">{formatMoney(selectedBankBalance)}</strong>
                      </span>
                      <span>
                        After settlement:{' '}
                        <strong
                          className={
                            bankInsufficient
                              ? 'text-rose-400'
                              : bankWillDropLow
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }
                        >
                          {formatMoney(projectedBankBalance)}
                        </strong>
                      </span>
                    </div>

                    {bankInsufficient && (
                      <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 font-medium">
                        <AlertCircle size={14} className="shrink-0 mt-0.5 text-rose-400" />
                        <span>
                          Insufficient balance in <strong>{selectedBank.name}</strong>. Short by{' '}
                          <strong>{formatMoney(parsedAmount - selectedBankBalance)}</strong>.
                        </span>
                      </div>
                    )}

                    {!bankInsufficient && bankWillDropLow && (
                      <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2 font-medium">
                        <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-400" />
                        <span>
                          Low balance warning: <strong>{selectedBank.name}</strong> will drop below{' '}
                          {formatMoney(LOW_BALANCE_THRESHOLD)}.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Date & Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={settleDate}
                    onChange={(e) => setSettleDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={settleNote}
                    onChange={(e) => setSettleNote(e.target.value)}
                    placeholder="e.g. GPay / UPI / Cash"
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSettleTarget(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || exceedsPending || bankInsufficient || parsedAmount <= 0}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle2 size={16} />
                  {submitting
                    ? 'Saving...'
                    : isPayingFriend
                    ? 'Mark as Paid'
                    : 'Confirm Received'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pairwise Breakdown Modal */}
      {breakdownFriend && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setBreakdownFriend(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white">
                  Balance Breakdown — {breakdownFriend.friendName}
                </h3>
                <p className="text-sm text-slate-400 mt-1">
                  Net Balance:{' '}
                  <strong
                    className={
                      breakdownFriend.status === 'THEY_OWE_ME'
                        ? 'text-emerald-400'
                        : breakdownFriend.status === 'I_OWE_THEM'
                        ? 'text-rose-400'
                        : 'text-slate-200'
                    }
                  >
                    {breakdownFriend.status === 'THEY_OWE_ME'
                      ? `${breakdownFriend.friendName} owes you ${formatMoney(breakdownFriend.netBalance)}`
                      : breakdownFriend.status === 'I_OWE_THEM'
                      ? `You owe ${breakdownFriend.friendName} ${formatMoney(Math.abs(breakdownFriend.netBalance))}`
                      : 'All settled up!'}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBreakdownFriend(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {/* Math Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                  <p className="text-slate-400 font-medium">They Owe (Bills)</p>
                  <p className="text-base font-extrabold text-emerald-400 mt-1">
                    +{formatMoney(breakdownFriend.owedToMeFromExpenses)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                  <p className="text-slate-400 font-medium">You Owe (Bills)</p>
                  <p className="text-base font-extrabold text-rose-400 mt-1">
                    -{formatMoney(breakdownFriend.iOweFromExpenses)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                  <p className="text-slate-400 font-medium">Received</p>
                  <p className="text-base font-extrabold text-cyan-400 mt-1">
                    -{formatMoney(breakdownFriend.settledToMe)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                  <p className="text-slate-400 font-medium">You Paid</p>
                  <p className="text-base font-extrabold text-amber-400 mt-1">
                    +{formatMoney(breakdownFriend.settledByMe)}
                  </p>
                </div>
              </div>

              {/* Shared Expenses */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                  <Receipt size={14} />
                  Shared Expenses ({breakdownItems.length})
                </h4>
                {breakdownLoading ? (
                  <div className="h-20 rounded-xl bg-slate-800/50 animate-pulse" />
                ) : breakdownItems.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-xl bg-slate-800/30 border border-dashed border-slate-700 text-center">
                    No shared expenses recorded between you and {breakdownFriend.friendName}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {breakdownItems.map((item) => {
                      const positive = Number(item.netImpact) > 0;
                      return (
                        <div
                          key={item.expenseId}
                          className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-100 truncate">
                              {item.description}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400 mt-0.5">
                              <span>{formatReadableDate(item.date)}</span>
                              {item.category && (
                                <span className="inline-flex items-center gap-1">
                                  <Tag size={10} />
                                  {item.category}
                                </span>
                              )}
                              <span>
                                Paid by {item.paidById === CURRENT_USER_ID ? 'You' : item.paidByName} (
                                {formatMoney(item.totalAmount)})
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`font-extrabold text-sm ${
                                positive ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {positive ? '+' : '-'}
                              {formatMoney(Math.abs(item.netImpact))}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {positive ? 'they owe' : 'you owe'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Settlements with this friend */}
              {breakdownSettlements.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                    <Handshake size={14} />
                    Past Settlements ({breakdownSettlements.length})
                  </h4>
                  <div className="space-y-2">
                    {breakdownSettlements.map((s) => {
                      const iPaid = s.paidBy?.id === CURRENT_USER_ID;
                      return (
                        <div
                          key={s.id}
                          className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/40 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-200">
                              {iPaid
                                ? `You paid ${breakdownFriend.friendName}`
                                : `${breakdownFriend.friendName} paid you`}
                            </p>
                            <p className="text-slate-400 mt-0.5">
                              {formatReadableDate(s.date)}
                              {s.bankAccount ? ` · ${s.bankAccount.name}` : ''}
                              {s.note ? ` · ${s.note}` : ''}
                            </p>
                          </div>
                          <span
                            className={`font-extrabold text-sm ${
                              iPaid ? 'text-amber-400' : 'text-cyan-400'
                            }`}
                          >
                            {formatMoney(s.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {breakdownFriend.status !== 'SETTLED' && (
                <div className="flex justify-end pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const target = breakdownFriend;
                      setBreakdownFriend(null);
                      openSettleModal(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold transition-colors"
                  >
                    <Handshake size={16} />
                    {breakdownFriend.status === 'THEY_OWE_ME'
                      ? 'Record Received'
                      : 'Settle Up Now'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
