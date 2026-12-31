'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ImageUploader } from '@/components/admin/ImageUploader';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import styles from '../form.module.css';

const QUESTION_TYPES = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERICAL'];
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];

function EditQuestionContent() {
  const router = useRouter();
  const params = useParams();
  const { apiFetch } = useAdminApi();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [formData, setFormData] = useState({
    statement: '',
    questionType: '',
    domain: '',
    difficulty: '',
    marks: '1',
    negativeMarks: '0',
    options: [],
    numericalAnswer: '',
    tolerance: '0',
    imageUrls: [],
  });

  useEffect(() => {
    const fetchQuestion = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await apiFetch(`/api/question/${params.questionId}`);
        const question = res.data?.data || res.data;
        setReferenceNo(question.referenceNo || '');
        setFormData({
          statement: question.statement || '',
          questionType: question.questionType || '',
          domain: question.domain || '',
          difficulty: question.difficulty || '',
          options: question.options || [],
          marks: question.marks ?? 1,
          negativeMarks: question.negativeMarks ?? 0,
          numericalAnswer: question.numericalAnswer?.value ?? '',
          tolerance: question.numericalAnswer?.tolerance ?? 0,
          imageUrls: Array.isArray(question.imageUrls) ? question.imageUrls : [],
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (params.questionId) {
      fetchQuestion();
    }
  }, [params.questionId, apiFetch]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setError('');
  };

  const handleQuestionTypeChange = (type) => {
    setFormData((prev) => ({
      ...prev,
      questionType: type,
      ...(type === 'NUMERICAL' && { options: [] }),
    }));
  };

  const handleOptionChange = (index, field, value) => {
    const newOptions = formData.options.map((opt, i) => {
      if (field === 'isCorrect' && value && formData.questionType === 'SINGLE_CORRECT') {
        return { ...opt, isCorrect: i === index };
      }
      return i === index ? { ...opt, [field]: value } : opt;
    });
    setFormData((prev) => ({
      ...prev,
      options: newOptions,
    }));
  };

  const addOption = () => {
    setFormData((prev) => ({
      ...prev,
      options: [...prev.options, { text: '', isCorrect: false }],
    }));
  };

  const removeOption = (index) => {
    setFormData((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index),
    }));
  };

  const validateForm = () => {
    if (!formData.statement.trim()) {
      setError('Question statement is required');
      return false;
    }

    if (!formData.domain.trim()) {
      setError('Domain is required');
      return false;
    }

    if (formData.questionType === 'SINGLE_CORRECT' || formData.questionType === 'MULTIPLE_CORRECT') {
      if (formData.options.length < 2) {
        setError(`At least 2 options are required for ${formData.questionType} questions`);
        return false;
      }

      if (formData.options.some((opt) => !opt.text.trim())) {
        setError('All options must have text');
        return false;
      }

      const correctCount = formData.options.filter((opt) => opt.isCorrect).length;
      if (correctCount === 0) {
        setError('At least one option must be marked as correct');
        return false;
      }

      if (formData.questionType === 'SINGLE_CORRECT' && correctCount > 1) {
        setError('Only one option can be marked as correct for SINGLE_CORRECT questions');
        return false;
      }
    } else if (formData.questionType === 'NUMERICAL') {
      if (!formData.numericalAnswer && formData.numericalAnswer !== 0) {
        setError('Numerical answer is required');
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        statement: formData.statement,
        questionType: formData.questionType,
        domain: formData.domain,
        difficulty: formData.difficulty,
        marks: Number(formData.marks),
        negativeMarks: Number(formData.negativeMarks || 0),
        imageUrls: formData.imageUrls,
      };

      if (formData.questionType === 'SINGLE_CORRECT' || formData.questionType === 'MULTIPLE_CORRECT') {
        payload.options = formData.options;
      } else if (formData.questionType === 'NUMERICAL') {
        payload.numericalAnswer = parseFloat(formData.numericalAnswer);
        payload.tolerance = Number(formData.tolerance || 0);
      }

      const res = await apiFetch(`/api/question/${params.questionId}`, {
        method: 'PUT',
        body: payload,
      });

      if (res.ok) {
        router.push('/questions');
      } else {
        setError(res.data?.message || 'Failed to update question');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        <div style={{
          display: 'inline-block',
          width: '40px',
          height: '40px',
          border: '4px solid #e5e7eb',
          borderTop: '4px solid #75B06F',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
        }}></div>
        <p style={{ marginTop: '1rem', color: '#6b7280' }}>Loading question...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div className={styles.formContainer}>
      <div className={styles.formCard}>
        <div className={styles.formHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1>Edit Question</h1>
            {referenceNo && <ReferenceBadge value={referenceNo} />}
          </div>
          <p>Update the question details</p>
        </div>

        {error && <div className={styles.errorAlert}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className={styles.formSection}>
            <h2 className={styles.sectionTitle}>Question Type (Immutable)</h2>
            <div className={styles.typeToggle}>
              {QUESTION_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  disabled
                  title="Question type cannot be changed after creation"
                  className={`${styles.typeOption} ${formData.questionType === type ? styles.active : ''
                    }`}
                  style={{ cursor: 'not-allowed', opacity: formData.questionType === type ? 1 : 0.45 }}
                >
                  {type === 'SINGLE_CORRECT'
                    ? 'Single Correct'
                    : type === 'MULTIPLE_CORRECT'
                      ? 'Multiple Correct'
                      : 'Numerical'}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.formSection}>
            <h2 className={styles.sectionTitle}>Basic Information</h2>

            <div className={styles.formGroup}>
              <label htmlFor="statement">Question Statement *</label>
              <textarea
                id="statement"
                name="statement"
                placeholder="Enter the question..."
                value={formData.statement}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <ImageUploader
                imageUrls={formData.imageUrls}
                onChange={(urls) => setFormData((prev) => ({ ...prev, imageUrls: urls }))}
              />
            </div>

            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label htmlFor="domain">Domain *</label>
                <input
                  id="domain"
                  type="text"
                  name="domain"
                  placeholder="e.g., Web Development"
                  value={formData.domain}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="difficulty">Difficulty *</label>
                <select
                  id="difficulty"
                  name="difficulty"
                  value={formData.difficulty}
                  onChange={handleInputChange}
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label htmlFor="marks">Marks * (exams that already include this question keep their marks)</label>
                <input
                  id="marks"
                  name="marks"
                  type="number"
                  min="1"
                  step="1"
                  value={formData.marks}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="negativeMarks">Negative Marks (positive value, e.g. 0.25)</label>
                <input
                  id="negativeMarks"
                  name="negativeMarks"
                  type="number"
                  min="0"
                  step="any"
                  value={formData.negativeMarks}
                  onChange={handleInputChange}
                />
              </div>
            </div>
          </div>

          {(formData.questionType === 'SINGLE_CORRECT' || formData.questionType === 'MULTIPLE_CORRECT') && (
            <div className={styles.formSection}>
              <h2 className={styles.sectionTitle}>Options</h2>
              <div className={styles.optionsContainer}>
                {formData.options.map((option, index) => (
                  <div key={index} className={styles.optionItem}>
                    <div className={styles.optionText}>
                      <input
                        type="text"
                        placeholder={`Option ${index + 1}`}
                        value={option.text}
                        onChange={(e) =>
                          handleOptionChange(index, 'text', e.target.value)
                        }
                      />
                    </div>
                    <div className={styles.optionCheckbox}>
                      <input
                        type={formData.questionType === 'SINGLE_CORRECT' ? 'radio' : 'checkbox'}
                        name={formData.questionType === 'SINGLE_CORRECT' ? 'singleCorrectOption' : undefined}
                        id={`correct-${index}`}
                        checked={option.isCorrect}
                        onChange={(e) =>
                          handleOptionChange(index, 'isCorrect', e.target.checked)
                        }
                      />
                      <label htmlFor={`correct-${index}`}>Correct</label>
                    </div>
                    <div className={styles.optionButtons}>
                      <button
                        type="button"
                        className={styles.removeButton}
                        onClick={() => removeOption(index)}
                        disabled={formData.options.length <= 2}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className={styles.addOptionButton}
                onClick={addOption}
              >
                + Add Option
              </button>
            </div>
          )}

          {formData.questionType === 'NUMERICAL' && (
            <div className={styles.formSection}>
              <h2 className={styles.sectionTitle}>Numerical Answer</h2>
              <div className={styles.formGroup}>
                <label htmlFor="numericalAnswer">Answer *</label>
                <input
                  id="numericalAnswer"
                  type="number"
                  step="any"
                  placeholder="Enter the numerical answer"
                  value={formData.numericalAnswer}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      numericalAnswer: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="tolerance">Tolerance (+/-)</label>
                <input
                  id="tolerance"
                  name="tolerance"
                  type="number"
                  min="0"
                  step="any"
                  value={formData.tolerance}
                  onChange={handleInputChange}
                />
              </div>
            </div>
          )}

          <div className={styles.formActions}>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={submitting}
            >
              {submitting && <span className={styles.loadingSpinner}></span>}
              {submitting ? 'Updating...' : 'Update Question'}
            </button>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={() => router.push('/questions')}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditQuestionPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <EditQuestionContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
