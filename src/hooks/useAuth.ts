import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, getStoredAuthToken, setStoredAuthToken } from '../services/apiClient';
import {
  fetchCurrentUser,
  login as apiLogin,
  LoginPayload,
  logout as apiLogout,
  signup as apiSignup,
  SignUpPayload,
} from '../services/authService';
import { UserProfileResponse } from '../services/apiTypes';

interface AuthContextValue {
  user: UserProfileResponse | null;
  loading: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  login: (payload: LoginPayload) => Promise<boolean>;
  signup: (payload: SignUpPayload) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractAuthError(err: unknown): string {
  if (err instanceof ApiError) {
    return err.detail || err.message;
  }
  return err instanceof Error ? err.message : 'Authentication request failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredAuthToken()));
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    if (!getStoredAuthToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const profile = await fetchCurrentUser();
      setUser(profile);
    } catch {
      setStoredAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (payload: LoginPayload): Promise<boolean> => {
    setAuthError(null);
    setLoading(true);
    try {
      const res = await apiLogin(payload);
      if (!res.access_token) {
        setAuthError('Login did not return a session token.');
        return false;
      }
      const profile = await fetchCurrentUser();
      setUser(profile);
      return true;
    } catch (err) {
      setAuthError(extractAuthError(err));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const signup = useCallback(async (payload: SignUpPayload): Promise<boolean> => {
    setAuthError(null);
    setLoading(true);
    try {
      const res = await apiSignup(payload);
      if (!res.access_token) {
        setAuthError(
          'Account created! Please check your email to confirm before signing in.'
        );
        return false;
      }
      const profile = await fetchCurrentUser();
      setUser(profile);
      return true;
    } catch (err) {
      setAuthError(extractAuthError(err));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    apiLogout();
    setUser(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return React.createElement(
    AuthContext.Provider,
    {
      value: {
        user,
        loading,
        isAuthenticated: Boolean(user),
        authError,
        login,
        signup,
        logout,
        refreshUser,
        clearAuthError,
      },
    },
    children
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
