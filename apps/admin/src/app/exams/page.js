'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, RefreshCw, Eye, Pencil, Send, Trash2, Calendar, Clock, FileQuestion } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import styles from './exams.module.css';

const STATUS_TABS = ['ALL', 'DRAFT', 'PUBLISHED', 'CLOSED'];

function ExamsContent() {
  const router = useRouter();
  const { apiFetch } = useAdminApi();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [confirmAction, setConfirmAction] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchExams = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await apiFetch('/api/exam/all');
      setExams(res.data?.exams || res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setIsProcessing(true);
    setError('');
    try {
      if (confirmAction.type === 'delete') {
        await apiFetch(`/api/exam/${confirmAction.examId}`, { method: 'DELETE' });
        setExams((prev) => prev.filter((e) => e.id !== confirmAction.examId));
        setSuccessMessage('Exam deleted successfully');
      } else {
        await apiFetch(`/api/exam/${confirmAction.examId}/publish`, { method: 'POST' });
        setSuccessMessage('Exam published successfully');
        await fetchExams();
      }
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
      setConfirmAction(null);
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const draftCount = exams.filter((e) => e.state === 'DRAFT').length;
  const publishedCount = exams.filter((e) => e.state === 'PUBLISHED').length;
  const closedCount = exams.filter((e) => e.state === 'CLOSED').length;

  const filteredExams = exams.filter((e) => {
    const term = searchTerm.toLowerCase();
    const matchesStatus = statusFilter === 'ALL' || e.state === statusFilter;
    const matchesSearch =
      !searchTerm ||
      e.title?.toLowerCase().includes(term) ||
      e.referenceNo?.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className={styles.examsContainer}>
      <div className={styles.examsHeader}>
        <div className={styles.examsTitle}>
          <h1>Manage Exams</h1>
          <p>Create drafts, assign questions, and publish exams for students</p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={fetchExams}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className={styles.createButton}
            onClick={() => router.push('/exams/create')}
          >
            <Plus size={17} />
            Create Exam
          </button>
        </div>
      </div>

      {error && <div className={styles.errorAlert}>{error}</div>}
      {successMessage && <div className={styles.successAlert}>{successMessage}</div>}

      {/* Stats Summary */}
      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Total Exams</div>
          <div className={styles.statValue}>{exams.length}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Drafts</div>
          <div className={styles.statValue} style={{ color: '#b45309' }}>{draftCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Published</div>
          <div className={styles.statValue} style={{ color: '#15803d' }}>{publishedCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Closed</div>
          <div className={styles.statValue} style={{ color: '#b91c1c' }}>{closedCount}</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.statusTabs}>
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`${styles.statusTab} ${statusFilter === tab ? styles.statusTabActive : ''}`}
            >
              {tab === 'ALL' ? `All (${exams.length})` : tab === 'DRAFT' ? `Draft (${draftCount})` : tab === 'PUBLISHED' ? `Published (${publishedCount})` : `Closed (${closedCount})`}
            </button>
          ))}
        </div>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Search by title or Ref ID (EX-00001)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.loadingSpinner} />
          <span>Loading exams...</span>
        </div>
      ) : exams.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyStateIcon}>📝</div>
          <p className={styles.emptyStateText}>No exams yet. Create your first exam to get started.</p>
          <button
            type="button"
            className={styles.emptyStateButton}
            onClick={() => router.push('/exams/create')}
          >
            <Plus size={16} />
            Create First Exam
          </button>
        </div>
      ) : filteredExams.length === 0 ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyStateText}>No exams match your current filter.</p>
        </div>
      ) : (
        <div className={styles.examsGrid}>
          {filteredExams.map((exam) => {
            const qCount = exam.questions?.length || 0;
            const isDraft = exam.state === 'DRAFT';
            const canPublish = isDraft && qCount > 0;

            return (
              <div key={exam.id} className={styles.examCard}>
                <div className={styles.examCardHeader}>
                  <div className={styles.cardTopRow}>
                    <ReferenceBadge value={exam.referenceNo} />
                    <span
                      className={`${styles.statusBadge} ${
                        exam.state === 'PUBLISHED'
                          ? styles.statusPublished
                          : exam.state === 'CLOSED'
                            ? styles.statusClosed
                            : styles.statusDraft
                      }`}
                    >
                      {exam.state}
                    </span>
                  </div>
                  <h3 className={styles.examCardTitle}>{exam.title}</h3>
                  <p className={styles.examCardDescription}>{exam.description || 'No description provided.'}</p>
                </div>

                <div className={styles.examCardBody}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaBox}>
                      <div className={styles.metaLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Clock size={12} /> Duration
                      </div>
                      <div className={styles.metaValue}>{exam.durationMinutes || 0} min</div>
                    </div>
                    <div className={styles.metaBox}>
                      <div className={styles.metaLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <FileQuestion size={12} /> Questions
                      </div>
                      <div className={styles.metaValue}>{qCount}</div>
                    </div>
                    <div className={styles.metaBox}>
                      <div className={styles.metaLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Calendar size={12} /> Starts
                      </div>
                      <div className={styles.metaValue}>{formatDateTime(exam.startTime)}</div>
                    </div>
                    <div className={styles.metaBox}>
                      <div className={styles.metaLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Calendar size={12} /> Ends
                      </div>
                      <div className={styles.metaValue}>{formatDateTime(exam.endTime)}</div>
                    </div>
                  </div>

                  {isDraft && (
                    <div className={`${styles.readyHint} ${qCount === 0 ? styles.hintWarning : styles.hintReady}`}>
                      {qCount === 0
                        ? 'Next step: Open exam to add at least 1 question before publishing.'
                        : `Ready to publish (${qCount} question${qCount === 1 ? '' : 's'} attached).`}
                    </div>
                  )}
                </div>

                <div className={styles.examCardFooter}>
                  <button
                    type="button"
                    className={`${styles.cardButton} ${styles.viewButton}`}
                    onClick={() => router.push(`/exams/${exam.id}`)}
                  >
                    <Eye size={14} /> Manage
                  </button>
                  <button
                    type="button"
                    className={`${styles.cardButton} ${styles.editButton}`}
                    onClick={() => router.push(`/exams/${exam.id}/edit`)}
                    disabled={!isDraft}
                    title={!isDraft ? 'Published exams cannot be edited' : 'Edit exam details'}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                  {isDraft && (
                    <button
                      type="button"
                      className={`${styles.cardButton} ${styles.publishButton}`}
                      disabled={!canPublish}
                      title={!canPublish ? 'Add at least 1 question before publishing' : 'Publish exam'}
                      onClick={() => setConfirmAction({ type: 'publish', examId: exam.id, title: exam.title })}
                    >
                      <Send size={14} /> Publish
                    </button>
                  )}
                  <button
                    type="button"
                    className={`${styles.cardButton} ${styles.deleteButton}`}
                    onClick={() => setConfirmAction({ type: 'delete', examId: exam.id, title: exam.title })}
                    disabled={!isDraft}
                    title={!isDraft ? 'Only draft exams can be deleted' : 'Delete draft exam'}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.type === 'publish' ? 'Publish Exam' : 'Delete Exam'}
        message={
          confirmAction?.type === 'publish'
            ? `Publish "${confirmAction?.title || 'this exam'}"? Once published, it cannot be edited or deleted.`
            : `Delete draft exam "${confirmAction?.title || 'this exam'}"? This action cannot be undone.`
        }
        confirmLabel={confirmAction?.type === 'publish' ? 'Publish' : 'Delete'}
        variant={confirmAction?.type === 'publish' ? 'primary' : 'danger'}
        isProcessing={isProcessing}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

export default function ExamsPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <ExamsContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
