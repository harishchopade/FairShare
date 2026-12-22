import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, LogIn, Sparkles, AlertCircle, ShieldCheck, Users, Receipt } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../types/expense';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Invalid email or password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* Left Feature Showcase (desktop) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-slate-900/60 border-r border-slate-800/80 p-12 flex-col justify-between">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-500 p-[1.5px] shadow-lg shadow-emerald-500/20">
            <div className="w-full h-full rounded-[10.5px] bg-slate-950/90 flex items-center justify-center">
              <Sparkles size={20} className="text-emerald-300" />
            </div>
          </div>
          <div>
            <h1 className="text-2xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-400 tracking-tight">
              FairShare
            </h1>
            <p className="text-xs text-slate-400 font-medium">Roommate Expenses</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <h2 className="text-4xl font-extrabold tracking-tight text-white leading-tight">
            Transparent shared expenses you can actually trust.
          </h2>
          <p className="text-slate-400 leading-relaxed">
            Every roommate logs in with their own account to verify itemized bills, product prices,
            exact splits, and live balances — while keeping private bank details strictly yours.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/80">
              <Receipt size={18} className="text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-bold text-slate-100">Itemized Bill Transparency</p>
                <p className="text-xs text-slate-400">See every product, quantity, unit price, and who split it.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/80">
              <ShieldCheck size={18} className="text-cyan-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-bold text-slate-100">Private Payment Details</p>
                <p className="text-xs text-slate-400">Your bank account & private notes are never visible to others.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/80">
              <Users size={18} className="text-amber-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-bold text-slate-100">Auto-Link Existing History</p>
                <p className="text-xs text-slate-400">When a manual friend registers later, their past splits sync automatically.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          FairShare · Built for bachelors & shared households
        </p>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="flex lg:hidden items-center justify-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-500 p-[1.5px] shadow-lg shadow-emerald-500/20">
              <div className="w-full h-full rounded-[10.5px] bg-slate-950/90 flex items-center justify-center">
                <Sparkles size={18} className="text-emerald-300" />
              </div>
            </div>
            <span className="text-2xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-400 tracking-tight">
              FairShare
            </span>
          </div>

          <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold text-white tracking-tight">Welcome back</h2>
              <p className="text-sm text-slate-400 mt-1">Sign in to access your shared & personal expenses</p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-slate-800/80 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-slate-800/80 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                <LogIn size={17} />
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="text-center text-sm text-slate-400 mt-6">
              New to FairShare?{' '}
              <Link to="/register" className="text-emerald-400 hover:text-emerald-300 font-bold">
                Create account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
