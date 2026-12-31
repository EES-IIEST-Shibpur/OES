'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, Loading, Page, PageHeader } from '@/components/admin/ui';
import styles from '../../examForm.module.css';

// Strip timezone offset (+05:30 / Z) so <input type="datetime-local"> accepts the value
function toDateTimeLocal(value) {
  if (!value) return '';
  return String(value).replace(/([+-]\d{2}:\d{2}|Z)$/, '').slice(0, 16);
}

function EditExamContent() {
  const router = useRouter();
  const params = useParams();
  const { apiFetch } = useAdminApi();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    durationMinutes: '',
    startTime: '',
    endTime: '',
  });


  useEffect(() => {
    const fetchExam = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await apiFetch(`/api/exam/${params.examId}`);
        const examData = res.data?.exam || res.data;
        setFormData({
          title: examData.title || '',
          description: examData.description || '',
          durationMinutes: examData.durationMinutes || '',
          startTime: toDateTimeLocal(examData.startTime),
          endTime: toDateTimeLocal(examData.endTime),
        });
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

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setError('');
  };

  const validateForm = () => {
    if (!formData.title.trim()) {
      setError('Exam title is required');
      return false;
    }

    if (!formData.description.trim()) {
      setError('Exam description is required');
      return false;
    }

    const duration = Number(formData.durationMinutes);
    if (!formData.durationMinutes || Number.isNaN(duration) || duration <= 0) {
      setError('Duration must be a positive number of minutes');
      return false;
    }

    if (!formData.startTime) {
      setError('Start time is required');
      return false;
    }

    if (!formData.endTime) {
      setError('End time is required');
      return false;
    }

    const startTime = new Date(formData.startTime);
    const endTime = new Date(formData.endTime);

    if (endTime <= startTime) {
      setError('End time must be after start time');
      return false;
    }

    const windowMinutes = (endTime - startTime) / (1000 * 60);
    if (duration > windowMinutes) {
      setError(`Duration (${duration} min) cannot exceed the exam window (${Math.floor(windowMinutes)} min)`);
      return false;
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
        title: formData.title,
        description: formData.description,
        durationMinutes: parseInt(formData.durationMinutes),
        startTime: formData.startTime,
        endTime: formData.endTime,
      };

      const res = await apiFetch(`/api/exam/${params.examId}`, {
        method: 'PUT',
        body: payload,
      });

      if (res.ok) {
        router.push(`/exams/${params.examId}`);
      } else {
        setError(res.data?.message || 'Failed to update exam');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loading label="Loading exam…" />;

  return (
    <Page narrow>
      <PageHeader title="Edit exam" backHref={`/exams/${params.examId}`} backLabel="Back to exam" />

      <div className={styles.formCard}>
        <form onSubmit={handleSubmit}>
          <div className={styles.formSection}>
            <h2 className={styles.sectionTitle}>Details</h2>

            <div className={styles.formGroup}>
              <label htmlFor="title">
                Title <span className={styles.requiredField}>*</span>
              </label>
              <input
                id="title"
                type="text"
                name="title"
                placeholder="e.g. Network Theory Mock Test"
                value={formData.title}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="description">
                Description <span className={styles.requiredField}>*</span>
              </label>
              <textarea
                id="description"
                name="description"
                placeholder="Enter exam description..."
                value={formData.description}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="durationMinutes">
                Time allowed (minutes) <span className={styles.requiredField}>*</span>
              </label>
              <input
                id="durationMinutes"
                type="number"
                name="durationMinutes"
                placeholder="e.g., 90"
                min="1"
                value={formData.durationMinutes}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className={styles.formSection}>
            <h2 className={styles.sectionTitle}>Schedule</h2>

            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label htmlFor="startTime">
                  Opens <span className={styles.requiredField}>*</span>
                </label>
                <input
                  id="startTime"
                  type="datetime-local"
                  name="startTime"
                  value={formData.startTime}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="endTime">
                  Closes <span className={styles.requiredField}>*</span>
                </label>
                <input
                  id="endTime"
                  type="datetime-local"
                  name="endTime"
                  value={formData.endTime}
                  onChange={handleInputChange}
                  required
                />
              </div>
            </div>
          </div>

          <div className={styles.formActions}>
            {/* Next to the buttons, so it is visible wherever the form is scrolled */}
            {error && <div className={styles.formError}><Alert>{error}</Alert></div>}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => router.push(`/exams/${params.examId}`)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Updating...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </Page>
  );
}

export default function EditExamPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <EditExamContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
