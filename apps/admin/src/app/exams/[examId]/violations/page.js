'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';

const TYPE_META = {
  TAB_SWITCH: { label: 'Tab Switch', bg: '#fef3c7', color: '#92400e' },
  WINDOW_BLUR: { label: 'Window Blur', bg: '#fef3c7', color: '#92400e' },
  FULLSCREEN_EXIT: { label: 'Fullscreen Exit', bg: '#fee2e2', color: '#991b1b' },
  COPY_ATTEMPT: { label: 'Copy Attempt', bg: '#ffedd5', color: '#9a3412' },
  PASTE_ATTEMPT: { label: 'Paste Attempt', bg: '#ffedd5', color: '#9a3412' },
  CUT_ATTEMPT: { label: 'Cut Attempt', bg: '#ffedd5', color: '#9a3412' },
  RIGHT_CLICK: { label: 'Right Click', bg: '#f3f4f6', color: '#374151' },
  DEVTOOLS_SHORTCUT: { label: 'DevTools / Shortcut', bg: '#fee2e2', color: '#991b1b' },
  PRINT_SCREEN: { label: 'PrintScreen', bg: '#fee2e2', color: '#991b1b' },
  MULTI_TAB: { label: 'Multiple Tabs', bg: '#fee2e2', color: '#991b1b' },
  SESSION_MISMATCH: { label: 'Session Mismatch', bg: '#fecaca', color: '#7f1d1d' },
  IP_CHANGE: { label: 'IP Changed', bg: '#e0e7ff', color: '#3730a3' },
  USER_AGENT_CHANGE: { label: 'Browser/Device Changed', bg: '#e0e7ff', color: '#3730a3' },
  OTHER: { label: 'Other', bg: '#f3f4f6', color: '#374151' },
};

