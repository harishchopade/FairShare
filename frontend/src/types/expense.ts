export const LOW_BALANCE_THRESHOLD = 500;

export function extractApiError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string; error?: string } } }).response;
    if (response?.data?.message) return response.data.message;
    if (response?.data?.error) return response.data.error;
  }
  return fallback;
}

export interface AppUser {
  id: number;
  name: string;
  email?: string;
  isAuthorizedUser?: boolean;
  isAlreadyFriend?: boolean | null;
}

export interface BankAccount {
  id: number;
  name: string;
  balance?: number;
  default?: boolean;
}

export interface Category {
  id: number;
  name: string;
}

export interface ExpenseItem {
  id?: number;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  beneficiaries: AppUser[];
}

export interface ExpenseShare {
  id?: number;
  user?: AppUser;
  userId?: number;
  amountOwed: number;
}

export interface Expense {
  id: number;
  description: string;
  amount: number;
  date: string;
  category: string;
  paidBy: AppUser;
  createdBy?: AppUser;
  type: 'PERSONAL' | 'GROUP';
  items?: ExpenseItem[];
  shares?: ExpenseShare[];
  bankAccount?: BankAccount | null;
  privateNote?: string | null;
  canEdit?: boolean;
  canDelete?: boolean;
  canViewPrivate?: boolean;
}

export interface ExpenseItemPayload {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  beneficiaryIds: number[];
}

export interface ExpenseUpdatePayload {
  description: string;
  amount: number;
  date: string;
  category: string;
  paidById: number;
  bankAccountId: number | null;
  type: 'PERSONAL' | 'GROUP';
  privateNote?: string | null;
  items?: ExpenseItemPayload[];
  shares: Array<{ userId: number; amountOwed: number }>;
}

export interface SharePalette {
  bar: string;
  avatarBg: string;
  avatarText: string;
  border: string;
  dot: string;
}

const SHARE_PALETTES: SharePalette[] = [
  {
    bar: 'bg-emerald-500',
    avatarBg: 'bg-emerald-500/20',
    avatarText: 'text-emerald-300',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
  {
    bar: 'bg-cyan-500',
    avatarBg: 'bg-cyan-500/20',
    avatarText: 'text-cyan-300',
    border: 'border-cyan-500/30',
    dot: 'bg-cyan-400',
  },
  {
    bar: 'bg-amber-500',
    avatarBg: 'bg-amber-500/20',
    avatarText: 'text-amber-300',
    border: 'border-amber-500/30',
    dot: 'bg-amber-400',
  },
  {
    bar: 'bg-violet-500',
    avatarBg: 'bg-violet-500/20',
    avatarText: 'text-violet-300',
    border: 'border-violet-500/30',
    dot: 'bg-violet-400',
  },
  {
    bar: 'bg-pink-500',
    avatarBg: 'bg-pink-500/20',
    avatarText: 'text-pink-300',
    border: 'border-pink-500/30',
    dot: 'bg-pink-400',
  },
  {
    bar: 'bg-sky-500',
    avatarBg: 'bg-sky-500/20',
    avatarText: 'text-sky-300',
    border: 'border-sky-500/30',
    dot: 'bg-sky-400',
  },
];

export function getSharePalette(index: number): SharePalette {
  return SHARE_PALETTES[index % SHARE_PALETTES.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function roundMoney(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number): string {
  return `${roundMoney(value).toFixed(2)}₹`;
}

export function formatQuantity(value: number): string {
  const n = Number(value || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

/**
 * Splits a total amount equally across `count` participants using integer paise math
 * so the returned array always sums exactly to `roundMoney(total)`.
 */
export function splitEqually(total: number, count: number): number[] {
  if (count <= 0) return [];
  const totalPaise = Math.round(Math.max(0, Number(total || 0)) * 100);
  const base = Math.floor(totalPaise / count);
  const remainder = totalPaise - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i < remainder ? 1 : 0)) / 100);
}
