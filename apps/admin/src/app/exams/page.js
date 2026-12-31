'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Plus, RefreshCw, Search, Send, ShieldAlert } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import { Alert, EmptyState, ExamStatusBadge, FilterTabs, Loading, Page, PageHeader } from '@/components/admin/ui';
import { formatDateTime, getExamPhase, plural } from '@/lib/format';
import styles from './exams.module.css';

const PHASE_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'LIVE', label: 'Live' },
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'DRAFT', label: 'Drafts' },
  { key: 'ENDED', label: 'Ended' },
];

function ExamsContent() {
  const { apiFetch } = useAdminApi();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('ALL');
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
        setSuccessMessage('Exam deleted');
      } else {
        await apiFetch(`/api/exam/${confirmAction.examId}/publish`, { method: 'POST' });
        setSuccessMessage('Exam published');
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

  const phases = exams.map(getExamPhase);
  const tabs = PHASE_TABS.map((tab) => ({
    ...tab,
    count: tab.key === 'ALL' ? exams.length : phases.filter((p) => p === tab.key).length,
  }));

  const term = searchTerm.trim().toLowerCase();
  const filteredExams = exams.filter(
    (e, i) =>
      (phaseFilter === 'ALL' || phases[i] === phaseFilter) &&
      (!term || e.title?.toLowerCase().includes(term) || e.referenceNo?.toLowerCase().includes(term))
  );

  return (
    <Page>
      <PageHeader
        title="Exams"
        subtitle="Create a draft, add questions, then publish it for students."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={fetchExams} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Link href="/exams/create" className="btn btn-primary"><Plus size={16} /> New exam</Link>
          </>
        }
      />

      <Alert>{error}</Alert>
      <Alert type="success" floating>{successMessage}</Alert>

      {loading ? (
        <Loading label="Loading exams…" />
      ) : exams.length === 0 ? (
        !error && (
          <EmptyState
            title="No exams yet"
            action={<Link href="/exams/create" className="btn btn-primary">Create an exam</Link>}
          >
            An exam starts as a draft, so nothing is visible to students until you publish it.
          </EmptyState>
        )
      ) : (
        <>
          <div className={styles.toolbar}>
            <FilterTabs tabs={tabs} value={phaseFilter} onChange={setPhaseFilter} label="Filter by status" />
            <div className={styles.search}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search exams"
                placeholder="Search by title or ref ID"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {filteredExams.length === 0 ? (
            <EmptyState title="No matching exams">Try another status or search.</EmptyState>
          ) : (
            <div className={styles.grid}>
              {filteredExams.map((exam) => {
                const questionCount = exam.questions?.length || 0;
                const isDraft = exam.state === 'DRAFT';
                const href = `/exams/${exam.id}`;

                return (
                  <article key={exam.id} className={styles.examCard}>
                    <div className={styles.cardTop}>
                      <ExamStatusBadge exam={exam} />
                      <ReferenceBadge value={exam.referenceNo} />
                    </div>
                    <h2><Link href={href}>{exam.title}</Link></h2>
                    {exam.description && <p className={styles.description}>{exam.description}</p>}

                    <dl className={styles.meta}>
                      <div><dt>Opens</dt><dd>{formatDateTime(exam.startTime)}</dd></div>
                      <div><dt>Closes</dt><dd>{formatDateTime(exam.endTime)}</dd></div>
                      <div><dt>Length</dt><dd>{exam.durationMinutes || 0} min, {plural(questionCount, 'question')}</dd></div>
                    </dl>

                    <div className={styles.cardActions}>
                      {isDraft ? (
                        <>
                          {questionCount === 0 ? (
                            <Link href={`${href}/add-questions`} className="btn btn-primary btn-small">
                              <Plus size={14} /> Add questions
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              onClick={() => setConfirmAction({ type: 'publish', examId: exam.id, title: exam.title })}
                            >
                              <Send size={14} /> Publish
                            </button>
                          )}
                          <Link href={`${href}/edit`} className="btn btn-secondary btn-small">
                            Edit
                          </Link>
                          <button
                            type="button"
                            className="btn btn-danger-quiet btn-small"
                            onClick={() => setConfirmAction({ type: 'delete', examId: exam.id, title: exam.title })}
                          >
                            Delete
                          </button>
                        </>
                      ) : (
                        <>
                          <Link href={`${href}/monitor`} className="btn btn-secondary btn-small">
                            <BarChart3 size={14} /> Monitor
                          </Link>
                          <Link href={`${href}/violations`} className="btn btn-secondary btn-small">
                            <ShieldAlert size={14} /> Violations
                          </Link>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.type === 'publish' ? 'Publish this exam?' : 'Delete this draft?'}
        message={
          confirmAction?.type === 'publish'
            ? `Students will be able to take "${confirmAction?.title}" during its scheduled window. You can't edit or delete it after publishing.`
            : `"${confirmAction?.title}" will be deleted. This can't be undone.`
        }
        confirmLabel={confirmAction?.type === 'publish' ? 'Publish' : 'Delete'}
        variant={confirmAction?.type === 'publish' ? 'primary' : 'danger'}
        isProcessing={isProcessing}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />
    </Page>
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
