'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { BarChart3, Check, Pencil, Plus, Send, ShieldAlert } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import { Alert, DifficultyBadge, EmptyState, ExamStatusBadge, Loading, Page, PageHeader, TypeBadge } from '@/components/admin/ui';
import { formatDateTime, truncate } from '@/lib/format';
import MathText from '@/components/MathText';
import styles from './examDetails.module.css';

function ExamDetailsContent() {
  const params = useParams();
  const { apiFetch } = useAdminApi();
  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'remove' | 'publish', questionId? }
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const fetchExam = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await apiFetch(`/api/exam/${params.examId}`);
        const examData = res.data?.exam || res.data;
        setExam(examData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (params.examId) {
      fetchExam();
    }
  }, [params.examId, apiFetch]);

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setIsProcessing(true);
    setError('');
    try {
      if (confirmAction.type === 'remove') {
        const res = await apiFetch(`/api/exam/${params.examId}/questions`, {
          method: 'POST',
          body: { removeQuestionIds: [confirmAction.questionId] },
        });
        if (!res.ok) {
          setError(res.data?.message || 'Failed to remove question');
          return;
        }
        setExam((prev) => ({
          ...prev,
          questions: prev.questions.filter((q) => q.id !== confirmAction.questionId),
        }));
        setSuccessMessage('Question removed');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        await apiFetch(`/api/exam/${params.examId}/publish`, { method: 'POST' });
        setExam((prev) => ({ ...prev, state: 'PUBLISHED' }));
        setSuccessMessage('Exam published');
        setTimeout(() => setSuccessMessage(''), 3000);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
      setConfirmAction(null);
    }
  };

  if (loading) return <Loading label="Loading exam…" />;

  if (!exam) {
    return (
      <Page>
        <PageHeader title="Exam not available" backHref="/exams" backLabel="Exams" />
        <Alert>{error || 'Exam not found'}</Alert>
      </Page>
    );
  }

  const questions = exam.questions || [];
  const isDraft = exam.state === 'DRAFT';
  const base = `/exams/${params.examId}`;
  const totalMarks = questions.reduce(
    (sum, q) => sum + Number(q.ExamQuestion?.marksForEachQuestion ?? q.marks ?? 0),
    0
  );

  const steps = [
    { label: 'Set schedule', done: true },
    { label: 'Add questions', done: questions.length > 0 },
    { label: 'Publish', done: false },
  ];
  const currentStep = steps.findIndex((step) => !step.done);

  return (
    <Page>
      <PageHeader
        title={exam.title}
        subtitle={exam.description}
        referenceNo={exam.referenceNo}
        badge={<ExamStatusBadge exam={exam} />}
        backHref="/exams"
        backLabel="Exams"
        actions={
          isDraft ? (
            <>
              <Link href={`${base}/edit`} className="btn btn-secondary"><Pencil size={15} /> Edit details</Link>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setConfirmAction({ type: 'publish' })}
                disabled={questions.length === 0}
                title={questions.length === 0 ? 'Add at least 1 question before publishing' : undefined}
              >
                <Send size={15} /> Publish
              </button>
            </>
          ) : (
            <>
              <Link href={`${base}/violations`} className="btn btn-secondary"><ShieldAlert size={15} /> Violations</Link>
              <Link href={`${base}/monitor`} className="btn btn-primary"><BarChart3 size={15} /> Monitor</Link>
            </>
          )
        }
      />

      <Alert>{error}</Alert>
      <Alert type="success" floating>{successMessage}</Alert>

      {isDraft && (
        <ol className={styles.steps}>
          {steps.map((step, i) => (
            <li
              key={step.label}
              className={step.done ? styles.done : i === currentStep ? styles.current : ''}
              aria-current={i === currentStep ? 'step' : undefined}
            >
              <span className={styles.stepMark}>{step.done ? <Check size={14} aria-label="Done" /> : i + 1}</span>
              {step.label}
            </li>
          ))}
        </ol>
      )}

      <dl className={`card ${styles.info}`}>
        <div><dt>Opens</dt><dd>{formatDateTime(exam.startTime)}</dd></div>
        <div><dt>Closes</dt><dd>{formatDateTime(exam.endTime)}</dd></div>
        <div><dt>Time allowed</dt><dd>{exam.durationMinutes || 0} minutes</dd></div>
        <div><dt>Total marks</dt><dd>{totalMarks}</dd></div>
      </dl>

      <div className={styles.sectionHeader}>
        <h2 className="section-title">Questions ({questions.length})</h2>
        {isDraft && questions.length > 0 && (
          <Link href={`${base}/add-questions`} className="btn btn-secondary"><Plus size={15} /> Add questions</Link>
        )}
      </div>

      {questions.length === 0 ? (
        <EmptyState
          title="No questions yet"
          action={isDraft && (
            <Link href={`${base}/add-questions`} className="btn btn-primary"><Plus size={15} /> Add questions</Link>
          )}
        >
          {isDraft ? 'Pick questions from the question bank. You need at least one to publish.' : 'This exam has no questions.'}
        </EmptyState>
      ) : (
        <div className="card card-flush">
          <table className={`stack-table ${styles.table}`}>
            <thead>
              <tr>
                <th>#</th>
                <th>Question</th>
                <th>Type</th>
                <th>Domain</th>
                <th>Difficulty</th>
                <th>Marks</th>
                <th>Ref ID</th>
                {isDraft && <th><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody>
              {questions.map((question, index) => (
                <tr key={question.id}>
                  <td data-label="Question no.">{index + 1}</td>
                  <td className={styles.statement}><MathText text={truncate(question.statement, 160)} /></td>
                  <td data-label="Type"><TypeBadge type={question.questionType} /></td>
                  <td data-label="Domain">{question.domain || '—'}</td>
                  <td data-label="Difficulty"><DifficultyBadge difficulty={question.difficulty} /></td>
                  <td data-label="Marks">{question.ExamQuestion?.marksForEachQuestion ?? question.marks}</td>
                  <td data-label="Ref ID"><ReferenceBadge value={question.referenceNo} /></td>
                  {isDraft && (
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger-quiet btn-small"
                        onClick={() => setConfirmAction({ type: 'remove', questionId: question.id })}
                      >
                        Remove
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.type === 'publish' ? 'Publish this exam?' : 'Remove this question?'}
        message={
          confirmAction?.type === 'publish'
            ? "Students will be able to take it during its scheduled window. You can't edit or delete it after publishing."
            : 'It will be taken out of this exam but stay in the question bank.'
        }
        confirmLabel={confirmAction?.type === 'publish' ? 'Publish' : 'Remove'}
        variant={confirmAction?.type === 'publish' ? 'primary' : 'danger'}
        isProcessing={isProcessing}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />
    </Page>
  );
}

export default function ExamDetailsPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <ExamDetailsContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