function ViolationsContent() {
  const router = useRouter();
  const params = useParams();
  const { apiFetch } = useAdminApi();

  const [exam, setExam] = useState(null);
  const [flaggedAttempts, setFlaggedAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    const fetchViolations = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await apiFetch(`/api/exam-attempt/${params.examId}/violations`);
        setExam(res.data?.exam || null);
        const list = res.data?.flaggedAttempts || [];
        setFlaggedAttempts(list);
        if (list.length > 0) {
          setExpandedId(list[0].id);
        }
      } catch (err) {
        setError(err.message || 'Failed to load violation logs');
      } finally {
        setLoading(false);
      }
    };

    if (params.examId) {
      fetchViolations();
    }
  }, [params.examId, apiFetch]);

  const filtered = flaggedAttempts.filter((attempt) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const user = attempt.User || {};
    const profile = user.profile || {};
    return (
      user.fullName?.toLowerCase().includes(q) ||
      user.email?.toLowerCase().includes(q) ||
      (user.profile?.enrollmentNumber || user.profile?.enrollmentNo)?.toLowerCase().includes(q)
    );
  });

  const totalViolationEvents = flaggedAttempts.reduce(
    (sum, a) => sum + (a.violations?.length || 0),
    0
  );
  const autoSubmittedCount = flaggedAttempts.filter(
    (a) => a.status === 'AUTO_SUBMITTED'
  ).length;

  const formatTime = (iso) => {
    if (!iso) return 'N/A';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>
        Loading violation logs...
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827', margin: 0 }}>
              Integrity &amp; Violation Logs
            </h1>
            {exam?.referenceNo && <ReferenceBadge value={exam.referenceNo} />}
          </div>
          {exam?.title && (
            <p style={{ color: '#6b7280', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              {exam.title}
            </p>
          )}
        </div>
        <button
          onClick={() => router.push(`/exams/${params.examId}`)}
          style={{
            padding: '0.55rem 1rem',
            borderRadius: '8px',
            border: '1px solid #d1d5db',
            background: '#ffffff',
            color: '#374151',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          ← Back to Exam
        </button>
      </div>

      {error && (
        <div style={{ padding: '0.85rem 1rem', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: '8px', marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {/* Summary Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        {[
          { label: 'Flagged Attempts', value: flaggedAttempts.length, color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
          { label: 'Total Recorded Events', value: totalViolationEvents, color: '#991b1b', bg: '#fef2f2', border: '#fecaca' },
          { label: 'Auto-Submitted', value: autoSubmittedCount, color: '#3730a3', bg: '#eef2ff', border: '#c7d2fe' },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              background: card.bg,
              border: `1px solid ${card.border}`,
              borderRadius: '10px',
              padding: '1rem 1.25rem',
            }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {card.label}
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, color: card.color, marginTop: '0.2rem' }}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Search */}
      {flaggedAttempts.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by candidate name, email, or enrollment no..."
            style={{
              width: '100%',
              maxWidth: '420px',
              padding: '0.6rem 0.9rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '0.9rem',
            }}
          />
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1px dashed #d1d5db', borderRadius: '12px', padding: '3rem 1.5rem', textAlign: 'center', color: '#6b7280' }}>
          <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
            {flaggedAttempts.length === 0 ? 'No flagged attempts yet' : 'No matching candidates'}
          </div>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>
            {flaggedAttempts.length === 0
              ? 'All attempts for this exam are clean so far.'
              : 'Try a different search query.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {filtered.map((attempt) => {
            const user = attempt.User || {};
            const profile = user.profile || {};
            const isOpen = expandedId === attempt.id;
            const ipChanged = attempt.startIp && attempt.lastIp && attempt.startIp !== attempt.lastIp;
            const uaChanged = attempt.startUserAgent && attempt.lastUserAgent && attempt.startUserAgent !== attempt.lastUserAgent;

            return (
              <div
                key={attempt.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '10px',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : attempt.id)}
                  style={{
                    width: '100%',
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    background: isOpen ? '#f9fafb' : '#ffffff',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#111827', fontSize: '0.98rem' }}>
                      {user.fullName || 'Unknown Candidate'}
                      {(profile.enrollmentNumber || profile.enrollmentNo) && (
                        <span style={{ fontWeight: 500, color: '#6b7280', fontSize: '0.85rem', marginLeft: '0.5rem' }}>
                          ({profile.enrollmentNumber || profile.enrollmentNo})
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.83rem', color: '#6b7280', marginTop: '0.15rem' }}>
                      {user.email || 'No email'}
                      {profile.department ? ` • ${profile.department}` : ''}
                      {ipChanged ? ` • IP changed: ${attempt.startIp} → ${attempt.lastIp}` : attempt.startIp ? ` • IP: ${attempt.startIp}` : ''}
                      {uaChanged ? ' • Browser/Device changed' : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        padding: '0.25rem 0.6rem',
                        borderRadius: '999px',
                        background: attempt.status === 'AUTO_SUBMITTED' ? '#fee2e2' : '#f3f4f6',
                        color: attempt.status === 'AUTO_SUBMITTED' ? '#991b1b' : '#374151',
                      }}
                    >
                      {attempt.status}
                    </span>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        padding: '0.25rem 0.6rem',
                        borderRadius: '999px',
                        background: '#fef3c7',
                        color: '#92400e',
                      }}
                    >
                      {attempt.violationCount || 0} warning{(attempt.violationCount || 0) === 1 ? '' : 's'}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                      {isOpen ? '▲' : '▼'}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div style={{ borderTop: '1px solid #e5e7eb', padding: '0.75rem 1.25rem 1.1rem', overflowX: 'auto' }}>
                    {attempt.violations && attempt.violations.length > 0 ? (
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                        <thead>
                          <tr style={{ textAlign: 'left', color: '#6b7280', borderBottom: '1px solid #e5e7eb' }}>
                            <th style={{ padding: '0.5rem 0.5rem 0.5rem 0' }}>Type</th>
                            <th style={{ padding: '0.5rem' }}>Details</th>
                            <th style={{ padding: '0.5rem' }}>IP</th>
                            <th style={{ padding: '0.5rem 0 0.5rem 0.5rem' }}>Timestamp</th>
                          </tr>
                        </thead>
                        <tbody>
                          {attempt.violations.map((v) => {
                            const meta = TYPE_META[v.type] || TYPE_META.OTHER;
                            return (
                              <tr key={v.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                <td style={{ padding: '0.55rem 0.5rem 0.55rem 0', whiteSpace: 'nowrap' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '0.2rem 0.55rem',
                                      borderRadius: '999px',
                                      fontSize: '0.75rem',
                                      fontWeight: 600,
                                      background: meta.bg,
                                      color: meta.color,
                                    }}
                                  >
                                    {meta.label}
                                  </span>
                                </td>
                                <td style={{ padding: '0.55rem 0.5rem', color: '#374151' }}>
                                  {v.details || '—'}
                                </td>
                                <td style={{ padding: '0.55rem 0.5rem', color: '#6b7280', fontFamily: 'monospace', fontSize: '0.78rem' }}>
                                  {v.ipAddress || '—'}
                                </td>
                                <td style={{ padding: '0.55rem 0 0.55rem 0.5rem', color: '#6b7280', whiteSpace: 'nowrap' }}>
                                  {formatTime(v.createdAt)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    ) : (
                      <p style={{ fontSize: '0.85rem', color: '#6b7280', margin: '0.25rem 0' }}>
                        No detailed events recorded.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ExamViolationsPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <ViolationsContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
