import {
  Calendar as CalendarIcon,
  Tag,
  User,
  Building,
  Users,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Edit2,
  Lock,
  ShoppingBag,
  ShieldCheck,
  Clock,
  FileText,
  Eye,
} from 'lucide-react';
import {
  formatMoney,
  formatQuantity,
  getInitials,
  getSharePalette,
  roundMoney,
} from '../types/expense';
import type { Expense } from '../types/expense';
import { parseLocalDate } from '../utils/date';
import { useAuth } from '../context/AuthContext';

interface ExpenseDetailsViewProps {
  expense: Expense;
  onEditSplit?: () => void;
  compact?: boolean;
}

function formatReadableDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ExpenseDetailsView({
  expense,
  onEditSplit,
  compact = false,
}: ExpenseDetailsViewProps) {
  const { user: currentUser } = useAuth();
  const currentUserId = currentUser?.id;

  const totalAmount = roundMoney(expense.amount);
  const shares = expense.shares || [];
  const items = expense.items || [];
  const payerId = expense.paidBy?.id;
  const payerName = expense.paidBy?.name || 'Unknown';
  const iPaid = currentUserId != null && payerId === currentUserId;
  const createdByDifferent =
    expense.createdBy && expense.createdBy.id !== expense.paidBy?.id;

  const canViewPrivate = Boolean(expense.canViewPrivate);
  const canEdit = Boolean(expense.canEdit);

  // Compute group summary stats
  const allocatedTotal = roundMoney(
    shares.reduce((sum, s) => sum + Number(s.amountOwed || 0), 0)
  );
  const diff = roundMoney(totalAmount - allocatedTotal);
  const isBalanced = Math.abs(diff) <= 0.01;

  const myShare = roundMoney(
    shares
      .filter((s) => (s.user?.id ?? s.userId) === currentUserId)
      .reduce((sum, s) => sum + Number(s.amountOwed || 0), 0)
  );

  const othersOweMe = iPaid
    ? roundMoney(
        shares
          .filter((s) => (s.user?.id ?? s.userId) !== currentUserId)
          .reduce((sum, s) => sum + Number(s.amountOwed || 0), 0)
      )
    : 0;

  const othersCount = shares.filter(
    (s) => (s.user?.id ?? s.userId) !== currentUserId
  ).length;

  const barDenom = Math.max(totalAmount, allocatedTotal, 0.01);

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Read-only transparency notice when viewing another user's shared expense */}
      {!canEdit && expense.type === 'GROUP' && (
        <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center gap-2.5 text-xs text-cyan-200">
          <Eye size={15} className="text-cyan-400 shrink-0" />
          <span>
            Shared transparently with you by{' '}
            <strong>{expense.createdBy?.name || payerName}</strong> · Read-only view. Only the
            payer or creator can edit/delete or view private payment details.
          </span>
        </div>
      )}

      {/* Core Public Metadata */}
      <div
        className={`grid grid-cols-1 ${
          compact ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
        } gap-3`}
      >
        <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-800">
          <CalendarIcon size={17} className="text-slate-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Date</p>
            <p className="font-bold text-slate-100 text-sm truncate">
              {formatReadableDate(String(expense.date).slice(0, 10))}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-800">
          <Tag size={17} className="text-pink-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Category</p>
            <p className="font-bold text-slate-100 text-sm truncate">
              {expense.category || 'Uncategorized'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-800">
          <User size={17} className="text-cyan-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Paid By</p>
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="font-bold text-slate-100 text-sm truncate">{payerName}</p>
              {iPaid && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                  You
                </span>
              )}
              {expense.paidBy?.isAuthorizedUser && !iPaid && (
                <span title="Registered user" className="flex">
                  <ShieldCheck size={13} className="text-emerald-400" />
                </span>
              )}
            </div>
            {createdByDifferent && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                Recorded by {expense.createdBy?.id === currentUserId ? 'You' : expense.createdBy?.name}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Purchased Products / Items Breakdown (for both GROUP and PERSONAL expenses) */}
      {items.length > 0 && (
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <ShoppingBag size={16} className="text-cyan-400" />
              <span>Purchased Items</span>
              <span className="text-xs font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            <span className="text-xs font-bold text-slate-400 tabular-nums">
              Total:{' '}
              <strong className="text-emerald-400">
                {formatMoney(items.reduce((sum, i) => sum + Number(i.totalPrice || 0), 0))}
              </strong>
            </span>
          </div>

          <div className="p-3 sm:p-4 space-y-2.5 max-h-72 overflow-y-auto">
            {items.map((item, idx) => {
              const beneficiaries = item.beneficiaries || [];
              const perPerson =
                beneficiaries.length > 0
                  ? roundMoney(Number(item.totalPrice || 0) / beneficiaries.length)
                  : 0;

              return (
                <div
                  key={item.id ?? `${item.name}-${idx}`}
                  className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-100">{item.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                        {formatQuantity(item.quantity)} × {formatMoney(item.unitPrice)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-extrabold text-sm text-emerald-400 tabular-nums">
                        {formatMoney(item.totalPrice)}
                      </p>
                      {expense.type === 'GROUP' && beneficiaries.length > 0 && (
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {formatMoney(perPerson)} / person
                        </p>
                      )}
                    </div>
                  </div>

                  {expense.type === 'GROUP' && beneficiaries.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-700/40">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 mr-1">
                        Split:
                      </span>
                      {beneficiaries.map((b, bIdx) => {
                        const isMe = currentUserId != null && b.id === currentUserId;
                        const palette = getSharePalette(bIdx);
                        return (
                          <span
                            key={b.id}
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                              isMe
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                                : `${palette.avatarBg} ${palette.avatarText} ${palette.border}`
                            }`}
                          >
                            {b.name.split(' ')[0]}
                            {isMe ? ' (You)' : ''}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Group / Shared Split Breakdown */}
      {expense.type === 'GROUP' ? (
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 overflow-hidden">
          <div
            className={`p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
              iPaid
                ? 'bg-emerald-500/5'
                : myShare > 0
                ? 'bg-rose-500/5'
                : 'bg-slate-800/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-xl border ${
                  iPaid
                    ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400'
                    : myShare > 0
                    ? 'bg-rose-500/15 border-rose-500/25 text-rose-400'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {iPaid ? (
                  <ArrowDownLeft size={18} />
                ) : myShare > 0 ? (
                  <ArrowUpRight size={18} />
                ) : (
                  <Users size={18} />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {iPaid ? 'You Paid This Bill' : `${payerName} Paid This Bill`}
                </p>
                <p className="text-sm font-bold text-white mt-0.5">
                  {iPaid ? (
                    othersOweMe > 0 ? (
                      <>
                        You get back{' '}
                        <span className="text-emerald-400 tabular-nums">
                          {formatMoney(othersOweMe)}
                        </span>{' '}
                        <span className="text-slate-400 font-medium">
                          from {othersCount} {othersCount === 1 ? 'roommate' : 'roommates'}
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-300">No one else owes you on this expense</span>
                    )
                  ) : myShare > 0 ? (
                    <>
                      You owe {payerName}{' '}
                      <span className="text-rose-400 tabular-nums">{formatMoney(myShare)}</span>
                    </>
                  ) : (
                    <span className="text-slate-300">You are not included in this split</span>
                  )}
                </p>
              </div>
            </div>

            {iPaid && (
              <div className="sm:text-right pl-12 sm:pl-0">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                  Your Share
                </p>
                <p className="text-base font-extrabold text-cyan-400 tabular-nums">
                  {formatMoney(myShare)}
                </p>
              </div>
            )}
          </div>

          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
                <Users size={16} className="text-emerald-400" />
                <span>Individual Shares</span>
                <span className="text-xs font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                  {shares.length} {shares.length === 1 ? 'person' : 'people'}
                </span>
              </div>

              {canEdit && onEditSplit && (
                <button
                  type="button"
                  onClick={onEditSplit}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 transition-colors"
                >
                  <Edit2 size={12} />
                  Edit Split
                </button>
              )}
            </div>

            {shares.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-slate-700 bg-slate-800/30 text-center">
                <p className="text-sm font-medium text-slate-300">
                  No split shares recorded for this group expense yet.
                </p>
                {canEdit && onEditSplit && (
                  <button
                    type="button"
                    onClick={onEditSplit}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 transition-colors"
                  >
                    <Edit2 size={13} />
                    Set Up Split Breakdown
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden flex gap-0.5 p-0.5">
                  {shares.map((share, idx) => {
                    const amt = Number(share.amountOwed || 0);
                    const widthPct = Math.max(0, (amt / barDenom) * 100);
                    const palette = getSharePalette(idx);
                    const name = share.user?.name || `User ${share.userId}`;
                    return (
                      <div
                        key={share.id ?? `${share.user?.id ?? share.userId}-${idx}`}
                        style={{ width: `${widthPct}%` }}
                        title={`${name}: ${formatMoney(amt)} (${
                          totalAmount > 0 ? ((amt / totalAmount) * 100).toFixed(1) : '0.0'
                        }%)`}
                        className={`h-full first:rounded-l-full last:rounded-r-full transition-all duration-300 ${palette.bar}`}
                      />
                    );
                  })}
                  {diff > 0.01 && (
                    <div
                      style={{ width: `${(diff / barDenom) * 100}%` }}
                      title={`Unallocated: ${formatMoney(diff)}`}
                      className="h-full bg-slate-700/80 last:rounded-r-full"
                    />
                  )}
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {shares.map((share, idx) => {
                    const userId = share.user?.id ?? share.userId;
                    const name = share.user?.name || `User ID: ${userId}`;
                    const amt = roundMoney(share.amountOwed);
                    const pct = totalAmount > 0 ? (amt / totalAmount) * 100 : 0;
                    const isMe = currentUserId != null && userId === currentUserId;
                    const isPayer = userId === payerId;
                    const isRegistered = Boolean(share.user?.isAuthorizedUser);
                    const palette = getSharePalette(idx);

                    let statusText = '';
                    let statusClass = 'text-slate-400';
                    if (isPayer) {
                      statusText = 'Paid bill · Own share';
                      statusClass = 'text-cyan-400';
                    } else if (iPaid) {
                      statusText = 'Owes you';
                      statusClass = 'text-emerald-400';
                    } else if (isMe) {
                      statusText = `You owe ${payerName}`;
                      statusClass = 'text-rose-400';
                    } else {
                      statusText = `Owes ${payerName}`;
                      statusClass = 'text-amber-400/90';
                    }

                    return (
                      <div
                        key={share.id ?? `${userId}-${idx}`}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-700/50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold border ${palette.avatarBg} ${palette.avatarText} ${palette.border}`}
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
                              {!isMe &&
                                (isRegistered ? (
                                  <span title="Registered user" className="flex">
                                    <ShieldCheck size={12} className="text-emerald-400" />
                                  </span>
                                ) : (
                                  <span title="Manual friend (not yet registered)" className="flex">
                                    <Clock size={12} className="text-amber-400" />
                                  </span>
                                ))}
                            </div>
                            <p className={`text-xs font-medium mt-0.5 ${statusClass}`}>
                              {statusText}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-extrabold text-white text-sm tabular-nums">
                            {formatMoney(amt)}
                          </p>
                          <p className="text-[11px] text-slate-400 font-medium tabular-nums">
                            {pct.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div
                  className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t border-slate-800 text-xs ${
                    isBalanced ? 'text-slate-400' : 'text-amber-300'
                  }`}
                >
                  <span className="font-medium tabular-nums">
                    Allocated:{' '}
                    <strong className="text-slate-100">{formatMoney(allocatedTotal)}</strong> /{' '}
                    {formatMoney(totalAmount)}
                  </span>

                  {isBalanced ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                      <CheckCircle2 size={14} />
                      Balanced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-400 tabular-nums">
                      <AlertTriangle size={14} />
                      {diff > 0
                        ? `${formatMoney(diff)} unallocated`
                        : `${formatMoney(Math.abs(diff))} over-allocated`}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-cyan-500/5 border border-cyan-500/20 flex items-center gap-3 text-sm text-cyan-200/90">
          <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-400">
            <User size={16} />
          </div>
          <div>
            <p className="font-bold text-cyan-300">Personal Expense</p>
            <p className="text-xs text-slate-400 mt-0.5">
              This expense belongs solely to {iPaid ? 'you' : payerName} and is not split with
              roommates.
            </p>
          </div>
        </div>
      )}

      {/* PRIVATE SECTION — strictly visible ONLY to the payer or creator */}
      {canViewPrivate && (
        <div className="rounded-2xl bg-amber-500/5 border border-amber-500/25 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Lock size={14} className="text-amber-400" />
              <span>Private Information</span>
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25">
              Only visible to you
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <Building size={16} className="text-amber-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                  Payment Source (Bank)
                </p>
                <p className="text-sm font-bold text-slate-100 truncate mt-0.5">
                  {expense.bankAccount?.name || 'Cash / Not linked to bank'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <FileText size={16} className="text-amber-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                  Private Note
                </p>
                <p className="text-sm text-slate-200 break-words mt-0.5">
                  {expense.privateNote || (
                    <span className="text-slate-500 italic">No private note added</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
