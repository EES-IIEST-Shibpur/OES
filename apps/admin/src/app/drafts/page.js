'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, Upload, FileText, ArrowRight, RefreshCw } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';
const SOURCE_TYPES = [
  { value: 'TEXT', label: 'Paste Text' },
  { value: 'IMAGE', label: 'Image (OCR)' },
  { value: 'PDF', label: 'PDF (OCR)' },
  { value: 'CSV', label: 'CSV File' },
];

const STATUS_STYLES = {
  PENDING: { bg: '#fef3c7', color: '#92400e' },
  PARTIALLY_CONFIRMED: { bg: '#dbeafe', color: '#1e40af' },
  CONFIRMED: { bg: '#dcfce7', color: '#166534' },
  DISCARDED: { bg: '#f3f4f6', color: '#6b7280' },
};

function DraftsContent() {
  const router = useRouter();
  const { apiFetch } = useAdminApi();

  const [batches, setBatches] = useState([]);
  const [usage, setUsage] = useState(null);
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Ingest form state
  const [batchName, setBatchName] = useState('');
  const [sourceType, setSourceType] = useState('TEXT');
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [isIngesting, setIsIngesting] = useState(false);

  const fetchBatches = useCallback(async () => {
    try {
      setLoadingBatches(true);
      setError('');
      const [batchesRes, usageRes] = await Promise.all([
        apiFetch('/api/question-drafts/batches'),
        apiFetch('/api/question-drafts/usage').catch(() => null),
      ]);
      setBatches(batchesRes.data?.data || []);
      if (usageRes?.data?.data) {
        setUsage(usageRes.data.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingBatches(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const handleIngest = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!batchName.trim()) {
      setError('Batch name is required.');
      return;
    }

    if (sourceType === 'TEXT' && !text.trim()) {
      setError('Please paste question text to extract.');
      return;
    }

    if (sourceType !== 'TEXT' && !file) {
      setError(`Please select a ${sourceType} file to upload.`);
      return;
    }

    setIsIngesting(true);
    try {
      const formData = new FormData();
      formData.append('batchName', batchName.trim());
      formData.append('sourceType', sourceType);
      if (subject.trim()) formData.append('subject', subject.trim().toLowerCase());

      if (sourceType === 'TEXT') {
        formData.append('text', text);
      } else if (file) {
        formData.append('file', file);
      }

      // Use fetch so the browser sets multipart/form-data boundary automatically
      const response = await fetch(`${API_BASE_URL}/api/question-drafts/ingest`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload?.success) {
        setError(payload?.message || payload?.error || 'AI ingestion failed.');
        return;
      }

      const createdBatchId = payload?.data?.id;
      const count = payload?.data?.totalDrafts ?? 0;
      setSuccess(`Extracted ${count} draft question(s) using Gemini!`);
      setBatchName('');
      setSubject('');
      setText('');
      setFile(null);

      await fetchBatches();
      if (createdBatchId) {
        router.push(`/drafts/${createdBatchId}`);
      }
    } catch (err) {
      setError(err.message || 'Network error while ingesting questions.');
    } finally {
      setIsIngesting(false);
    }
  };

  const acceptForType =
    sourceType === 'IMAGE'
      ? 'image/*'
      : sourceType === 'PDF'
        ? 'application/pdf'
        : sourceType === 'CSV'
          ? '.csv,text/csv'
          : undefined;

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles size={24} color="#75B06F" />
            AI Question Drafts
          </h1>
          <p style={{ color: '#6b7280', fontSize: '0.925rem', marginTop: '0.25rem' }}>
            Extract questions with Google Gemini into draft batches. Correct answers are always left unchecked for manual review.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchBatches}
          disabled={loadingBatches}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.5rem 0.9rem',
            borderRadius: '0.5rem',
            border: '1px solid #d1d5db',
            background: '#fff',
            color: '#374151',
            cursor: 'pointer',
            fontSize: '0.875rem',
          }}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', marginBottom: '1rem', fontSize: '0.9rem' }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', marginBottom: '1rem', fontSize: '0.9rem' }}>
          {success}
        </div>
      )}

      {/* AI Usage Summary */}
      {usage && (
        <div
          style={{
            background: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '0.75rem',
            padding: '1.15rem 1.4rem',
            marginBottom: '1.5rem',
            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 600, color: '#111827' }}>
              Gemini Usage ({usage.model})
            </span>
            <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>
              Est. daily requests: {usage.todayRequests} / {usage.dailyRequestLimit}
            </span>
          </div>
          <div style={{ height: '8px', borderRadius: '999px', background: '#e5e7eb', overflow: 'hidden', marginBottom: '0.9rem' }}>
            <div
              style={{
                height: '100%',
                borderRadius: '999px',
                background: usage.todayRequests / usage.dailyRequestLimit > 0.85 ? '#dc2626' : '#75B06F',
                width: `${Math.min(100, (usage.todayRequests / Math.max(1, usage.dailyRequestLimit)) * 100)}%`,
              }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
            <div style={{ background: '#f9fafb', borderRadius: '0.5rem', padding: '0.65rem 0.85rem' }}>
              <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Today&apos;s Tokens</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#111827' }}>{usage.todayTokens.toLocaleString()}</div>
              <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>
                In: {usage.todayInputTokens.toLocaleString()} • Out: {usage.todayOutputTokens.toLocaleString()}
              </div>
            </div>
            <div style={{ background: '#f9fafb', borderRadius: '0.5rem', padding: '0.65rem 0.85rem' }}>
              <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>All-Time Tokens</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#111827' }}>{usage.totalTokens.toLocaleString()}</div>
              <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>{usage.totalRequests} batch{usage.totalRequests === 1 ? '' : 'es'}</div>
            </div>
            <div style={{ background: '#f9fafb', borderRadius: '0.5rem', padding: '0.65rem 0.85rem' }}>
              <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Avg Tokens / Question</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#111827' }}>{usage.avgTokensPerQuestion.toLocaleString()}</div>
              <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>{usage.totalQuestions} extracted total</div>
            </div>
          </div>
        </div>
      )}

      {/* Ingest Card */}
      <form
        onSubmit={handleIngest}
        style={{
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: '0.75rem',
          padding: '1.5rem',
          marginBottom: '2rem',
          boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
        }}
      >
        <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#111827', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Upload size={18} color="#75B06F" />
          New Extraction Batch
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
              Batch Name *
            </label>
            <input
              type="text"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g., Week 4 Aptitude Set"
              required
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #d1d5db', fontSize: '0.9rem' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
              Source Type *
            </label>
            <select
              value={sourceType}
              onChange={(e) => {
                setSourceType(e.target.value);
                setFile(null);
              }}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #d1d5db', fontSize: '0.9rem', background: '#fff' }}
            >
              {SOURCE_TYPES.map((st) => (
                <option key={st.value} value={st.value}>{st.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
              Domain / Subject Hint (optional)
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., aptitude, reasoning"
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #d1d5db', fontSize: '0.9rem' }}
            />
          </div>
        </div>

        {sourceType === 'TEXT' ? (
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
              Question Text *
            </label>
            <textarea
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'Paste questions here...\n\n1. What is 15% of 200?\nA) 20\nB) 25\nC) 30\nD) 35'}
              required
              style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', border: '1px solid #d1d5db', fontSize: '0.9rem', fontFamily: 'inherit', resize: 'vertical' }}
            />
          </div>
        ) : (
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#374151', marginBottom: '0.35rem' }}>
              Upload {sourceType} File *
            </label>
            <input
              type="file"
              accept={acceptForType}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
              style={{ width: '100%', padding: '0.55rem', borderRadius: '0.5rem', border: '1px dashed #9ca3af', background: '#f9fafb' }}
            />
            {file && (
              <p style={{ fontSize: '0.8rem', color: '#4b5563', marginTop: '0.35rem' }}>
                Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isIngesting}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1.25rem',
            borderRadius: '0.5rem',
            border: 'none',
            background: '#75B06F',
            color: '#fff',
            fontWeight: 600,
            fontSize: '0.925rem',
            cursor: isIngesting ? 'not-allowed' : 'pointer',
            opacity: isIngesting ? 0.7 : 1,
          }}
        >
          <Sparkles size={16} />
          {isIngesting ? 'Extracting with Gemini...' : 'Extract Questions'}
        </button>
      </form>

      {/* Existing Batches */}
      <div>
        <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#111827', marginBottom: '0.75rem' }}>
          Draft Batches ({batches.length})
        </h2>

        {loadingBatches ? (
          <p style={{ color: '#6b7280', fontSize: '0.9rem' }}>Loading draft batches...</p>
        ) : batches.length === 0 ? (
          <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '0.75rem', padding: '2rem', textAlign: 'center', color: '#6b7280' }}>
            <FileText size={32} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
            <p>No draft batches yet. Create your first extraction batch above.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {batches.map((batch) => {
              const badge = STATUS_STYLES[batch.status] || { bg: '#f3f4f6', color: '#374151' };
              return (
                <Link
                  key={batch.id}
                  href={`/drafts/${batch.id}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    padding: '1rem 1.25rem',
                    background: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.75rem',
                    textDecoration: 'none',
                    color: 'inherit',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, color: '#111827' }}>{batch.batchName}</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.15rem 0.55rem', borderRadius: '999px', background: badge.bg, color: badge.color }}>
                        {batch.status}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#6b7280', background: '#f3f4f6', padding: '0.15rem 0.5rem', borderRadius: '0.35rem' }}>
                        {batch.sourceType}
                      </span>
                      {batch.totalTokens > 0 && (
                        <span style={{ fontSize: '0.75rem', color: '#0369a1', background: '#e0f2fe', padding: '0.15rem 0.5rem', borderRadius: '0.35rem', fontWeight: 500 }}>
                          {Number(batch.totalTokens).toLocaleString()} tokens
                        </span>
                      )}
                    </div>
                    <p style={{ fontSize: '0.825rem', color: '#6b7280', marginTop: '0.3rem' }}>
                      Total: {batch.totalDrafts} • Confirmed: {batch.confirmedDrafts} • Discarded: {batch.discardedDrafts} • Created: {new Date(batch.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <ArrowRight size={18} color="#75B06F" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function DraftsPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <DraftsContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
