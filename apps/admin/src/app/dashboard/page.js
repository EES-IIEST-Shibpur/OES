'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus, Sparkles } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, EmptyState, ExamStatusBadge, Loading, Page, PageHeader, StatGrid } from '@/components/admin/ui';
import { formatDateTime, getExamPhase, plural } from '@/lib/format';
import styles from './dashboard.module.css';

const PHASE_ORDER = { LIVE: 0, UPCOMING: 1, DRAFT: 2 };

const describe = (exam, phase) => {
  if (phase === 'LIVE') return `Closes ${formatDateTime(exam.endTime)}`;
  if (phase === 'UPCOMING') return `Opens ${formatDateTime(exam.startTime)}`;
  const count = exam.questions?.length || 0;
  return count === 0 ? 'Needs questions before it can be published' : `${plural(count, 'question')}, ready to publish`;
};

function DashboardContent() {
  const { apiFetch } = useAdminApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const [attempt, setAttempt] = useState(0); // bumped to retry

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      apiFetch('/api/question/all?limit=1'), // only the total is needed
      apiFetch('/api/exam/all'),
    ])
      .then(([questionsRes, examsRes]) => {
        if (cancelled) return;
        setData({
          questionCount: questionsRes.data?.pagination?.totalItems ?? 0,
          exams: examsRes.data?.exams || [],
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [apiFetch, attempt]);

  const retry = () => {
    setError('');
    setAttempt((n) => n + 1);
  };

  const exams = (data?.exams || []).map((exam) => ({ exam, phase: getExamPhase(exam) }));
  const count = (phase) => exams.filter((e) => e.phase === phase).length;
  const active = exams
    .filter((e) => e.phase !== 'ENDED')
    .sort((a, b) => PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase] || new Date(a.exam.startTime) - new Date(b.exam.startTime));

  return (
    <Page>
      <PageHeader
        title="Dashboard"
        subtitle="Exams that are running, coming up, or still need work."
        actions={
          <>
            <Link href="/drafts" className="btn btn-secondary"><Sparkles size={16} /> Extract with AI</Link>
            <Link href="/questions/create" className="btn btn-secondary"><Plus size={16} /> New question</Link>
            <Link href="/exams/create" className="btn btn-primary"><Plus size={16} /> New exam</Link>
          </>
        }
      />

      <Alert>{error}</Alert>

      {data ? (
        <>
          <StatGrid
            stats={[
              { label: 'Live now', value: count('LIVE'), tone: 'green' },
              { label: 'Upcoming', value: count('UPCOMING'), tone: 'blue' },
              { label: 'Drafts', value: count('DRAFT'), tone: 'amber' },
              { label: 'Questions in bank', value: data.questionCount.toLocaleString() },
            ]}
          />

          {active.length === 0 ? (
            <EmptyState
              title="No active exams"
              action={<Link href="/exams/create" className="btn btn-primary">Create an exam</Link>}
            >
              Live, upcoming and draft exams will show up here.
            </EmptyState>
          ) : (
            <ul className={styles.examList}>
              {active.map(({ exam, phase }) => (
                <li key={exam.id}>
                  <Link href={phase === 'LIVE' ? `/exams/${exam.id}/monitor` : `/exams/${exam.id}`}>
                    <span className={styles.badgeCell}><ExamStatusBadge exam={exam} /></span>
                    <span className={styles.examText}>
                      <strong>{exam.title}</strong>
                      <span>{describe(exam, phase)}</span>
                    </span>
                    {phase === 'LIVE' && <span className={styles.hint}>Open monitor</span>}
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : error ? (
        <button type="button" className="btn btn-secondary" style={{ justifySelf: 'start' }} onClick={retry}>Try again</button>
      ) : (
        <Loading label="Loading dashboard…" />
      )}
    </Page>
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
