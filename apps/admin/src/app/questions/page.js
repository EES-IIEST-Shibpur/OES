'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import MathText from '@/components/MathText';
import { fetchAllQuestions } from '@/lib/fetchAllQuestions';
import styles from './questions.module.css';

/**
 * OPTIMIZED QUESTIONS PAGE - NO AUTO-FETCH
 * 
 * Performance Pattern:
 * - Page renders instantly (no API calls on mount)
 * - Questions are fetched ONLY when user clicks "Load Questions"
 * - Filters and search work on already-loaded data
 * - Delete operations update local state immediately
 */
function QuestionsContent() {
  const router = useRouter();
  const { apiFetch } = useAdminApi();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [filterDomain, setFilterDomain] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [requestedPage, setPage] = useState(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const itemsPerPage = 10;

  const fetchQuestions = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setQuestions(await fetchAllQuestions(apiFetch));
      setLoaded(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const handleDelete = (questionId) => {
    setConfirmDeleteId(questionId);
  };

  const confirmDelete = async () => {
    if (!confirmDeleteId) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/question/${confirmDeleteId}`, { method: 'DELETE' });
      setQuestions((prev) => prev.filter((q) => q.id !== confirmDeleteId));
      setSuccessMessage('Question deleted successfully');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsDeleting(false);
      setConfirmDeleteId(null);
    }
  };

  const filteredQuestions = questions.filter((q) => {
    const term = searchTerm.toLowerCase();
    const matchesDomain = !filterDomain || q.domain?.toLowerCase().includes(filterDomain.toLowerCase());
    const matchesSearch =
      !searchTerm ||
      q.statement?.toLowerCase().includes(term) ||
      q.referenceNo?.toLowerCase().includes(term);
    return matchesDomain && matchesSearch;
  });

  const totalPages = Math.ceil(filteredQuestions.length / itemsPerPage);
  // Deleting the last question of the last page must not leave an empty page
  const page = Math.min(requestedPage, Math.max(1, totalPages));

  const paginatedQuestions = filteredQuestions.slice(
    (page - 1) * itemsPerPage,
    page * itemsPerPage
  );

  const getDifficultyClass = (difficulty) => {
    const lower = difficulty?.toLowerCase() || '';
    if (lower === 'easy') return styles.easy;
    if (lower === 'medium') return styles.medium;
    if (lower === 'hard') return styles.hard;
    return '';
  };

  return (
    <div className={styles.questionsContainer}>
      <div className={styles.questionsHeader}>
        <div className={styles.questionsTitle}>
          <h1>Manage Questions</h1>
          <p>Create, edit, and delete exam questions</p>
        </div>
        <button
          className={styles.createButton}
          onClick={() => router.push('/questions/create')}
        >
          + Create Question
        </button>
      </div>

      {error && <div className={styles.errorAlert}>{error}</div>}
      {successMessage && <div className={styles.successAlert}>{successMessage}</div>}

      {/* Load Button - Only shown when data not loaded */}
      {!loaded && (
        <div className={styles.loadSection}>
          <button
            className={styles.loadButton}
            onClick={fetchQuestions}
            disabled={loading}
          >
            {loading ? 'Loading Questions...' : 'Load Questions'}
          </button>
        </div>
      )}

      {/* Filters - Only shown after data is loaded */}
      {loaded && (
        <div className={styles.filterSection}>
          <div className={styles.searchBox}>
            <input
              type="text"
              placeholder="Search by question statement..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className={styles.filterGrid}>
            <div className={styles.filterGroup}>
              <label>Filter by Domain</label>
              <input
                type="text"
                placeholder="e.g., Web Development, Mathematics"
                value={filterDomain}
                onChange={(e) => {
                  setFilterDomain(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Results - Only shown after data is loaded */}
      {loaded && (
        <>
          {questions.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyStateText}>No questions yet</p>
              <button
                className={styles.emptyStateButton}
                onClick={() => router.push('/questions/create')}
              >
                Create First Question
              </button>
            </div>
          ) : filteredQuestions.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyStateText}>No questions match your filter</p>
            </div>
          ) : (
            <>
              <div className={styles.questionsTable}>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th className={styles.tableHeader}>Ref ID</th>
                        <th className={styles.tableHeader}>Question Statement</th>
                        <th className={styles.tableHeader}>Type</th>
                        <th className={styles.tableHeader}>Domain</th>
                        <th className={styles.tableHeader}>Difficulty</th>
                        <th className={styles.tableHeader}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedQuestions.map((question) => (
                        <tr key={question.id} className={styles.tableRow}>
                          <td className={styles.tableCell}>
                            <ReferenceBadge value={question.referenceNo} />
                          </td>
                          <td className={styles.tableCell}>
                            <MathText text={question.statement?.length > 100 ? `${question.statement.substring(0, 100)}...` : question.statement} />
                          </td>
                          <td className={styles.tableCell}>
                            <span className={styles.questionType}>
                              {question.questionType || 'MULTIPLE_CORRECT'}
                            </span>
                          </td>
                          <td className={styles.tableCell}>{question.domain || 'N/A'}</td>
                          <td className={styles.tableCell}>
                            <span className={`${styles.difficulty} ${getDifficultyClass(question.difficulty)}`}>
                              {question.difficulty || 'N/A'}
                            </span>
                          </td>
                          <td className={styles.tableCell}>
                            <div className={styles.actionButtons}>
                              <button
                                className={styles.editButton}
                                onClick={() => router.push(`/questions/${question.id}`)}
                              >
                                Edit
                              </button>
                              <button
                                className={styles.deleteButton}
                                onClick={() => handleDelete(question.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {totalPages > 1 && (
                <div className={styles.pagination}>
                  <button
                    className={styles.pageButton}
                    onClick={() => setPage(1)}
                    disabled={page === 1}
                  >
                    ← First
                  </button>
                  <button
                    className={styles.pageButton}
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                  >
                    ← Prev
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = Math.max(1, page - 2) + i;
                    if (pageNum > totalPages) return null;
                    return (
                      <button
                        key={pageNum}
                        className={`${styles.pageButton} ${page === pageNum ? styles.active : ''}`}
                        onClick={() => setPage(pageNum)}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    className={styles.pageButton}
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                  >
                    Next →
                  </button>
                  <button
                    className={styles.pageButton}
                    onClick={() => setPage(totalPages)}
                    disabled={page === totalPages}
                  >
                    Last →
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDeleteId)}
        title="Delete Question"
        message="Are you sure you want to delete this question? Questions used in published/closed exams cannot be deleted."
        confirmLabel="Delete"
        variant="danger"
        isProcessing={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <QuestionsContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
