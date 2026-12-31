'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';

const STATUS_BADGE = {
  IN_PROGRESS: { label: 'In Progress', bg: '#dbeafe', color: '#1e40af' },
  SUBMITTED: { label: 'Submitted', bg: '#dcfce7', color: '#166534' },
  AUTO_SUBMITTED: { label: 'Auto-Submitted', bg: '#fef3c7', color: '#92400e' },
  DISQUALIFIED: { label: 'Disqualified', bg: '#fee2e2', color: '#991b1b' },
};

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'FLAGGED', label: 'Flagged' },
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'AUTO_SUBMITTED', label: 'Auto-Submitted' },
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
  const router = useRouter();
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

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>
        Loading live exam monitor...
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827', margin: 0 }}>
              Live Exam Monitor
            </h1>
            {exam?.referenceNo && <ReferenceBadge value={exam.referenceNo} />}
          </div>
          {exam?.title && (
            <p style={{ color: '#6b7280', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              {exam.title} • {exam.durationMinutes} min • {exam.totalQuestions} questions
              {lastUpdated ? ` • Updated ${lastUpdated.toLocaleTimeString()}` : ''}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', color: '#374151', background: '#f9fafb', border: '1px solid #d1d5db', padding: '0.45rem 0.75rem', borderRadius: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh (10s)
          </label>
          <button
            type="button"
            onClick={() => fetchMonitor(true)}
            disabled={refreshing}
            style={{ padding: '0.5rem 0.9rem', borderRadius: '8px', border: '1px solid #d1d5db', background: '#fff', color: '#374151', fontWeight: 500, cursor: 'pointer' }}
          >
            {refreshing ? 'Refreshing...' : '↻ Refresh'}
          </button>
          <button
            type="button"
            onClick={() => router.push(`/exams/${params.examId}/violations`)}
            style={{ padding: '0.5rem 0.9rem', borderRadius: '8px', border: '1px solid #fcd34d', background: '#fffbeb', color: '#92400e', fontWeight: 600, cursor: 'pointer' }}
          >
            Violation Logs
          </button>
          <button
            type="button"
            onClick={() => router.push(`/exams/${params.examId}`)}
            style={{ padding: '0.5rem 0.9rem', borderRadius: '8px', border: '1px solid #d1d5db', background: '#fff', color: '#374151', fontWeight: 500, cursor: 'pointer' }}
          >
            ← Back
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0.8rem 1rem', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: '8px', marginBottom: '1rem' }}>
          {error}
        </div>
      )}
      {notice && (
        <div style={{ padding: '0.8rem 1rem', background: '#f0fdf4', border: '1px solid #86efac', color: '#166534', borderRadius: '8px', marginBottom: '1rem' }}>
          {notice}
        </div>
      )}

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.8rem', marginBottom: '1.25rem' }}>
        {[
          { label: 'Total Joined', value: summary.total || 0, color: '#111827', bg: '#f9fafb', border: '#e5e7eb' },
          { label: 'In Progress', value: summary.inProgress || 0, color: '#1e40af', bg: '#eff6ff', border: '#bfdbfe' },
          { label: 'Submitted', value: summary.submitted || 0, color: '#166534', bg: '#f0fdf4', border: '#bbf7d0' },
          { label: 'Auto-Submitted', value: summary.autoSubmitted || 0, color: '#92400e', bg: '#fffbeb', border: '#fde68a' },
          { label: 'Flagged', value: summary.flagged || 0, color: '#b45309', bg: '#fff7ed', border: '#fed7aa' },
          { label: 'Disqualified', value: summary.disqualified || 0, color: '#991b1b', bg: '#fef2f2', border: '#fecaca' },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              background: card.bg,
              border: `1px solid ${card.border}`,
              borderRadius: '10px',
              padding: '0.85rem 1rem',
            }}
          >
            <div style={{ fontSize: '0.73rem', fontWeight: 600, color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {card.label}
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: card.color, marginTop: '0.15rem' }}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '999px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? '1px solid #111827' : '1px solid #d1d5db',
                  background: active ? '#111827' : '#ffffff',
                  color: active ? '#ffffff' : '#374151',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, enrollment no..."
          style={{
            width: '100%',
            maxWidth: '300px',
            padding: '0.5rem 0.8rem',
            border: '1px solid #d1d5db',
            borderRadius: '8px',
            fontSize: '0.86rem',
          }}
        />
      </div>

      {/* Candidates Table */}
      <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', overflow: 'hidden' }}>
        {filteredAttempts.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#6b7280' }}>
            {attempts.length === 0
              ? 'No candidates have started this exam yet.'
              : 'No candidates match your current filter.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb', textAlign: 'left', color: '#4b5563' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Candidate</th>
                  <th style={{ padding: '0.75rem 0.75rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 0.75rem' }}>Progress</th>
                  <th style={{ padding: '0.75rem 0.75rem' }}>Time Left</th>
                  <th style={{ padding: '0.75rem 0.75rem' }}>Warnings</th>
                  <th style={{ padding: '0.75rem 0.75rem' }}>Network / Device</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttempts.map((row) => {
                  const badge = STATUS_BADGE[row.status] || { label: row.status, bg: '#f3f4f6', color: '#374151' };
                  const isLive = row.status === 'IN_PROGRESS';

                  return (
                    <tr key={row.attemptId} style={{ borderBottom: '1px solid #f3f4f6', verticalAlign: 'middle' }}>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <div style={{ fontWeight: 700, color: '#111827' }}>{row.fullName}</div>
                        <div style={{ fontSize: '0.79rem', color: '#6b7280' }}>{row.email}</div>
                        {(row.enrollmentNo || row.department) && (
                          <div style={{ fontSize: '0.74rem', color: '#9ca3af', marginTop: '0.1rem' }}>
                            {[row.enrollmentNo, row.department].filter(Boolean).join(' • ')}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '0.8rem 0.75rem', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '999px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            background: badge.bg,
                            color: badge.color,
                          }}
                        >
                          {badge.label}
                        </span>
                        {row.disqualificationReason && (
                          <div style={{ fontSize: '0.72rem', color: '#991b1b', marginTop: '0.2rem', maxWidth: '180px' }}>
                            {row.disqualificationReason}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '0.8rem 0.75rem', whiteSpace: 'nowrap', color: '#111827', fontWeight: 600 }}>
                        {row.answeredCount}/{row.totalQuestions}
                      </td>

                      <td style={{ padding: '0.8rem 0.75rem', whiteSpace: 'nowrap', fontFamily: 'monospace', color: '#374151' }}>
                        {isLive ? formatDuration(row.remainingSeconds) : '—'}
                        {row.extraTimeMinutes > 0 && (
                          <span style={{ marginLeft: '0.35rem', fontFamily: 'sans-serif', fontSize: '0.7rem', fontWeight: 700, color: '#1e40af', background: '#dbeafe', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
                            +{row.extraTimeMinutes}m
                          </span>
                        )}
                      </td>

                      <td style={{ padding: '0.8rem 0.75rem', whiteSpace: 'nowrap' }}>
                        {row.violationCount > 0 || row.isFlagged ? (
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '999px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              background: row.violationCount >= 3 ? '#fee2e2' : '#fef3c7',
                              color: row.violationCount >= 3 ? '#991b1b' : '#92400e',
                            }}
                          >
                            {row.violationCount} warn{row.violationCount === 1 ? '' : 's'}
                          </span>
                        ) : (
                          <span style={{ color: '#9ca3af', fontSize: '0.78rem' }}>Clean</span>
                        )}
                      </td>

                      <td style={{ padding: '0.8rem 0.75rem', fontSize: '0.76rem', color: '#6b7280' }}>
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

                      <td style={{ padding: '0.8rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {isLive && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setExtendMinutes(5);
                                  setActiveAction({ type: 'extend-time', attempt: row });
                                }}
                                style={{ padding: '0.3rem 0.55rem', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1e40af', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                                title="Extend candidate time"
                              >
                                +Time
                              </button>
                              {row.hasSessionLock && (
                                <button
                                  type="button"
                                  onClick={() => setActiveAction({ type: 'reset-session', attempt: row })}
                                  style={{ padding: '0.3rem 0.55rem', borderRadius: '6px', border: '1px solid #d1d5db', background: '#f9fafb', color: '#374151', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                                  title="Clear device lock so candidate can resume after crash"
                                >
                                  Unlock
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveAction({ type: 'force-submit', attempt: row })}
                                style={{ padding: '0.3rem 0.55rem', borderRadius: '6px', border: '1px solid #fcd34d', background: '#fffbeb', color: '#92400e', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                                title="Force submit attempt"
                              >
                                Force Submit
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
                              style={{ padding: '0.3rem 0.55rem', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#991b1b', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                              title="Disqualify / remove candidate"
                            >
                              Remove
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

      {/* Action Confirmation Modal */}
      {activeAction && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(17, 24, 39, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 50,
          }}
        >
          <div style={{ background: '#ffffff', borderRadius: '12px', maxWidth: '440px', width: '100%', padding: '1.5rem', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.15rem', fontWeight: 700, color: '#111827' }}>
              {activeAction.type === 'force-submit' && 'Force Submit Attempt'}
              {activeAction.type === 'disqualify' && 'Remove & Disqualify Candidate'}
              {activeAction.type === 'extend-time' && 'Extend Candidate Time'}
              {activeAction.type === 'reset-session' && 'Reset Device Session Lock'}
            </h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.88rem', color: '#4b5563', lineHeight: 1.5 }}>
              Candidate: <strong>{activeAction.attempt.fullName}</strong> ({activeAction.attempt.email})
            </p>

            {activeAction.type === 'disqualify' && (
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                  Reason (optional)
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="e.g., Repeated tab switching / unauthorized assistance"
                  style={{ width: '100%', padding: '0.6rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '0.86rem' }}
                />
              </div>
            )}

            {activeAction.type === 'extend-time' && (
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
                  Additional minutes (1–60)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={extendMinutes}
                  onChange={(e) => setExtendMinutes(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '0.9rem' }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActiveAction(null)}
                style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #d1d5db', background: '#fff', color: '#374151', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmAction}
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '8px',
                  border: 'none',
                  background: activeAction.type === 'disqualify' ? '#dc2626' : '#111827',
                  color: '#ffffff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {submitting ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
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
