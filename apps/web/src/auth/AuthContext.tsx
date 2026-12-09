import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  type UserSummary,
} from '../api/client.ts';

interface AuthContextValue {
  user: UserSummary | null;
  loading: boolean;
  alertCount: number;
  setAlertCount: React.Dispatch<React.SetStateAction<number>>;
  refreshAlerts: () => Promise<void>;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserSummary>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [alertCount, setAlertCount] = useState(0);

  const refreshAlertsFor = useCallback(async (currentUser: UserSummary | null) => {
    if (!currentUser || currentUser.role !== 'program_officer') {
      setAlertCount(0);
      return;
    }
    try {
      const data = await apiRequest<{ activeCount: number }>('/alerts');
      setAlertCount(data.activeCount || 0);
    } catch {
      // Ignore transient alert failures
    }
  }, []);

  const loadSession = useCallback(async () => {
    if (!getStoredToken()) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ user: UserSummary }>('/auth/me');
      setUser(data.user);
      await refreshAlertsFor(data.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshAlertsFor]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email: string, password: string): Promise<UserSummary> => {
    const data = await apiRequest<{ token: string; user: UserSummary }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setStoredToken(data.token);
    const meData = await apiRequest<{ user: UserSummary }>('/auth/me');
    setUser(meData.user);
    await refreshAlertsFor(meData.user);
    return meData.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setAlertCount(0);
  };

  const refreshUser = async () => {
    try {
      const data = await apiRequest<{ user: UserSummary }>('/auth/me');
      setUser(data.user);
      await refreshAlertsFor(data.user);
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        alertCount,
        setAlertCount,
        refreshAlerts: () => refreshAlertsFor(user),
        refreshUser,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
