'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, Trash2, Save, Send } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, Badge, Loading, Page, PageHeader, StatGrid } from '@/components/admin/ui';
import { humanize } from '@/lib/format';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ImageUploader } from '@/components/admin/ImageUploader';
import MathText from '@/components/MathText';

const STATUS_TONES = { PENDING: 'amber', MARKED_READY: 'blue', CONFIRMED: 'green' };
const STATUS_LABELS = { PENDING: 'To review', MARKED_READY: 'Ready' };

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
    <Page>
      <PageHeader
        title={batch?.batchName || 'Draft batch'}
        subtitle="Check each question and set its correct answer, then mark it ready. Add the ready ones to the question bank when you're done."
        backHref="/drafts"
        backLabel="AI drafts"
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setConfirmBatchOpen(true)}
            disabled={readyCount === 0 || busyId === 'batch'}
          >
            <Send size={15} />
            Confirm {readyCount} ready
          </button>
        }
      />

      <Alert floating>{error}</Alert>
      <Alert type="success" floating>{error ? '' : success}</Alert>

      {loading ? (
        <Loading label="Loading drafts…" />
      ) : (
        <>
          <StatGrid
            stats={[
              { label: 'To review', value: pendingCount, tone: 'amber' },
              { label: 'Ready', value: readyCount, tone: 'blue' },
              { label: 'Confirmed', value: confirmedCount, tone: 'green' },
              { label: 'Discarded', value: discardedCount },
            ]}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1.25rem' }}>
            {drafts.map((draft, idx) => {
              const isLocked = draft.status === 'CONFIRMED' || draft.status === 'DISCARDED';
              const isBusy = busyId === draft.id;

              return (
                <div
                  key={draft.id}
                  className="card"
                  style={{ padding: '1.25rem', opacity: draft.status === 'DISCARDED' ? 0.6 : 1 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <h2 className="section-title">Draft {idx + 1}</h2>
                      <Badge tone={STATUS_TONES[draft.status]}>{STATUS_LABELS[draft.status] || humanize(draft.status)}</Badge>
                      {draft.predicted_confidence !== null && draft.predicted_confidence !== undefined && (
                        <span style={{ fontSize: '0.83rem', color: 'var(--gray-600)' }}>
                          AI confidence: {Math.round(draft.predicted_confidence)}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ marginBottom: '0.75rem' }}>
                    <label className="field-label" htmlFor={`draft-1-${draft.id}`}>Question</label>
                    <textarea
                      id={`draft-1-${draft.id}`}
                      rows={2}
                      disabled={isLocked}
                      value={draft.final_statement || ''}
                      onChange={(e) => updateLocalDraft(draft.id, 'final_statement', e.target.value)}
                    />
                    {draft.final_statement && (
                      <div style={{ marginTop: '0.4rem', padding: '0.5rem 0.75rem', borderRadius: '0.4rem', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.92rem', color: '#0f172a' }}>
                        <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748b', marginRight: '0.5rem' }}>Preview</span>
                        <MathText text={draft.final_statement} />
                      </div>
                    )}
                    <div style={{ marginTop: '0.6rem' }}>
                      <ImageUploader
                        imageUrls={draft.imageUrls || []}
                        disabled={isLocked}
                        label="Images (optional)"
                        onChange={(urls) => updateLocalDraft(draft.id, 'imageUrls', urls)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '0.9rem' }}>
                    <div>
                      <label className="field-label" htmlFor={`draft-2-${draft.id}`}>Type</label>
                      <select
                        id={`draft-2-${draft.id}`}
                        disabled={isLocked}
                        value={draft.final_questionType || 'SINGLE_CORRECT'}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_questionType', e.target.value)}
                      >
                        <option value="SINGLE_CORRECT">Single Correct</option>
                        <option value="MULTIPLE_CORRECT">Multiple Correct</option>
                        <option value="NUMERICAL">Numerical</option>
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`draft-3-${draft.id}`}>Domain</label>
                      <input
                        id={`draft-3-${draft.id}`}
                        disabled={isLocked}
                        type="text"
                        value={draft.final_domain || ''}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_domain', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`draft-4-${draft.id}`}>Difficulty</label>
                      <select
                        id={`draft-4-${draft.id}`}
                        disabled={isLocked}
                        value={draft.final_difficulty || 'MEDIUM'}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_difficulty', e.target.value)}
                      >
                        <option value="EASY">Easy</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HARD">Hard</option>
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`draft-5-${draft.id}`}>Marks</label>
                      <input
                        id={`draft-5-${draft.id}`}
                        disabled={isLocked}
                        type="number"
                        step="1"
                        min="1"
                        value={draft.final_marks ?? 1}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_marks', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`draft-6-${draft.id}`}>Marks lost if wrong</label>
                      <input
                        id={`draft-6-${draft.id}`}
                        disabled={isLocked}
                        type="number"
                        step="any"
                        min="0"
                        value={draft.final_negativeMarks ?? 0}
                        onChange={(e) => updateLocalDraft(draft.id, 'final_negativeMarks', e.target.value)}
                      />
                    </div>
                  </div>

                  {draft.final_questionType === 'NUMERICAL' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                      {[
                        { field: 'final_numericalAnswer', label: 'Correct answer *', value: draft.final_numericalAnswer ?? '' },
                        { field: 'final_tolerance', label: 'Tolerance (+/-)', value: draft.final_tolerance ?? 0, min: '0' },
                      ].map(({ field, label, value, min }) => (
                        <div key={field}>
                          <label className="field-label" htmlFor={`${field}-${draft.id}`}>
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
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {draft.final_questionType !== 'NUMERICAL' && (draft.options || []).length > 0 && (
                    <div style={{ display: 'grid', gap: '0.45rem', marginBottom: '1rem' }}>
                      <span className="field-label" style={{ margin: 0 }}>Options (select the correct {draft.final_questionType === 'SINGLE_CORRECT' ? 'one' : 'ones'})</span>
                      {draft.options.map((opt) => (
                        <div key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <input
                            type={draft.final_questionType === 'SINGLE_CORRECT' ? 'radio' : 'checkbox'}
                            name={`correct-${draft.id}`}
                            aria-label={`Mark "${opt.final_text || 'option'}" as correct`}
                            disabled={isLocked}
                            checked={Boolean(opt.final_isCorrect)}
                            onChange={(e) => updateLocalOption(draft, opt.id, 'final_isCorrect', e.target.checked)}
                            style={{ width: '18px', height: '18px' }}
                          />
                          <div style={{ flex: 1 }}>
                            <input
                              type="text"
                              disabled={isLocked}
                              value={opt.final_text || ''}
                              onChange={(e) => updateLocalOption(draft, opt.id, 'final_text', e.target.value)}
                              aria-label="Option text"
                              style={opt.final_isCorrect ? { borderColor: 'var(--action)', background: 'var(--color-primary-light)' } : undefined}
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
                        className="btn btn-secondary btn-small"
                      >
                        <Save size={14} /> Save
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => markReady(draft)}
                        className="btn btn-primary btn-small"
                      >
                        <CheckCircle2 size={14} /> Save and mark ready
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDiscardId(draft.id)}
                        className="btn btn-danger-quiet btn-small"
                        style={{ marginLeft: 'auto' }}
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
        title="Discard this draft?"
        message="It won't be added to the question bank."
        confirmLabel="Discard"
        variant="danger"
        isProcessing={busyId === confirmDiscardId}
        onConfirm={handleConfirmDiscard}
        onCancel={() => setConfirmDiscardId(null)}
      />

      <ConfirmModal
        isOpen={confirmBatchOpen}
        title="Add to the question bank?"
        message={`${readyCount} ready question${readyCount === 1 ? '' : 's'} will be added.`}
        confirmLabel="Add questions"
        variant="primary"
        isProcessing={busyId === 'batch'}
        onConfirm={handleConfirmBatch}
        onCancel={() => setConfirmBatchOpen(false)}
      />
    </Page>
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
