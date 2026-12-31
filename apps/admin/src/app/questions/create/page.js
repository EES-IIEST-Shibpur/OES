'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, Page, PageHeader } from '@/components/admin/ui';
import { ImageUploader } from '@/components/admin/ImageUploader';
import { humanize } from '@/lib/format';
import styles from '../form.module.css';

const QUESTION_TYPES = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERICAL'];
const DOMAINS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'History', 'Geography', 'Literature'];
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];

function QuestionFormContent() {
  const router = useRouter();
  const { apiFetch } = useAdminApi();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    statement: '',
    questionType: 'SINGLE_CORRECT',
    domain: '',
    difficulty: 'EASY',
    marks: '1',
    negativeMarks: '0',
    options: [
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
    ],
    numericalAnswer: '',
    tolerance: '0',
    imageUrls: [],
  });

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
      options:
        type === 'NUMERICAL'
          ? []
          : prev.options.length >= 2
            ? prev.options.map((opt) => ({ ...opt, isCorrect: false }))
            : [
                { text: '', isCorrect: false },
                { text: '', isCorrect: false },
                { text: '', isCorrect: false },
                { text: '', isCorrect: false },
              ],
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
    if (!formData.questionType) {
      setError('Please select a question type');
      return false;
    }

    if (!formData.statement.trim()) {
      setError('Question statement is required');
      return false;
    }

    if (!formData.domain.trim()) {
      setError('Domain is required');
      return false;
    }

    if (formData.questionType === 'SINGLE_CORRECT') {
      if (formData.options.length < 2) {
        setError('Add at least 2 options');
        return false;
      }

      if (formData.options.some((opt) => !opt.text.trim())) {
        setError('Fill in or remove the empty options');
        return false;
      }

      const correctCount = formData.options.filter((opt) => opt.isCorrect).length;
      if (correctCount !== 1) {
        setError('Mark one option as correct');
        return false;
      }
    } else if (formData.questionType === 'MULTIPLE_CORRECT') {
      if (formData.options.length < 2) {
        setError('Add at least 2 options');
        return false;
      }

      if (formData.options.some((opt) => !opt.text.trim())) {
        setError('Fill in or remove the empty options');
        return false;
      }

      if (!formData.options.some((opt) => opt.isCorrect)) {
        setError('Mark at least one option as correct');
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

    setLoading(true);
    setError('');

    try {
      const marksVal = parseFloat(formData.marks);
      const negMarksVal = parseFloat(formData.negativeMarks);

      const payload = {
        statement: formData.statement,
        questionType: formData.questionType,
        domain: formData.domain.trim(),
        difficulty: formData.difficulty,
        marks: Number.isFinite(marksVal) && marksVal > 0 ? marksVal : 1,
        negativeMarks: Number.isFinite(negMarksVal) && negMarksVal >= 0 ? negMarksVal : 0,
        imageUrls: formData.imageUrls,
      };

      if (formData.questionType === 'SINGLE_CORRECT' || formData.questionType === 'MULTIPLE_CORRECT') {
        payload.options = formData.options;
      } else if (formData.questionType === 'NUMERICAL') {
        payload.numericalAnswer = parseFloat(formData.numericalAnswer);
        const tolVal = parseFloat(formData.tolerance);
        payload.tolerance = Number.isFinite(tolVal) && tolVal >= 0 ? tolVal : 0;
      }

      const res = await apiFetch('/api/question/create', {
        method: 'POST',
        body: payload,
      });

      if (res.ok) {
        router.push('/questions');
      } else {
        setError(res.data?.message || 'Failed to create question');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page narrow>
      <PageHeader title="New question" backHref="/questions" backLabel="Question bank" />

      <div className={styles.formCard}>
        <form onSubmit={handleSubmit}>
          <div className={styles.formSection}>
            <h2 className={styles.sectionTitle}>Question type</h2>
            <div className={styles.typeToggle}>
              {QUESTION_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={formData.questionType === type}
                  className={`${styles.typeOption} ${formData.questionType === type ? styles.active : ''
                    }`}
                  onClick={() => handleQuestionTypeChange(type)}
                >
                  {type === 'SINGLE_CORRECT'
                    ? 'Single correct'
                    : type === 'MULTIPLE_CORRECT'
                      ? 'Multiple correct'
                      : 'Numerical'}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.formSection}>
            <h2 className={styles.sectionTitle}>Question details</h2>

            <div className={styles.formGroup}>
              <label htmlFor="statement">Question *</label>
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
                  name="domain"
                  type="text"
                  list="domain-options"
                  placeholder="Select or type a domain (e.g., Mathematics)"
                  value={formData.domain}
                  onChange={handleInputChange}
                  required
                />
                <datalist id="domain-options">
                  {DOMAINS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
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
                      {humanize(d)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label htmlFor="marks">Marks *</label>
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
                <label htmlFor="negativeMarks">Marks lost if wrong (e.g. 0.25)</label>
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

          {formData.questionType === 'SINGLE_CORRECT' && (
            <div className={styles.formSection}>
              <h2 className={styles.sectionTitle}>Options</h2>
              <div className={styles.optionsContainer}>
                {formData.options.map((option, index) => (
                  <div key={index} className={styles.optionItem}>
                    <div className={styles.optionText}>
                      <input
                        type="text"
                        aria-label={`Option ${index + 1}`}
                        placeholder={`Option ${index + 1}`}
                        value={option.text}
                        onChange={(e) =>
                          handleOptionChange(index, 'text', e.target.value)
                        }
                      />
                    </div>
                    <div className={styles.optionCheckbox}>
                      <input
                        type="radio"
                        id={`correct-${index}`}
                        name="correctOption"
                        checked={option.isCorrect}
                        onChange={() => {
                          const newOptions = formData.options.map((opt, i) => ({
                            ...opt,
                            isCorrect: i === index,
                          }));
                          setFormData((prev) => ({ ...prev, options: newOptions }));
                        }}
                      />
                      <label htmlFor={`correct-${index}`}>Correct</label>
                    </div>
                    <div className={styles.optionButtons}>
                      <button
                        type="button"
                        className="btn btn-danger-quiet btn-small"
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
                className={`btn btn-secondary btn-small ${styles.addOption}`}
                onClick={addOption}
              >
                + Add option
              </button>
            </div>
          )}

          {formData.questionType === 'MULTIPLE_CORRECT' && (
            <div className={styles.formSection}>
              <h2 className={styles.sectionTitle}>Options</h2>
              <div className={styles.optionsContainer}>
                {formData.options.map((option, index) => (
                  <div key={index} className={styles.optionItem}>
                    <div className={styles.optionText}>
                      <input
                        type="text"
                        aria-label={`Option ${index + 1}`}
                        placeholder={`Option ${index + 1}`}
                        value={option.text}
                        onChange={(e) =>
                          handleOptionChange(index, 'text', e.target.value)
                        }
                      />
                    </div>
                    <div className={styles.optionCheckbox}>
                      <input
                        type="checkbox"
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
                        className="btn btn-danger-quiet btn-small"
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
                className={`btn btn-secondary btn-small ${styles.addOption}`}
                onClick={addOption}
              >
                + Add option
              </button>
            </div>
          )}

          {formData.questionType === 'NUMERICAL' && (
            <div className={styles.formSection}>
              <h2 className={styles.sectionTitle}>Answer</h2>
              <div className={styles.formRow}>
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
                    placeholder="0"
                    value={formData.tolerance}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
            </div>
          )}

          <div className={styles.formActions}>
            {/* Next to the buttons, so it is visible wherever the form is scrolled */}
            {error && <div className={styles.formError}><Alert>{error}</Alert></div>}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => router.push('/questions')}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Create question'}
            </button>
          </div>
        </form>
      </div>
    </Page>
  );
}

export default function CreateQuestionPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <QuestionFormContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
