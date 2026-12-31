'use client';

import { createContext, useState, useCallback, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Check authentication status on mount using httpOnly cookie as source of truth
  useEffect(() => {
    let active = true;

    const checkAuth = async () => {
      try {
        const result = await apiFetch('/api/profile/me', {
          skipAuthRedirect: true,
        });

        if (!active) return;

        if (result.ok && result.data) {
          // /api/profile/me wraps the user in { message, data }
          setUser({ data: result.data.data ?? result.data });
          setIsAuthenticated(true);
          try {
            window.localStorage.setItem('oes_auth', '1');
          } catch {}
        } else {
          setUser(null);
          setIsAuthenticated(false);
          try {
            window.localStorage.removeItem('oes_auth');
          } catch {}
        }
      } catch (err) {
        if (!active) return;
        console.error('Failed to check auth:', err);
        setUser(null);
        setIsAuthenticated(false);
        try {
          window.localStorage.removeItem('oes_auth');
        } catch {}
      } finally {
        if (active) setIsLoading(false);
      }
    };

    checkAuth();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback((userData) => {
    // Never show a previous user's cached data
    queryClient.clear();
    // No need to store token - it's in httpOnly cookie
    setUser({ data: userData });
    setIsAuthenticated(true);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('oes_auth', '1');
      }
    } catch {}
  }, []);

  const logout = useCallback(async () => {
    try {
      // Call backend logout to clear cookie
      await apiFetch('/api/auth/logout', { 
        method: 'POST',
        skipAuthRedirect: true 
      });
    } catch (err) {
      console.error('Logout error:', err);
    }
    
    setUser(null);
    setIsAuthenticated(false);
    queryClient.clear();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('oes_auth');
      }
    } catch {}
  }, []);

  const value = {
    user,
    isLoading,
    login,
    logout,
    isAuthenticated,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
