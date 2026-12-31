'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, Badge, FilterTabs, Loading, Page, PageHeader, StatGrid } from '@/components/admin/ui';
import { Modal } from '@/components/admin/Modal';

const STATUS = {
  IN_PROGRESS: { label: 'In progress', tone: 'blue' },
  SUBMITTED: { label: 'Submitted', tone: 'green' },
  AUTO_SUBMITTED: { label: 'Auto-submitted', tone: 'amber' },
  DISQUALIFIED: { label: 'Disqualified', tone: 'red' },
};

const ACTIONS = {
  'extend-time': { title: 'Add extra time', confirm: 'Add time', effect: 'Their timer will be extended right away.' },
  'reset-session': { title: 'Unlock this attempt?', confirm: 'Unlock', effect: 'They can continue on another device or browser.' },
  'force-submit': { title: 'Submit this attempt now?', confirm: 'Submit attempt', effect: "Their exam ends now with the answers saved so far. This can't be undone." },
  disqualify: { title: 'Disqualify this candidate?', confirm: 'Disqualify', effect: 'They will be removed from the exam.' },
};

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'IN_PROGRESS', label: 'In progress' },
  { key: 'FLAGGED', label: 'Flagged' },
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'AUTO_SUBMITTED', label: 'Auto-submitted' },
  { key: 'DISQUALIFIED', label: 'Disqualified' },
];

