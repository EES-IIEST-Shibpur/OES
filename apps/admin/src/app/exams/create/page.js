'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Alert, Page, PageHeader } from '@/components/admin/ui';
import styles from '../examForm.module.css';

function CreateExamContent() {
  const router = useRouter();
  const { apiFetch } = useAdminApi();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    durationMinutes: '',
    startTime: '',
    endTime: '',
  });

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

    setLoading(true);
    setError('');

    try {
      const payload = {
        title: formData.title,
        description: formData.description,
        durationMinutes: parseInt(formData.durationMinutes),
        startTime: formData.startTime,
        endTime: formData.endTime,
      };

      const res = await apiFetch('/api/exam/create', {
        method: 'POST',
        body: payload,
      });

      if (res.ok) {
        const createdExamId = res.data?.exam?.id;
        router.push(createdExamId ? `/exams/${createdExamId}` : '/exams');
      } else {
        setError(res.data?.message || 'Failed to create exam');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page narrow>
      <PageHeader
        title="New exam"
        subtitle="Saved as a draft. You'll add questions next, and publish when it's ready."
        backHref="/exams"
        backLabel="Exams"
      />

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
              onClick={() => router.push('/exams')}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Create exam'}
            </button>
          </div>
        </form>
      </div>
    </Page>
  );
}

export default function CreateExamPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <CreateExamContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
