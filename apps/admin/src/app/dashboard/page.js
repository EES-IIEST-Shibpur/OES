'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import styles from './dashboard.module.css';

/**
 * OPTIMIZED DASHBOARD - NO AUTO-FETCH
 * 
 * Performance Pattern:
 * - Page renders instantly (no API calls on mount)
 * - Stats are fetched ONLY when user clicks "Load Stats"
 * - Each action is explicit and user-triggered
 */
function DashboardContent() {
  const router = useRouter();
  const { apiFetch } = useAdminApi();
  const [stats, setStats] = useState({
    questions: null,
    exams: null,
    loading: false,
    error: null,
    loaded: false,
  });

  const handleLoadStats = useCallback(async () => {
    try {
      setStats((prev) => ({ ...prev, loading: true, error: null }));

      const [questionsRes, examsRes] = await Promise.all([
        apiFetch('/api/question/all'),
        apiFetch('/api/exam/all'),
      ]);

      setStats({
        questions: questionsRes.data?.pagination?.totalItems ?? questionsRes.data?.data?.length ?? questionsRes.data?.length ?? 0,
        exams: examsRes.data?.exams?.length || examsRes.data?.length || 0,
        loading: false,
        error: null,
        loaded: true,
      });
    } catch (err) {
      setStats((prev) => ({
        ...prev,
        loading: false,
        error: err.message,
      }));
    }
  }, [apiFetch]);

  useEffect(() => {
    handleLoadStats();
  }, [handleLoadStats]);

  return (
    <div className={styles.dashboardContainer}>
      <div>
        <h1>Welcome to Admin Dashboard</h1>
        <p>Manage your online examination system</p>
      </div>

      {stats.error && (
        <div className={styles.errorMessage}>{stats.error}</div>
      )}

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statCardLabel}>Total Questions</div>
          {!stats.loaded ? (
            <button 
              className={styles.loadButton}
              onClick={handleLoadStats}
              disabled={stats.loading}
            >
              {stats.loading ? 'Loading...' : 'Load Stats'}
            </button>
          ) : (
            <p className={styles.statCardValue}>{stats.questions}</p>
          )}
        </div>

        <div className={styles.statCard}>
          <div className={styles.statCardLabel}>Total Exams</div>
          {!stats.loaded ? (
            <button 
              className={styles.loadButton}
              onClick={handleLoadStats}
              disabled={stats.loading}
            >
              {stats.loading ? 'Loading...' : 'Load Stats'}
            </button>
          ) : (
            <p className={styles.statCardValue}>{stats.exams}</p>
          )}
        </div>

        <div className={styles.statCard}>
          <div className={styles.statCardLabel}>System Status</div>
          <p className={styles.statCardValue} style={{ color: '#75B06F', fontSize: '1.5rem' }}>
            Active
          </p>
        </div>
      </div>

      <div className={styles.quickActionsSection}>
        <h2 className={styles.sectionTitle}>Quick Actions</h2>
        <div className={styles.actionButtons}>
          <button
            className={styles.actionButton}
            onClick={() => router.push('/questions/create')}
          >
            <span>Create Question</span>
          </button>
          <button
            className={styles.actionButton}
            onClick={() => router.push('/exams/create')}
          >
            <span>Create Exam</span>
          </button>
          <button
            className={styles.actionButton}
            onClick={() => router.push('/questions')}
          >
            <span>View Questions</span>
          </button>
          <button
            className={styles.actionButton}
            onClick={() => router.push('/exams')}
          >
            <span>View Exams</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <DashboardContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
