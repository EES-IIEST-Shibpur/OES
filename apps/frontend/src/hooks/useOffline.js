"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { isNetworkError } from '@/utils/errorHandler';

/**
 * Hook to manage offline state and retry logic
 * Stores failed saves locally and retries when connection is restored
 */
export function useOfflineQueue(examId) {
  const storageKey = examId ? `pendingAnswers:${examId}` : 'pendingAnswers';
  const [isOnline, setIsOnline] = useState(true);
  const [pendingAnswers, setPendingAnswers] = useState([]);

  // Sync actual online/offline status on mount and subscribe to changes
  useEffect(() => {
    const syncOnlineStatus = () => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    queueMicrotask(syncOnlineStatus);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Add answer to pending queue
  const queueAnswer = useCallback((targetExamId, questionId, answerData) => {
    const key = targetExamId ? `pendingAnswers:${targetExamId}` : storageKey;
    setPendingAnswers((prev) => {
      const filtered = prev.filter(a => a.questionId !== questionId);
      return [...filtered, { examId: targetExamId, questionId, data: answerData, timestamp: Date.now() }];
    });

    try {
      const stored = JSON.parse(localStorage.getItem(key) || '{}');
      stored[questionId] = answerData;
      localStorage.setItem(key, JSON.stringify(stored));
    } catch (e) {
      console.error('Failed to store pending answers:', e);
    }
  }, [storageKey]);

  // Clear pending answer
  const clearPending = useCallback((questionId) => {
    setPendingAnswers((prev) => prev.filter(a => a.questionId !== questionId));

    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
      delete stored[questionId];
      localStorage.setItem(storageKey, JSON.stringify(stored));
    } catch (e) {
      console.error('Failed to clear pending answers:', e);
    }
  }, [storageKey]);

  // Load pending answers from localStorage
  const loadPendingAnswers = useCallback(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return stored;
    } catch (e) {
      console.error('Failed to load pending answers:', e);
      return {};
    }
  }, [storageKey]);

  // Clear all pending answers
  const clearAllPending = useCallback(() => {
    setPendingAnswers([]);
    try {
      localStorage.removeItem(storageKey);
    } catch (e) {
      console.error('Failed to clear all pending answers:', e);
    }
  }, [storageKey]);

  return {
    isOnline,
    pendingAnswers,
    queueAnswer,
    clearPending,
    loadPendingAnswers,
    clearAllPending,
  };
}

/**
 * Hook to handle automatic retry with exponential backoff
 */
export function useRetry() {
  const retryTimeoutRef = useRef(null);

  const retry = useCallback((fn, options = {}) => {
    const { maxAttempts = 3, initialDelay = 1000, maxDelay = 10000 } = options;
    let attempt = 0;

    const executeRetry = async () => {
      try {
        attempt++;
        return await fn();
      } catch (error) {
        if (attempt >= maxAttempts || !isNetworkError(error)) {
          throw error;
        }

        // Exponential backoff
        const delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
        
        return new Promise((resolve, reject) => {
          retryTimeoutRef.current = setTimeout(() => {
            executeRetry().then(resolve).catch(reject);
          }, delay);
        });
      }
    };

    return executeRetry();
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  return { retry };
}
