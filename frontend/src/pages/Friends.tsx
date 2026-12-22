import React, { useState, useEffect, useCallback } from 'react';
import {
  getFriends,
  getRegisteredUsers,
  createUser,
  linkRegisteredFriend,
  removeFriend,
} from '../api';
import {
  Users,
  UserPlus,
  Search,
  ShieldCheck,
  Clock,
  Check,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { extractApiError, getInitials } from '../types/expense';
import type { AppUser } from '../types/expense';

export default function Friends() {
  const [friends, setFriends] = useState<AppUser[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<AppUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'MY_FRIENDS' | 'DISCOVER'>('MY_FRIENDS');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadFriends = useCallback(() => {
    getFriends()
      .then((data) => setFriends(Array.isArray(data) ? data : []))
      .catch(console.error);
  }, []);

  const loadRegistered = useCallback((query: string) => {
    getRegisteredUsers(query)
      .then((data) => setRegisteredUsers(Array.isArray(data) ? data : []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    loadFriends();
  }, [loadFriends]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRegistered(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, loadRegistered]);

  const showSuccess = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(null), 4000);
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!name.trim() || !email.trim()) return;

    setSubmitting(true);
    try {
      const added: AppUser = await createUser({
        name: name.trim(),
        email: email.trim(),
      });
      setName('');
      setEmail('');
      loadFriends();
      loadRegistered(searchQuery);
      if (added.isAuthorizedUser) {
        showSuccess(
          `${added.name} already has a registered account — linked seamlessly to your friends!`
        );
      } else {
        showSuccess(
          `Added ${added.name} as a manual friend. They'll auto-link when they register with ${added.email}.`
        );
      }
    } catch (err) {
      setError(extractApiError(err, 'Error adding friend.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkRegistered = async (target: AppUser) => {
    setError(null);
    try {
      await linkRegisteredFriend(target.id);
      loadFriends();
      loadRegistered(searchQuery);
      showSuccess(`Added ${target.name} to your friends!`);
    } catch (err) {
      setError(extractApiError(err, 'Error linking registered user.'));
    }
  };

  const handleRemoveFriend = async (friend: AppUser) => {
    if (
      !window.confirm(
        `Remove ${friend.name} from your friends list? Past shared expenses and balances remain intact.`
      )
    ) {
      return;
    }
    try {
      await removeFriend(friend.id);
      loadFriends();
      loadRegistered(searchQuery);
    } catch (err) {
      setError(extractApiError(err, 'Error removing friend.'));
    }
  };

  const authorizedCount = friends.filter((f) => f.isAuthorizedUser).length;
  const manualCount = friends.length - authorizedCount;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Friends</h1>
        <p className="text-slate-400 text-sm mt-1">
          Connect with registered roommates or add friends manually — accounts auto-link when they sign up
        </p>
      </header>

      {message && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={17} className="shrink-0 text-emerald-400" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm font-medium flex items-center gap-2">
          <AlertCircle size={17} className="shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Friend Manually */}
        <div className="lg:col-span-1 bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl p-4 sm:p-6 shadow-xl h-fit">
          <h2 className="text-lg sm:text-xl font-bold mb-1 flex items-center">
            <UserPlus className="mr-2 text-emerald-400" size={20} /> Add Friend Manually
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            If this email hasn&apos;t registered yet, it will be marked as{' '}
            <strong className="text-amber-300">Manual</strong> and linked automatically later.
          </p>
          <form onSubmit={handleAddManual} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rahul Verma"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul@example.com"
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50 text-slate-950 py-2.5 rounded-xl font-extrabold text-sm transition-all active:scale-[0.98]"
            >
              {submitting ? 'Adding...' : 'Add Friend'}
            </button>
          </form>
        </div>

        {/* Friends & Registered Users Discovery */}
        <div className="lg:col-span-2 bg-slate-900/85 backdrop-blur-sm border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden flex flex-col">
          <div className="p-4 sm:p-5 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700 w-fit">
              <button
                type="button"
                onClick={() => setActiveTab('MY_FRIENDS')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  activeTab === 'MY_FRIENDS'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users size={14} />
                My Friends ({friends.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('DISCOVER')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  activeTab === 'DISCOVER'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Search size={14} />
                Find Registered
              </button>
            </div>

            {activeTab === 'MY_FRIENDS' && friends.length > 0 && (
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <ShieldCheck size={13} />
                  {authorizedCount} registered
                </span>
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <Clock size={13} />
                  {manualCount} manual
                </span>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-6 flex-1">
            {activeTab === 'MY_FRIENDS' ? (
              friends.length === 0 ? (
                <div className="p-10 rounded-2xl border border-dashed border-slate-700 bg-slate-800/20 text-center space-y-2">
                  <p className="text-slate-300 font-semibold text-sm">No friends added yet</p>
                  <p className="text-slate-500 text-xs">
                    Add a friend manually on the left or switch to{' '}
                    <button
                      type="button"
                      onClick={() => setActiveTab('DISCOVER')}
                      className="text-cyan-400 font-bold underline"
                    >
                      Find Registered
                    </button>{' '}
                    to connect with existing users.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {friends.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 hover:border-slate-600 transition-colors"
                    >
                      <div className="flex items-center space-x-3 sm:space-x-4 min-w-0">
                        <div
                          className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-sm border ${
                            u.isAuthorizedUser
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {getInitials(u.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-sm sm:text-base text-white truncate">
                              {u.name}
                            </p>
                            {u.isAuthorizedUser ? (
                              <span
                                title="isAuthorizedUser = true"
                                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              >
                                <ShieldCheck size={10} />
                                Registered
                              </span>
                            ) : (
                              <span
                                title="isAuthorizedUser = false"
                                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30"
                              >
                                <Clock size={10} />
                                Manual
                              </span>
                            )}
                          </div>
                          <p className="text-slate-400 text-xs truncate mt-0.5">{u.email}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveFriend(u)}
                        title="Remove friend"
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search registered users by name or email..."
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>

                {registeredUsers.length === 0 ? (
                  <div className="p-8 rounded-2xl border border-dashed border-slate-700 bg-slate-800/20 text-center text-xs text-slate-400">
                    No other registered users found matching your search.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {registeredUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 shrink-0 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center justify-center font-bold text-sm">
                            {getInitials(u.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-sm text-white truncate">{u.name}</p>
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                <ShieldCheck size={10} />
                                Registered
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 truncate mt-0.5">{u.email}</p>
                          </div>
                        </div>

                        {u.isAlreadyFriend ? (
                          <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <Check size={13} />
                            Added
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleLinkRegistered(u)}
                            className="shrink-0 inline-flex items-center gap-1 text-xs font-bold px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 transition-colors"
                          >
                            <UserPlus size={13} />
                            Add Friend
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
