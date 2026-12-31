'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Trash2, Save, Send } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ImageUploader } from '@/components/admin/ImageUploader';
import MathText from '@/components/MathText';

const STATUS_BADGES = {
  PENDING: { bg: '#fef3c7', color: '#92400e' },
  MARKED_READY: { bg: '#dbeafe', color: '#1e40af' },
  CONFIRMED: { bg: '#dcfce7', color: '#166534' },
  DISCARDED: { bg: '#f3f4f6', color: '#6b7280' },
};

function DraftBatchReviewContent() {
  const params = useParams();
  const batchId = params.batchId;
  const { apiFetch } = useAdminApi();

  const [batch, setBatch] = useState(null);
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirmDiscardId, setConfirmDiscardId] = useState(null);
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);

  const loadBatch = useCallback(async () => {
    if (!batchId) return;
    try {
      setLoading(true);
      setError('');
      const res = await apiFetch(`/api/question-drafts/batches/${batchId}`);
      const data = res.data?.data;
      setBatch(data?.batch || data || null);
      setDrafts(data?.drafts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [batchId, apiFetch]);

  useEffect(() => {
    loadBatch();
  }, [loadBatch]);

  const updateLocalDraft = (draftId, field, value) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === draftId ? { ...d, [field]: value, isDirty: true } : d))
    );
  };

  const updateLocalOption = (draft, optionId, field, value) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draft.id) return d;
        return {
          ...d,
          isDirty: true,
          options: (d.options || []).map((opt) => {
            if (field === 'final_isCorrect' && value && d.final_questionType === 'SINGLE_CORRECT') {
              return { ...opt, final_isCorrect: opt.id === optionId };
            }
            return opt.id === optionId ? { ...opt, [field]: value } : opt;
          }),
        };
      })
    );
  };

  // Update one draft without reloading the batch, which would discard unsaved edits in the others
  const setDraftStatus = (draftIds, status) => {
    setDrafts((prev) => prev.map((d) => (draftIds.includes(d.id) ? { ...d, status } : d)));
  };

  const persistDraft = async (draft) => {
    await apiFetch(`/api/question-drafts/${draft.id}`, {
      method: 'PATCH',
      body: {
        final_statement: draft.final_statement,
        final_questionType: draft.final_questionType,
        final_domain: draft.final_domain,
        final_difficulty: draft.final_difficulty,
        final_marks: Number(draft.final_marks ?? 1),
        final_negativeMarks: Number(draft.final_negativeMarks ?? 0),
        ...(draft.final_questionType === 'NUMERICAL' && {
          final_numericalAnswer:
            String(draft.final_numericalAnswer ?? '').trim() === '' ? null : Number(draft.final_numericalAnswer),
          final_tolerance: Number(draft.final_tolerance || 0),
        }),
        imageUrls: Array.isArray(draft.imageUrls) ? draft.imageUrls : [],
      },
    });

    for (const opt of draft.options || []) {
      await apiFetch(`/api/question-drafts/options/${opt.id}`, {
        method: 'PATCH',
        body: {
          final_text: opt.final_text,
          final_isCorrect: Boolean(opt.final_isCorrect),
        },
      });
    }

    setDrafts((prev) => prev.map((d) => (d.id === draft.id ? { ...d, isDirty: false } : d)));
  };

  const saveDraft = async (draft) => {
    setBusyId(draft.id);
    setError('');
    setSuccess('');
    try {
      await persistDraft(draft);
      setSuccess('Draft saved.');
      setTimeout(() => setSuccess(''), 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const markReady = async (draft) => {
    setError('');
    setSuccess('');

    if (draft.final_questionType !== 'NUMERICAL') {
      const correctCount = (draft.options || []).filter((o) => Boolean(o.final_isCorrect)).length;
      if (draft.final_questionType === 'SINGLE_CORRECT' && correctCount !== 1) {
        setError('Please select exactly 1 correct option before marking this SINGLE_CORRECT draft ready.');
        return;
      }
      if (draft.final_questionType === 'MULTIPLE_CORRECT' && correctCount < 1) {
        setError('Please select at least 1 correct option before marking this MULTIPLE_CORRECT draft ready.');
        return;
      }
    } else if (String(draft.final_numericalAnswer ?? '').trim() === '') {
      setError('Please enter the correct numerical answer before marking this draft ready.');
      return;
    }

    setBusyId(draft.id);
    try {
      await persistDraft(draft);
      await apiFetch(`/api/question-drafts/${draft.id}/mark-ready`, {
        method: 'POST',
      });
      setSuccess('Draft marked ready for confirmation.');
      setDraftStatus([draft.id], 'MARKED_READY');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDiscard = async () => {
    if (!confirmDiscardId) return;
    setBusyId(confirmDiscardId);
    setError('');
    try {
      await apiFetch(`/api/question-drafts/${confirmDiscardId}/discard`, {
        method: 'POST',
      });
      setSuccess('Draft discarded.');
      setDraftStatus([confirmDiscardId], 'DISCARDED');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
      setConfirmDiscardId(null);
    }
  };

  const handleConfirmBatch = async () => {
    setBusyId('batch');
    setError('');
    setSuccess('');
    try {
      // Send edits made after a draft was marked ready, so what is shown is what gets imported
      for (const draft of drafts.filter((d) => d.status === 'MARKED_READY' && d.isDirty)) {
        await persistDraft(draft);
      }

      const res = await apiFetch('/api/question-drafts/confirm', {
        method: 'POST',
        body: { batchId },
      });
      const { createdQuestions = [], failedDrafts = [] } = res.data?.data || {};
      setSuccess(res.data?.message || 'Confirmed ready drafts to Question Bank.');
      setDraftStatus(createdQuestions.map((q) => q.draftId), 'CONFIRMED');
      if (failedDrafts.length > 0) {
        setError(
          failedDrafts
            .map((f) => `Draft #${drafts.findIndex((d) => d.id === f.draftId) + 1} was not confirmed: ${f.reason}`)
            .join(' | ')
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
      setConfirmBatchOpen(false);
    }
  };

  const readyCount = drafts.filter((d) => d.status === 'MARKED_READY').length;
  const pendingCount = drafts.filter((d) => d.status === 'PENDING').length;
  const confirmedCount = drafts.filter((d) => d.status === 'CONFIRMED').length;
  const discardedCount = drafts.filter((d) => d.status === 'DISCARDED').length;

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '1.5rem' }}>
      <Link
        href="/drafts"
        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#4b5563', textDecoration: 'none', fontSize: '0.9rem', marginBottom: '1rem' }}
      >
        <ArrowLeft size={16} /> Back to AI Question Drafts
      </Link>

      {loading ? (
        <p style={{ color: '#6b7280' }}>Loading draft batch...</p>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <h1 style={{ fontSize: '1.65rem', fontWeight: 700, color: '#111827' }}>
                {batch?.batchName || 'Draft Batch'}
              </h1>
              <p style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '0.25rem' }}>
                Review each AI-extracted question, mark the correct option(s), click <strong>Mark Ready</strong>, then confirm into the Question Bank.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmBatchOpen(true)}
              disabled={readyCount === 0 || busyId === 'batch'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.65rem 1.2rem',
                borderRadius: '0.5rem',
                border: 'none',
                background: readyCount > 0 ? '#111827' : '#d1d5db',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: readyCount > 0 ? 'pointer' : 'not-allowed',
              }}
            >
              <Send size={15} />
              Confirm {readyCount} Ready Draft{readyCount === 1 ? '' : 's'}
            </button>
          </div>

          {/* Stats strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
            {[
              { label: 'Total', value: drafts.length, color: '#111827' },
              { label: 'Pending', value: pendingCount, color: '#b45309' },
              { label: 'Ready', value: readyCount, color: '#1d4ed8' },
              { label: 'Confirmed', value: confirmedCount, color: '#15803d' },
              { label: 'Discarded', value: discardedCount, color: '#6b7280' },
            ].map((item) => (
              <div key={item.label} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '0.6rem', padding: '0.8rem 1rem' }}>
                <div style={{ fontSize: '0.78rem', color: '#6b7280' }}>{item.label}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: item.color }}>{item.value}</div>
              </div>
            ))}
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

          <div style={{ display: 'grid', gap: '1.25rem' }}>
            {drafts.map((draft, idx) => {
              const badge = STATUS_BADGES[draft.status] || { bg: '#f3f4f6', color: '#374151' };
              const isLocked = draft.status === 'CONFIRMED' || draft.status === 'DISCARDED';
              const isBusy = busyId === draft.id;

              return (
                <div
                  key={draft.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '0.75rem',
                    padding: '1.25rem',
                    opacity: draft.status === 'DISCARDED' ? 0.6 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontWeight: 700, color: '#111827' }}>Draft #{idx + 1}</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.15rem 0.55rem', borderRadius: '999px', background: badge.bg, color: badge.color }}>
                        {draft.status}
                      </span>
                      {draft.predicted_confidence !== null && draft.predicted_confidence !== undefined && (
                        <span style={{ fontSize: '0.75rem', color: '#4b5563', background: '#f3f4f6', padding: '0.15rem 0.5rem', borderRadius: '0.35rem' }}>
                          AI Confidence: {Math.round(draft.predicted_confidence)}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ marginBottom: '0.75rem' }}>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#374151', marginBottom: '0.25rem' }}>Statement</label>
                    <textarea
                      rows={2}
                      disabled={isLocked}
                      value={draft.final_statement || ''}
                      onChange={(e) => updateLocalDraft(draft.id, 'final_statement', e.target.value)}
                      style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '0.45rem', border: '1px solid #d1d5db', fontSize: '0.9rem', fontFamily: 'inherit' }}
                    />
                    {draft.final_statement && (
                      <div style={{ marginTop: '0.4rem', padding: '0.5rem 0.75rem', borderRadius: '0.4rem', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.92rem', color: '#0f172a' }}>
                        <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginRight: '0.5rem' }}>Preview:</span>
                        <MathText text={draft.final_statement} />
                      </div>
                    )}
                    <div style={{ marginTop: '0.6rem' }}>
                      <ImageUploader
                        imageUrls={draft.imageUrls || []}
                        disabled={isLocked}
                        label="Diagram / Chart Images (Optional)"
                        onChange={(urls) => updateLocalDraft(draft.id, 'imageUrls', urls)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '0.9rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#374151', marginBottom: '0.2rem' }}>Type</label>
                      <select
                        disabled={isLocked}
                        value={draft.final_questionType || 'SINGLE_CORRECT'}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_questionType', e.target.value)}
                        style={{ width: '100%', padding: '0.45rem', borderRadius: '0.4rem', border: '1px solid #d1d5db', background: '#fff', fontSize: '0.85rem' }}
                      >
                        <option value="SINGLE_CORRECT">Single Correct</option>
                        <option value="MULTIPLE_CORRECT">Multiple Correct</option>
                        <option value="NUMERICAL">Numerical</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#374151', marginBottom: '0.2rem' }}>Domain</label>
                      <input
                        disabled={isLocked}
                        type="text"
                        value={draft.final_domain || ''}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_domain', e.target.value)}
                        style={{ width: '100%', padding: '0.45rem', borderRadius: '0.4rem', border: '1px solid #d1d5db', fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#374151', marginBottom: '0.2rem' }}>Difficulty</label>
                      <select
                        disabled={isLocked}
                        value={draft.final_difficulty || 'MEDIUM'}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_difficulty', e.target.value)}
                        style={{ width: '100%', padding: '0.45rem', borderRadius: '0.4rem', border: '1px solid #d1d5db', background: '#fff', fontSize: '0.85rem' }}
                      >
                        <option value="EASY">EASY</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HARD">HARD</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#374151', marginBottom: '0.2rem' }}>Marks</label>
                      <input
                        disabled={isLocked}
                        type="number"
                        step="1"
                        min="1"
                        value={draft.final_marks ?? 1}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_marks', e.target.value)}
                        style={{ width: '100%', padding: '0.45rem', borderRadius: '0.4rem', border: '1px solid #d1d5db', fontSize: '0.85rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#374151', marginBottom: '0.2rem' }}>Negative Marks</label>
                      <input
                        disabled={isLocked}
                        type="number"
                        step="any"
                        min="0"
                        value={draft.final_negativeMarks ?? 0}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_negativeMarks', e.target.value)}
                        style={{ width: '100%', padding: '0.45rem', borderRadius: '0.4rem', border: '1px solid #d1d5db', fontSize: '0.85rem' }}
                      />
                    </div>
                  </div>

                  {draft.final_questionType === 'NUMERICAL' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                      {[
                        { field: 'final_numericalAnswer', label: 'Correct Answer *', value: draft.final_numericalAnswer ?? '' },
                        { field: 'final_tolerance', label: 'Tolerance (+/-)', value: draft.final_tolerance ?? 0, min: '0' },
                      ].map(({ field, label, value, min }) => (
                        <div key={field}>
                          <label
                            htmlFor={`${field}-${draft.id}`}
                            style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#374151', marginBottom: '0.2rem' }}
                          >
                            {label}
                          </label>
                          <input
                            id={`${field}-${draft.id}`}
                            disabled={isLocked}
                            type="number"
                            step="any"
                            min={min}
                            value={value}
                            onChange={(e) => updateLocalDraft(draft.id, field, e.target.value)}
                            style={{ width: '100%', padding: '0.45rem', borderRadius: '0.4rem', border: '1px solid #d1d5db', fontSize: '0.85rem' }}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {draft.final_questionType !== 'NUMERICAL' && (draft.options || []).length > 0 && (
                    <div style={{ display: 'grid', gap: '0.45rem', marginBottom: '1rem' }}>
                      <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#374151' }}>Options (mark correct answer)</label>
                      {draft.options.map((opt) => (
                        <div key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <input
                            type={draft.final_questionType === 'SINGLE_CORRECT' ? 'radio' : 'checkbox'}
                            name={`correct-${draft.id}`}
                            disabled={isLocked}
                            checked={Boolean(opt.final_isCorrect)}
                            onChange={(e) => updateLocalOption(draft, opt.id, 'final_isCorrect', e.target.checked)}
                            style={{ accentColor: '#75B06F', width: '16px', height: '16px' }}
                          />
                          <div style={{ flex: 1 }}>
                            <input
                              type="text"
                              disabled={isLocked}
                              value={opt.final_text || ''}
                              onChange={(e) => updateLocalOption(draft, opt.id, 'final_text', e.target.value)}
                              style={{
                                width: '100%',
                                padding: '0.4rem 0.65rem',
                                borderRadius: '0.4rem',
                                border: opt.final_isCorrect ? '1.5px solid #75B06F' : '1px solid #d1d5db',
                                background: opt.final_isCorrect ? '#f0fdf4' : '#fff',
                                fontSize: '0.875rem',
                              }}
                            />
                            {opt.final_text && opt.final_text.includes('$') && (
                              <div style={{ fontSize: '0.85rem', color: '#0f172a', marginTop: '0.2rem', paddingLeft: '0.25rem' }}>
                                <MathText text={opt.final_text} />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!isLocked && (
                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => saveDraft(draft)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: '1px solid #d1d5db', background: '#fff', color: '#374151', fontSize: '0.85rem', fontWeight: 500, cursor: 'pointer' }}
                      >
                        <Save size={14} /> Save Draft
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => markReady(draft)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: 'none', background: '#75B06F', color: '#fff', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
                      >
                        <CheckCircle2 size={14} /> Save &amp; Mark Ready
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDiscardId(draft.id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '0.45rem', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 500, cursor: 'pointer', marginLeft: 'auto' }}
                      >
                        <Trash2 size={14} /> Discard
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDiscardId)}
        title="Discard Draft"
        message="Are you sure you want to discard this draft question?"
        confirmLabel="Discard"
        variant="danger"
        isProcessing={busyId === confirmDiscardId}
        onConfirm={handleConfirmDiscard}
        onCancel={() => setConfirmDiscardId(null)}
      />

      <ConfirmModal
        isOpen={confirmBatchOpen}
        title="Confirm Ready Drafts"
        message={`Promote ${readyCount} ready draft question${readyCount === 1 ? '' : 's'} into the production Question Bank?`}
        confirmLabel="Confirm & Import"
        variant="primary"
        isProcessing={busyId === 'batch'}
        onConfirm={handleConfirmBatch}
        onCancel={() => setConfirmBatchOpen(false)}
      />
    </div>
  );
}

export default function DraftBatchReviewPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <DraftBatchReviewContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
