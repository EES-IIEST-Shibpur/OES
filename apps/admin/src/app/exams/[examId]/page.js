'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import MathText from '@/components/MathText';
import styles from './examDetails.module.css';

function ExamDetailsContent() {
  const router = useRouter();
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

  const handleRemoveQuestion = (questionId) => {
    setConfirmAction({ type: 'remove', questionId });
  };

  const handlePublish = () => {
    setConfirmAction({ type: 'publish' });
  };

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
        setSuccessMessage('Question removed successfully');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        await apiFetch(`/api/exam/${params.examId}/publish`, { method: 'POST' });
        setExam((prev) => ({ ...prev, state: 'PUBLISHED' }));
        setSuccessMessage('Exam published successfully');
        setTimeout(() => {
          setSuccessMessage('');
          router.push('/exams');
        }, 1500);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
      setConfirmAction(null);
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleString();
    } catch {
      return dateString;
    }
  };

  const getDifficultyClass = (difficulty) => {
    const lower = difficulty?.toLowerCase() || '';
    if (lower === 'easy') return styles.easy;
    if (lower === 'medium') return styles.medium;
    if (lower === 'hard') return styles.hard;
    return '';
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.loadingSpinner}></div>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className={styles.examDetailsContainer}>
        <div className={styles.errorAlert}>Exam not found</div>
        <button
          className={styles.actionButton}
          onClick={() => router.push('/exams')}
        >
          Back to Exams
        </button>
      </div>
    );
  }

  return (
    <div className={styles.examDetailsContainer}>
      {error && <div className={styles.errorAlert}>{error}</div>}
      {successMessage && <div className={styles.successAlert}>{successMessage}</div>}

      <div className={styles.detailsCard}>
        <div className={styles.cardHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
            <h1>{exam.title}</h1>
            {exam.referenceNo && <ReferenceBadge value={exam.referenceNo} />}
          </div>
          <p>{exam.description}</p>
        </div>

        {/* 3-Step Exam Workflow Indicator */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
          {[
            { step: '1. Exam Details', done: true, hint: 'Schedule & duration saved' },
            { step: '2. Add Questions', done: (exam.questions?.length || 0) > 0, hint: `${exam.questions?.length || 0} attached` },
            { step: '3. Publish Exam', done: exam.state !== 'DRAFT', hint: exam.state === 'DRAFT' ? 'Lock & make live' : exam.state },
          ].map((s) => (
            <div
              key={s.step}
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: `1px solid ${s.done ? '#86efac' : '#fde68a'}`,
                background: s.done ? '#f0fdf4' : '#fffbeb',
              }}
            >
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: s.done ? '#166534' : '#92400e' }}>
                {s.done ? '✓ ' : '○ '}{s.step}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#4b5563', marginTop: '0.15rem' }}>{s.hint}</div>
            </div>
          ))}
        </div>

        <div className={styles.examInfo}>
          <div className={styles.infoGroup}>
            <span className={styles.infoLabel}>Duration</span>
            <span className={styles.infoValue}>{exam.durationMinutes || 0} minutes</span>
          </div>
          <div className={styles.infoGroup}>
            <span className={styles.infoLabel}>Start Time</span>
            <span className={styles.infoValue}>{formatDateTime(exam.startTime)}</span>
          </div>
          <div className={styles.infoGroup}>
            <span className={styles.infoLabel}>End Time</span>
            <span className={styles.infoValue}>{formatDateTime(exam.endTime)}</span>
          </div>
          <div className={styles.infoGroup}>
            <span className={styles.infoLabel}>Status</span>
            <span
              className={`${styles.statusBadge} ${
                exam.state === 'PUBLISHED' ? styles.statusPublished : 
                exam.state === 'CLOSED' ? styles.statusClosed : 
                styles.statusDraft
              }`}
            >
              {exam.state}
            </span>
          </div>
        </div>

        <div className={styles.questionsSection}>
          <h2 className={styles.sectionTitle}>
            Questions ({exam.questions?.length || 0})
          </h2>

          {exam.questions && exam.questions.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table className={styles.questionsTable}>
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Statement</th>
                    <th>Type</th>
                    <th>Domain</th>
                    <th>Difficulty</th>
                    {exam.state === 'DRAFT' && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {exam.questions.map((question) => (
                    <tr key={question.id}>
                      <td><ReferenceBadge value={question.referenceNo} /></td>
                      <td style={{ maxWidth: '340px' }}>
                        <MathText text={question.statement?.length > 120 ? `${question.statement.substring(0, 120)}...` : question.statement} />
                      </td>
                      <td>
                        <span className={styles.questionType}>
                          {question.questionType || 'MULTIPLE_CORRECT'}
                        </span>
                      </td>
                      <td>{question.domain || 'N/A'}</td>
                      <td>
                        <span className={`${styles.difficulty} ${getDifficultyClass(question.difficulty)}`}>
                          {question.difficulty || 'N/A'}
                        </span>
                      </td>
                      {exam.state === 'DRAFT' && (
                        <td>
                          <button
                            className={styles.removeQuestionButton}
                            onClick={() => handleRemoveQuestion(question.id)}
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
          ) : (
            <div className={styles.emptyQuestions}>
              <p>No questions added to this exam yet</p>
            </div>
          )}
        </div>

        <div className={styles.actionButtons}>
          <button
            className={styles.addQuestionsButton}
            onClick={() => router.push(`/exams/${params.examId}/add-questions`)}
            disabled={exam.state !== 'DRAFT'}
            title={exam.state !== 'DRAFT' ? 'Cannot add questions to published exams' : 'Add questions'}
          >
            + Add Questions
          </button>
          <button
            className={styles.editButton}
            onClick={() => router.push(`/exams/${params.examId}/edit`)}
            disabled={exam.state !== 'DRAFT'}
            title={exam.state !== 'DRAFT' ? 'Cannot edit published exams' : 'Edit exam'}
          >
            Edit Exam
          </button>
          {exam.state === 'DRAFT' && (
            <button
              className={styles.publishButton}
              onClick={handlePublish}
              disabled={(exam.questions?.length || 0) === 0}
              title={(exam.questions?.length || 0) === 0 ? 'Add at least 1 question before publishing' : 'Publish exam'}
            >
              Publish Exam
            </button>
          )}
          {exam.state !== 'DRAFT' && (
            <>
              <button
                className={styles.publishButton}
                onClick={() => router.push(`/exams/${params.examId}/monitor`)}
              >
                Live Monitor
              </button>
              <button
                className={styles.editButton}
                onClick={() => router.push(`/exams/${params.examId}/violations`)}
              >
                Violations &amp; Integrity
              </button>
            </>
          )}
          <button
            className={styles.backButton}
            onClick={() => router.push('/exams')}
          >
            Back to Exams
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.type === 'publish' ? 'Publish Exam' : 'Remove Question'}
        message={
          confirmAction?.type === 'publish'
            ? 'Are you sure you want to publish this exam? Published exams cannot be edited.'
            : 'Remove this question from the exam?'
        }
        confirmLabel={confirmAction?.type === 'publish' ? 'Publish' : 'Remove'}
        variant={confirmAction?.type === 'publish' ? 'primary' : 'danger'}
        isProcessing={isProcessing}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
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
