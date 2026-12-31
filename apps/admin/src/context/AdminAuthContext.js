'use client';

import { createContext, useState, useCallback, useEffect } from 'react';
import axios from 'axios';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const AdminAuthContext = createContext(null);

/**
 * PRODUCTION-GRADE AUTH CONTEXT
 * 
 * Principles:
 * 1. Backend is single source of truth
 * 2. Call /api/profile/me ONCE on mount only
 * 3. Never infer auth from cookies (they're HttpOnly)
 * 4. Login updates state immediately after success
 * 5. Logout forces hard refresh to clear all state
 */
export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);

  /**
   * Check auth status ONCE on mount
   * This is the ONLY place where we call /api/profile/me automatically
   */
  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        const response = await axiosInstance.get('/api/profile/me');
        
        if (isMounted) {
          const userData = response.data.data || response.data;
          if (userData?.role === 'ADMIN') {
            setAdmin(userData);
          } else {
            setAdmin(null);
            setError('Access denied. Admin privileges required.');
          }
          setIsInitialized(true);
          setIsLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          // Expected for non-authenticated users
          const status = err.response?.status;
          if (![401, 403, 404].includes(status)) {
            console.error('[Auth] Unexpected error during init:', err);
          }
          setAdmin(null);
          setIsInitialized(true);
          setIsLoading(false);
        }
      }
    };

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []); // Empty deps - run ONCE

  /**
   * Login: Call backend, update state synchronously
   * Returns { success: boolean, redirect?: string }
   */
  const login = useCallback(async (email, password) => {
    setError(null);

    try {
      const response = await axiosInstance.post('/api/auth/login', {
        email,
        password,
      });

      // Backend sets HttpOnly cookie automatically
      const userData = response.data.admin || response.data.user || response.data.data;

      if (userData?.role !== 'ADMIN') {
        try {
          await axiosInstance.post('/api/auth/logout');
        } catch {}
        const message = 'Access denied. Admin privileges required.';
        setAdmin(null);
        setError(message);
        return { success: false, error: message };
      }

      // Update state immediately
      setAdmin(userData);

      return { success: true };
    } catch (err) {
      const message = err.response
        ? err.response.data?.message || 'Login failed'
        : "Can't reach the server. Check your connection and try again.";
      setError(message);
      return { success: false, error: message };
    }
  }, []);

  /**
   * Logout: Clear backend session, then force page reload
   * Hard refresh ensures all state is cleared (React + cookies)
   */
  const logout = useCallback(async () => {
    try {
      await axiosInstance.post('/api/auth/logout');
    } catch (err) {
      console.error('[Auth] Logout request failed:', err);
    }
    
    // Clear local state
    setAdmin(null);
    setError(null);
    
    // Force hard refresh to /login (clears all JS state)
    window.location.href = '/login';
  }, []);

  const value = {
    admin,
    isLoading,
    isInitialized,
    error,
    login,
    logout,
    isAuthenticated: !!admin,
  };

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}