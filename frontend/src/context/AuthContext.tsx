import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  AUTH_TOKEN_KEY,
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  setUnauthorizedListener,
} from '../api';
import type { AppUser } from '../types/expense';

interface AuthResult {
  user: AppUser;
  linkedExistingAccount?: boolean;
}

interface AuthContextValue {
  user: AppUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (name: string, email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(AUTH_TOKEN_KEY));
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(localStorage.getItem(AUTH_TOKEN_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedListener(clearSession);
    return () => setUnauthorizedListener(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    const storedToken = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!storedToken) {
      setLoading(false);
      return;
    }

    getMe()
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        setToken(storedToken);
      })
      .catch(() => {
        if (!active) return;
        clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const res = await loginUser({ email, password });
    localStorage.setItem(AUTH_TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
    return { user: res.user, linkedExistingAccount: false };
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      const res = await registerUser({ name, email, password });
      localStorage.setItem(AUTH_TOKEN_KEY, res.token);
      setToken(res.token);
      setUser(res.user);
      return {
        user: res.user,
        linkedExistingAccount: Boolean(res.linkedExistingAccount),
      };
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Ignore network errors on logout and always clear local session
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const profile = await getMe();
    setUser(profile);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