function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function LiveMonitorContent() {
  const params = useParams();
  const { apiFetch } = useAdminApi();

  const [exam, setExam] = useState(null);
  const [summary, setSummary] = useState({
    total: 0,
    inProgress: 0,
    submitted: 0,
    autoSubmitted: 0,
    disqualified: 0,
    flagged: 0,
  });
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Action modal state
  // { type: 'force-submit' | 'disqualify' | 'extend-time' | 'reset-session', attempt }
  const [activeAction, setActiveAction] = useState(null);
  const [reason, setReason] = useState('');
  const [extendMinutes, setExtendMinutes] = useState(5);
  const [submitting, setSubmitting] = useState(false);

  const fetchMonitor = useCallback(
    async (silent = false) => {
      if (!params.examId) return;
      try {
        if (silent) setRefreshing(true);
        else setLoading(true);
        setError('');

        const res = await apiFetch(`/api/exam-attempt/${params.examId}/monitor`);
        setExam(res.data?.exam || null);
        setSummary(res.data?.summary || {});
        setAttempts(res.data?.attempts || []);
        setLastUpdated(new Date());
      } catch (err) {
        setError(err.message || 'Failed to load live monitor');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [params.examId, apiFetch]
  );

  useEffect(() => {
    fetchMonitor(false);
  }, [fetchMonitor]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      if (document.hidden) return; // Don't query the server for a tab nobody is looking at
      fetchMonitor(true);
    }, 10000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchMonitor]);

  const showNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleConfirmAction = async () => {
    if (!activeAction || submitting) return;
    const { type, attempt } = activeAction;
    setSubmitting(true);
    setError('');
    try {
      let res;
      if (type === 'force-submit') {
        res = await apiFetch(`/api/exam-attempt/${params.examId}/attempts/${attempt.attemptId}/force-submit`, {
          method: 'POST',
        });
      } else if (type === 'disqualify') {
        res = await apiFetch(`/api/exam-attempt/${params.examId}/attempts/${attempt.attemptId}/disqualify`, {
          method: 'POST',
          body: { reason: reason.trim() || 'Removed by admin for exam policy violation' },
        });
      } else if (type === 'extend-time') {
        res = await apiFetch(`/api/exam-attempt/${params.examId}/attempts/${attempt.attemptId}/extend-time`, {
          method: 'POST',
          body: { minutes: Number(extendMinutes) },
        });
      } else if (type === 'reset-session') {
        res = await apiFetch(`/api/exam-attempt/${params.examId}/attempts/${attempt.attemptId}/reset-session`, {
          method: 'POST',
        });
      }
      showNotice(res?.data?.message || 'Action completed');
      setActiveAction(null);
      setReason('');
      setExtendMinutes(5);
      await fetchMonitor(true);
    } catch (err) {
      setError(err.message || 'Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAttempts = attempts.filter((row) => {
    if (statusFilter === 'FLAGGED' && !row.isFlagged) return false;
    if (statusFilter !== 'ALL' && statusFilter !== 'FLAGGED' && row.status !== statusFilter) {
      return false;
    }
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      row.fullName?.toLowerCase().includes(q) ||
      row.email?.toLowerCase().includes(q) ||
      row.enrollmentNo?.toLowerCase().includes(q) ||
      row.department?.toLowerCase().includes(q)
    );
  });

  if (loading) return <Loading label="Loading monitor…" />;

  return (
    <Page>
      <PageHeader
        title="Live monitor"
        subtitle={exam?.title && `${exam.title} · ${exam.durationMinutes} min · ${exam.totalQuestions} questions`}
        referenceNo={exam?.referenceNo}
        backHref={`/exams/${params.examId}`}
        backLabel="Back to exam"
        actions={
          <>
            <Link href={`/exams/${params.examId}/violations`} className="btn btn-secondary">
              <ShieldAlert size={15} /> Violations
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => fetchMonitor(true)} disabled={refreshing}>
              <RefreshCw size={15} /> Refresh
            </button>
          </>
        }
      />

      <Alert>{error}</Alert>
      <Alert type="success" floating>{notice}</Alert>

      <StatGrid
        stats={[
          { label: 'Joined', value: summary.total || 0 },
          { label: 'In progress', value: summary.inProgress || 0, tone: 'blue' },
          { label: 'Submitted', value: summary.submitted || 0, tone: 'green' },
          { label: 'Auto-submitted', value: summary.autoSubmitted || 0, tone: 'amber' },
          { label: 'Flagged', value: summary.flagged || 0, tone: 'amber' },
          { label: 'Disqualified', value: summary.disqualified || 0, tone: 'red' },
        ]}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <FilterTabs tabs={FILTERS} value={statusFilter} onChange={setStatusFilter} label="Filter by status" />
        <input
          type="search"
          aria-label="Search candidates"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email or enrollment no."
          style={{ maxWidth: '300px' }}
        />
      </div>

      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', width: 'fit-content', fontSize: '0.875rem', color: 'var(--gray-600)', cursor: 'pointer' }}>
        <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
        Refresh every 10 seconds
        {lastUpdated && ` (last updated ${lastUpdated.toLocaleTimeString()})`}
      </label>

      {/* Candidates Table */}
      <div className="card card-flush">
        {filteredAttempts.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#6b7280' }}>
            {attempts.length === 0
              ? 'No candidates have started this exam yet.'
              : 'No candidates match your current filter.'}
          </div>
        ) : (
          <div>
            <table className="stack-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Status</th>
                  <th>Progress</th>
                  <th>Time left</th>
                  <th>Warnings</th>
                  <th>Network</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttempts.map((row) => {
                  const status = STATUS[row.status] || { label: row.status };
                  const isLive = row.status === 'IN_PROGRESS';

                  return (
                    <tr key={row.attemptId}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#111827' }}>{row.fullName}</div>
                        <div style={{ fontSize: '0.79rem', color: '#6b7280' }}>{row.email}</div>
                        {(row.enrollmentNo || row.department) && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--gray-500)', marginTop: '0.1rem' }}>
                            {[row.enrollmentNo, row.department].filter(Boolean).join(' • ')}
                          </div>
                        )}
                      </td>

                      <td data-label="Status" style={{ whiteSpace: 'nowrap' }}>
                        <Badge tone={status.tone}>{status.label}</Badge>
                        {row.disqualificationReason && (
                          <div style={{ fontSize: '0.72rem', color: '#991b1b', marginTop: '0.2rem', maxWidth: '180px' }}>
                            {row.disqualificationReason}
                          </div>
                        )}
                      </td>

                      <td data-label="Progress" style={{ whiteSpace: 'nowrap', color: '#111827', fontWeight: 600 }}>
                        {row.answeredCount}/{row.totalQuestions}
                      </td>

                      <td data-label="Time left" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: '#374151' }}>
                        {isLive ? formatDuration(row.remainingSeconds) : '—'}
                        {row.extraTimeMinutes > 0 && (
                          <span style={{ marginLeft: '0.35rem', fontFamily: 'sans-serif', fontSize: '0.7rem', fontWeight: 700, color: '#1e40af', background: '#dbeafe', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
                            +{row.extraTimeMinutes}m
                          </span>
                        )}
                      </td>

                      <td data-label="Warnings" style={{ whiteSpace: 'nowrap' }}>
                        {row.violationCount > 0 || row.isFlagged ? (
                          <Badge tone={row.violationCount >= 3 ? 'red' : 'amber'}>
                            {row.violationCount} warning{row.violationCount === 1 ? '' : 's'}
                          </Badge>
                        ) : (
                          <span style={{ color: 'var(--gray-500)', fontSize: '0.78rem' }}>None</span>
                        )}
                      </td>

                      <td data-label="Network" style={{ fontSize: '0.76rem', color: '#6b7280' }}>
                        <div style={{ fontFamily: 'monospace' }}>{row.lastIp || row.startIp || '—'}</div>
                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                          {row.ipChanged && (
                            <span style={{ background: '#e0e7ff', color: '#3730a3', padding: '0.08rem 0.35rem', borderRadius: '4px', fontWeight: 600 }}>
                              IP changed
                            </span>
                          )}
                          {row.uaChanged && (
                            <span style={{ background: '#e0e7ff', color: '#3730a3', padding: '0.08rem 0.35rem', borderRadius: '4px', fontWeight: 600 }}>
                              Device changed
                            </span>
                          )}
                          {isLive && row.hasSessionLock && (
                            <span style={{ background: '#f3f4f6', color: '#374151', padding: '0.08rem 0.35rem', borderRadius: '4px' }}>
                              Locked
                            </span>
                          )}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {isLive && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setExtendMinutes(5);
                                  setActiveAction({ type: 'extend-time', attempt: row });
                                }}
                                className="btn btn-secondary btn-small"
                                title="Extend candidate time"
                              >
                                Add time
                              </button>
                              {row.hasSessionLock && (
                                <button
                                  type="button"
                                  onClick={() => setActiveAction({ type: 'reset-session', attempt: row })}
                                  className="btn btn-secondary btn-small"
                                  title="Clear device lock so candidate can resume after crash"
                                >
                                  Unlock
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveAction({ type: 'force-submit', attempt: row })}
                                className="btn btn-secondary btn-small"
                                title="Force submit attempt"
                              >
                                Force submit
                              </button>
                            </>
                          )}
                          {row.status !== 'DISQUALIFIED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReason('');
                                setActiveAction({ type: 'disqualify', attempt: row });
                              }}
                              className="btn btn-danger-quiet btn-small"
                              title="Disqualify / remove candidate"
                            >
                              Disqualify
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activeAction && (
        <Modal
          title={ACTIONS[activeAction.type].title}
          busy={submitting}
          onClose={() => setActiveAction(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => setActiveAction(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${activeAction.type === 'disqualify' ? 'btn-danger' : 'btn-primary'}`}
                disabled={submitting}
                onClick={handleConfirmAction}
              >
                {submitting ? 'Working…' : ACTIONS[activeAction.type].confirm}
              </button>
            </>
          }
        >
          <p>
            <strong>{activeAction.attempt.fullName}</strong> ({activeAction.attempt.email}).{' '}
            {ACTIONS[activeAction.type].effect}
          </p>

          {activeAction.type === 'disqualify' && (
            <>
              <label className="field-label" htmlFor="disqualify-reason">Reason (optional)</label>
              <textarea
                id="disqualify-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="e.g. Repeated tab switching"
              />
            </>
          )}

          {activeAction.type === 'extend-time' && (
            <>
              <label className="field-label" htmlFor="extend-minutes">Extra minutes (1–60)</label>
              <input
                id="extend-minutes"
                type="number"
                min={1}
                max={60}
                value={extendMinutes}
                onChange={(e) => setExtendMinutes(e.target.value)}
              />
            </>
          )}
        </Modal>
      )}
    </Page>
  );
}

export default function ExamLiveMonitorPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <LiveMonitorContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
