'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, Badge, EmptyState, Loading, Page, PageHeader, StatGrid } from '@/components/admin/ui';
import { humanize, plural } from '@/lib/format';

const TYPE_META = {
  TAB_SWITCH: { label: 'Switched tab', bg: '#fef3c7', color: '#92400e' },
  WINDOW_BLUR: { label: 'Left window', bg: '#fef3c7', color: '#92400e' },
  FULLSCREEN_EXIT: { label: 'Left fullscreen', bg: '#fee2e2', color: '#991b1b' },
  COPY_ATTEMPT: { label: 'Tried to copy', bg: '#ffedd5', color: '#9a3412' },
  PASTE_ATTEMPT: { label: 'Tried to paste', bg: '#ffedd5', color: '#9a3412' },
  CUT_ATTEMPT: { label: 'Tried to cut', bg: '#ffedd5', color: '#9a3412' },
  RIGHT_CLICK: { label: 'Right click', bg: '#f3f4f6', color: '#374151' },
  DEVTOOLS_SHORTCUT: { label: 'Developer tools or shortcut', bg: '#fee2e2', color: '#991b1b' },
  PRINT_SCREEN: { label: 'Print screen', bg: '#fee2e2', color: '#991b1b' },
  MULTI_TAB: { label: 'Multiple tabs', bg: '#fee2e2', color: '#991b1b' },
  SESSION_MISMATCH: { label: 'Different session', bg: '#fecaca', color: '#7f1d1d' },
  IP_CHANGE: { label: 'IP Changed', bg: '#e0e7ff', color: '#3730a3' },
  USER_AGENT_CHANGE: { label: 'Device changed', bg: '#e0e7ff', color: '#3730a3' },
  OTHER: { label: 'Other', bg: '#f3f4f6', color: '#374151' },
};

function ViolationsContent() {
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

  if (loading) return <Loading label="Loading violations…" />;

  return (
    <Page>
      <PageHeader
        title="Violations"
        subtitle={exam?.title}
        referenceNo={exam?.referenceNo}
        backHref={`/exams/${params.examId}`}
        backLabel="Back to exam"
      />

      <Alert>{error}</Alert>

      <StatGrid
        stats={[
          { label: 'Flagged attempts', value: flaggedAttempts.length, tone: 'amber' },
          { label: 'Recorded events', value: totalViolationEvents, tone: 'red' },
          { label: 'Auto-submitted', value: autoSubmittedCount },
        ]}
      />

      {flaggedAttempts.length > 0 && (
        <input
          type="search"
          aria-label="Search candidates"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email or enrollment no."
          style={{ maxWidth: '360px' }}
        />
      )}

      {filtered.length === 0 ? (
        !error && (
          <EmptyState title={flaggedAttempts.length === 0 ? 'No flagged attempts' : 'No matching candidates'}>
            {flaggedAttempts.length === 0 ? 'Nothing suspicious has been recorded for this exam.' : 'Try a different search.'}
          </EmptyState>
        )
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
                  aria-expanded={isOpen}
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
                      {profile.department ? ` · ${profile.department}` : ''}
                      {ipChanged ? ` · IP changed: ${attempt.startIp} → ${attempt.lastIp}` : attempt.startIp ? ` · IP: ${attempt.startIp}` : ''}
                      {uaChanged ? ' · Browser/Device changed' : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Badge tone={attempt.status === 'DISQUALIFIED' ? 'red' : attempt.status === 'AUTO_SUBMITTED' ? 'amber' : 'neutral'}>
                      {humanize(attempt.status)}
                    </Badge>
                    <Badge tone={(attempt.violationCount || 0) >= 3 ? 'red' : 'amber'}>
                      {plural(attempt.violationCount || 0, 'warning')}
                    </Badge>
                    <ChevronDown
                      size={18}
                      color="var(--gray-500)"
                      aria-hidden="true"
                      style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }}
                    />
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
                            <th style={{ padding: '0.5rem 0 0.5rem 0.5rem' }}>Time</th>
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
    </Page>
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
