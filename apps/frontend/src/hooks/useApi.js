'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import { useContext } from 'react';
import { apiFetch } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { AuthContext } from '@/context/AuthContext';

// ============ Auth Hooks ============
export function useSignup() {
  return useMutation({
    mutationFn: (data) =>
      apiFetch('/api/auth/signup', {
        method: 'POST',
        body: data,
        skipAuthRedirect: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: ({ token, body }) =>
      apiFetch(`/api/auth/verify-email/${token}`, {
        method: 'POST',
        body,
        skipAuthRedirect: true,
      }),
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: (data) =>
      apiFetch('/api/auth/resend-verification', {
        method: 'POST',
        body: data,
        skipAuthRedirect: true,
      }),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (data) =>
      apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: data,
        skipAuthRedirect: true,
      }),
  });
}

// ============ Profile Hooks ============
export function useProfile() {
  const { isAuthenticated, isLoading } = useContext(AuthContext);

  return useQuery({
    queryKey: ['profile'],
    queryFn: () => apiFetch('/api/profile/me'),
    retry: 1,
    enabled: !!isAuthenticated && !isLoading,
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (data) =>
      apiFetch('/api/profile/me', {
        method: 'PUT',
        body: data,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

// ============ Exam Hooks ============
export function useLiveExams() {
  const { isAuthenticated, isLoading } = useContext(AuthContext);

  return useQuery({
    queryKey: ['exams', 'live'],
    queryFn: () => apiFetch('/api/exam/live'),
    staleTime: 0,
    refetchOnMount: 'always',
    enabled: !!isAuthenticated && !isLoading,
  });
}

export function useUpcomingExams() {
  const { isAuthenticated, isLoading } = useContext(AuthContext);

  return useQuery({
    queryKey: ['exams', 'upcoming'],
    queryFn: () => apiFetch('/api/exam/upcoming'),
    staleTime: 1000 * 60 * 5,
    enabled: !!isAuthenticated && !isLoading,
  });
}

// ============ Exam Attempt Hooks ============
export function useExamAttempt(examId) {
  return useQuery({
    queryKey: ['exam-attempt', examId],
    queryFn: () => apiFetch(`/api/exam-attempt/${examId}/attempt`),
    enabled: !!examId,
    staleTime: 0,
    gcTime: 0, // never open an attempt from an old copy (its timer would be wrong)
    refetchOnMount: 'always',
    refetchOnReconnect: false, // a refetch re-initialises the page and drops unsaved selections
  });
}

export function useSaveExamAnswer() {
  return useMutation({
    mutationFn: ({ examId, data }) =>
      apiFetch(`/api/exam-attempt/${examId}/save`, {
        method: 'POST',
        body: data,
      }),
  });
}

export function useSubmitExam() {
  return useMutation({
    mutationFn: (examId) =>
      apiFetch(`/api/exam-attempt/${examId}/submit`, {
        method: 'POST',
      }),
  });
}

// ============ Results Hooks ============
export function useMyAttempts() {
  const { isAuthenticated, isLoading } = useContext(AuthContext);

  return useQuery({
    queryKey: ['my-attempts'],
    queryFn: () => apiFetch('/api/result'),
    enabled: !!isAuthenticated && !isLoading,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useExamResults(examId) {
  return useQuery({
    queryKey: ['exam-results', examId],
    queryFn: () => apiFetch(`/api/result/${examId}/analysis`),
    enabled: !!examId,
    // Only a finished result is worth keeping; "not available yet" answers must be re-checked
    staleTime: (query) => (query.state.data?.status === 200 ? 1000 * 60 * 5 : 0),
    refetchInterval: (query) => (query.state.data?.status === 202 ? 5000 : false),
  });
}
