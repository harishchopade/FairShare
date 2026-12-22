import { useState, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from 'react-router-dom';
import {
  Home,
  CreditCard,
  DollarSign,
  Activity,
  Users,
  Tags,
  Receipt,
  Menu,
  X,
  Plus,
  LayoutGrid,
  Sparkles,
  LogOut,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import AddExpense from './pages/AddExpense';
import Dashboard from './pages/Dashboard';
import Friends from './pages/Friends';
import Categories from './pages/Categories';
import BankAccounts from './pages/BankAccounts';
import Expenses from './pages/Expenses';
import Settlements from './pages/Settlements';
import ShoppingList from './pages/ShoppingList';
import Login from './pages/Login';
import Register from './pages/Register';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getInitials } from './types/expense';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: Home, accent: 'text-emerald-400', activeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  { to: '/expenses', label: 'Expenses', icon: Receipt, accent: 'text-indigo-400', activeBg: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  { to: '/add', label: 'Add Expense', icon: CreditCard, accent: 'text-cyan-400', activeBg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  { to: '/shopping-list', label: 'Things to Buy', icon: ShoppingBag, accent: 'text-teal-400', activeBg: 'bg-teal-500/15 text-teal-300 border-teal-500/30' },
  { to: '/friends', label: 'Friends', icon: Users, accent: 'text-sky-400', activeBg: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  { to: '/categories', label: 'Categories', icon: Tags, accent: 'text-pink-400', activeBg: 'bg-pink-500/15 text-pink-300 border-pink-500/30' },
  { to: '/accounts', label: 'Bank Accounts', icon: Activity, accent: 'text-violet-400', activeBg: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  { to: '/settlements', label: 'Settlements', icon: DollarSign, accent: 'text-amber-400', activeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
];

const MORE_PATHS = ['/shopping-list', '/friends', '/categories', '/accounts'];

function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-3 group">
      <div
        className={`${
          compact ? 'w-9 h-9 rounded-xl' : 'w-10 h-10 rounded-xl'
        } bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-500 p-[1.5px] shadow-lg shadow-emerald-500/20 shrink-0`}
      >
        <div className="w-full h-full rounded-[10.5px] bg-slate-950/90 flex items-center justify-center">
          <Sparkles size={compact ? 17 : 19} className="text-emerald-300" />
        </div>
      </div>
      <div className="leading-tight">
        <span
          className={`${
            compact ? 'text-xl' : 'text-2xl'
          } font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-400 tracking-tight block`}
        >
          FairShare
        </span>
        {!compact && (
          <p className="text-slate-400 text-xs mt-0.5 font-medium">Roommate Expenses</p>
        )}
      </div>
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const path = location.pathname;

  const handleLogout = async () => {
    onNavigate?.();
    await logout();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-6 flex items-center justify-between">
        <BrandLogo />
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close menu"
            className="md:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <nav className="flex-1 px-4 space-y-1.5 mt-2 overflow-y-auto pb-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon, accent, activeBg }) => {
          const isActive = path === to;
          return (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              className={`flex items-center space-x-3 px-3.5 py-3 rounded-xl border transition-all duration-150 ${
                isActive
                  ? `${activeBg} shadow-sm font-semibold`
                  : 'border-transparent hover:bg-slate-800/70 text-slate-300 hover:text-white'
              }`}
            >
              <Icon size={20} className={isActive ? '' : accent} />
              <span className="font-medium text-sm">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-2.5">
        <div className="flex items-center space-x-3 p-2.5 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-400 via-teal-400 to-cyan-400 p-[2px] shrink-0">
            <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center">
              <span className="text-xs font-extrabold text-emerald-300">
                {getInitials(user?.name || 'ME')}
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <p className="font-semibold text-sm text-white truncate">{user?.name || 'My Account'}</p>
              <span title="Authorized user" className="shrink-0 flex">
                <ShieldCheck size={13} className="text-emerald-400" />
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors"
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </div>
  );
}

function ProtectedAppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const path = location.pathname;
  const isMoreActive = MORE_PATHS.includes(path);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:shrink-0 md:sticky md:top-0 md:h-screen bg-slate-900/75 backdrop-blur-xl border-r border-slate-800/80 flex-col z-20">
        <SidebarContent />
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 safe-top bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80 px-4 h-16 flex items-center justify-between">
        <BrandLogo compact />
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-200 hover:text-white active:scale-95 transition-all"
        >
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full bg-slate-900 border-r border-slate-800 shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/add" element={<AddExpense />} />
          <Route path="/shopping-list" element={<ShoppingList />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/accounts" element={<BankAccounts />} />
          <Route path="/settlements" element={<Settlements />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom bg-slate-950/92 backdrop-blur-xl border-t border-slate-800/90 px-2 pt-1.5"
      >
        <div className="grid grid-cols-5 items-center max-w-md mx-auto">
          <Link
            to="/"
            className={`flex flex-col items-center gap-1 py-1.5 rounded-xl transition-colors ${
              path === '/' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Home size={20} strokeWidth={path === '/' ? 2.4 : 2} />
            <span className="text-[10px] font-semibold">Home</span>
          </Link>

          <Link
            to="/expenses"
            className={`flex flex-col items-center gap-1 py-1.5 rounded-xl transition-colors ${
              path === '/expenses' ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Receipt size={20} strokeWidth={path === '/expenses' ? 2.4 : 2} />
            <span className="text-[10px] font-semibold">Expenses</span>
          </Link>

          <div className="flex justify-center">
            <Link
              to="/add"
              aria-label="Add expense"
              className={`-mt-6 w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-500 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/35 ring-4 ring-slate-950 active:scale-95 transition-transform ${
                path === '/add' ? 'scale-105 ring-emerald-500/30' : ''
              }`}
            >
              <Plus size={26} strokeWidth={2.7} />
            </Link>
          </div>

          <Link
            to="/settlements"
            className={`flex flex-col items-center gap-1 py-1.5 rounded-xl transition-colors ${
              path === '/settlements' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <DollarSign size={20} strokeWidth={path === '/settlements' ? 2.4 : 2} />
            <span className="text-[10px] font-semibold">Settle</span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`flex flex-col items-center gap-1 py-1.5 rounded-xl transition-colors ${
              isMoreActive ? 'text-pink-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid size={20} strokeWidth={isMoreActive ? 2.4 : 2} />
            <span className="text-[10px] font-semibold">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 p-[2px] animate-pulse">
            <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center">
              <Sparkles size={22} className="text-emerald-300" />
            </div>
          </div>
          <p className="text-sm text-slate-400 font-medium">Loading FairShare...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return <ProtectedAppShell />;
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}

export default App;
