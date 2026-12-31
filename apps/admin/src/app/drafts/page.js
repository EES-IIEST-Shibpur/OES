'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, RefreshCw, Sparkles } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, Badge, EmptyState, Loading, Page, PageHeader } from '@/components/admin/ui';
import { formatDateTime, humanize, plural } from '@/lib/format';
import styles from './drafts.module.css';

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';
const SOURCE_TYPES = [
  { value: 'TEXT', label: 'Paste Text' },
  { value: 'IMAGE', label: 'Image (OCR)' },
  { value: 'PDF', label: 'PDF (OCR)' },
  { value: 'CSV', label: 'CSV File' },
];

const STATUS_TONES = {
  PENDING: 'amber',
  PARTIALLY_CONFIRMED: 'blue',
  CONFIRMED: 'green',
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
    <Page>
      <PageHeader
        title="AI drafts"
        subtitle="Extract questions from text or a file, then review each one before it joins the question bank."
        actions={
          <button type="button" className="btn btn-secondary" onClick={fetchBatches} disabled={loadingBatches}>
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      <Alert>{error}</Alert>
      <Alert type="success">{success}</Alert>

      {/* Ingest Card */}
      <form onSubmit={handleIngest} className="card">
        <h2 className="section-title" style={{ marginBottom: '1rem' }}>Extract a new batch</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <label className="field-label" htmlFor="batch-1">
              Batch name *
            </label>
            <input
              id="batch-1"
              type="text"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g. Week 4 Aptitude Set"
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="batch-2">
              Source *
            </label>
            <select
              id="batch-2"
              value={sourceType}
              onChange={(e) => {
                setSourceType(e.target.value);
                setFile(null);
              }}
            >
              {SOURCE_TYPES.map((st) => (
                <option key={st.value} value={st.value}>{st.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label" htmlFor="batch-3">
              Subject hint (optional)
            </label>
            <input
              id="batch-3"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. aptitude, reasoning"
            />
          </div>
        </div>

        {sourceType === 'TEXT' ? (
          <div style={{ marginBottom: '1rem' }}>
            <label className="field-label" htmlFor="batch-4">
              Question text *
            </label>
            <textarea
              id="batch-4"
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'Paste questions here...\n\n1. What is 15% of 200?\nA) 20\nB) 25\nC) 30\nD) 35'}
              required
            />
          </div>
        ) : (
          <div style={{ marginBottom: '1rem' }}>
            <label className="field-label" htmlFor="batch-5">
              {sourceType} file *
            </label>
            <input
              id="batch-5"
              type="file"
              accept={acceptForType}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
            {file && (
              <p style={{ fontSize: '0.8rem', color: '#4b5563', marginTop: '0.35rem' }}>
                Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={isIngesting}>
          <Sparkles size={16} />
          {isIngesting ? 'Extracting, this can take a minute…' : 'Extract questions'}
        </button>
      </form>

      <h2 className="section-title" style={{ marginTop: '0.5rem' }}>Batches ({batches.length})</h2>

      {loadingBatches ? (
        <Loading label="Loading batches…" />
      ) : batches.length === 0 ? (
        <EmptyState title="No batches yet">Extracted questions will be listed here for review.</EmptyState>
      ) : (
        <ul className={styles.batches}>
          {batches.map((batch) => (
            <li key={batch.id}>
              <Link href={`/drafts/${batch.id}`}>
                <span className={styles.batchText}>
                  <strong>{batch.batchName}</strong>
                  <span>
                    {plural(batch.totalDrafts, 'question')}, {batch.confirmedDrafts} confirmed, {batch.discardedDrafts} discarded
                    {' · '}{formatDateTime(batch.createdAt)}
                  </span>
                </span>
                <Badge tone={STATUS_TONES[batch.status]}>{humanize(batch.status)}</Badge>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {usage && (
        <div className={`card ${styles.usage}`}>
          <div className={styles.usageTop}>
            <h2 className="section-title">Gemini usage today</h2>
            <span>{usage.todayRequests} of about {usage.dailyRequestLimit} requests</span>
          </div>
          <progress
            aria-label="Daily requests used"
            max={Math.max(1, usage.dailyRequestLimit)}
            value={usage.todayRequests}
            className={usage.todayRequests / usage.dailyRequestLimit > 0.85 ? styles.nearLimit : ''}
          />
          <p>
            {usage.todayTokens.toLocaleString()} tokens today, {usage.totalTokens.toLocaleString()} in total
            {' '}(about {usage.avgTokensPerQuestion.toLocaleString()} per question). Model: {usage.model}
          </p>
        </div>
      )}
    </Page>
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
