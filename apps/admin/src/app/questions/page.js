'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import { Alert, DifficultyBadge, EmptyState, Loading, Page, PageHeader, TypeBadge } from '@/components/admin/ui';
import MathText from '@/components/MathText';
import { fetchAllQuestions } from '@/lib/fetchAllQuestions';
import { questionTypeLabel, truncate } from '@/lib/format';
import styles from './questions.module.css';

const NO_FILTERS = { search: '', domain: '', type: '', difficulty: '' };

function QuestionsContent() {
  const { apiFetch } = useAdminApi();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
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
      setSuccessMessage('Question deleted');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsDeleting(false);
      setConfirmDeleteId(null);
    }
  };

  const updateFilter = (name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  };

  const domains = [...new Set(questions.map((q) => q.domain).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const hasFilters = Object.values(filters).some(Boolean);

  const filteredQuestions = questions.filter((q) => {
    const term = filters.search.trim().toLowerCase();
    return (
      (!filters.domain || q.domain === filters.domain) &&
      (!filters.type || q.questionType === filters.type) &&
      (!filters.difficulty || q.difficulty === filters.difficulty) &&
      (!term || q.statement?.toLowerCase().includes(term) || q.referenceNo?.toLowerCase().includes(term))
    );
  });

  const totalPages = Math.ceil(filteredQuestions.length / itemsPerPage);
  // Deleting the last question of the last page must not leave an empty page
  const page = Math.min(requestedPage, Math.max(1, totalPages));
  const firstIndex = (page - 1) * itemsPerPage;
  const paginatedQuestions = filteredQuestions.slice(firstIndex, firstIndex + itemsPerPage);

  const pageButtons = Math.min(5, totalPages);
  const firstPageButton = Math.max(1, Math.min(page - 2, totalPages - pageButtons + 1));

  return (
    <Page>
      <PageHeader
        title="Question bank"
        subtitle="Questions here can be added to any draft exam."
        actions={
          <Link href="/questions/create" className="btn btn-primary"><Plus size={16} /> New question</Link>
        }
      />

      <Alert>{error}</Alert>
      <Alert type="success" floating>{successMessage}</Alert>

      {!loaded ? (
        loading || !error ? (
          <Loading label="Loading questions…" />
        ) : (
          <button type="button" className="btn btn-secondary" style={{ justifySelf: 'start' }} onClick={fetchQuestions}>Try again</button>
        )
      ) : questions.length === 0 ? (
        <EmptyState
          title="No questions yet"
          action={<Link href="/questions/create" className="btn btn-primary">Create a question</Link>}
        >
          Write one yourself, or extract a set from a document in AI drafts.
        </EmptyState>
      ) : (
        <>
          <div className={styles.filters}>
            <div className={styles.search}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search questions"
                placeholder="Search by question or ref ID"
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
              />
            </div>
            <select aria-label="Domain" value={filters.domain} onChange={(e) => updateFilter('domain', e.target.value)}>
              <option value="">All domains</option>
              {domains.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select aria-label="Type" value={filters.type} onChange={(e) => updateFilter('type', e.target.value)}>
              <option value="">All types</option>
              {['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERICAL'].map((t) => (
                <option key={t} value={t}>{questionTypeLabel(t)}</option>
              ))}
            </select>
            <select aria-label="Difficulty" value={filters.difficulty} onChange={(e) => updateFilter('difficulty', e.target.value)}>
              <option value="">Any difficulty</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>

          {filteredQuestions.length === 0 ? (
            <EmptyState
              title="No matching questions"
              action={<button type="button" className="btn btn-secondary" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>}
            />
          ) : (
            <>
              <div className="card card-flush">
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Ref ID</th>
                      <th>Question</th>
                      <th>Type</th>
                      <th>Domain</th>
                      <th>Difficulty</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedQuestions.map((question) => (
                      <tr key={question.id}>
                        <td><ReferenceBadge value={question.referenceNo} /></td>
                        <td className={styles.statement}>
                          <MathText text={truncate(question.statement, 140)} />
                        </td>
                        <td><TypeBadge type={question.questionType} /></td>
                        <td>{question.domain || '—'}</td>
                        <td><DifficultyBadge difficulty={question.difficulty} /></td>
                        <td>
                          <div className={styles.rowActions}>
                            <Link href={`/questions/${question.id}`} className="btn btn-secondary btn-small">Edit</Link>
                            <button
                              type="button"
                              className="btn btn-danger-quiet btn-small"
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

              <div className={styles.footer}>
                <p>
                  {firstIndex + 1}–{firstIndex + paginatedQuestions.length} of {filteredQuestions.length}
                  {hasFilters && ` (filtered from ${questions.length})`}
                </p>
                {totalPages > 1 && (
                  <nav className={styles.pagination} aria-label="Pages">
                    <button type="button" onClick={() => setPage(1)} disabled={page === 1}>← First</button>
                    <button type="button" onClick={() => setPage(page - 1)} disabled={page === 1}>← Prev</button>
                    {Array.from({ length: pageButtons }, (_, i) => firstPageButton + i).map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-current={n === page ? 'page' : undefined}
                        className={styles.pageNumber}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </button>
                    ))}
                    <button type="button" onClick={() => setPage(page + 1)} disabled={page === totalPages}>Next →</button>
                    <button type="button" onClick={() => setPage(totalPages)} disabled={page === totalPages}>Last →</button>
                  </nav>
                )}
              </div>
            </>
          )}
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDeleteId)}
        title="Delete this question?"
        message="It will be removed from the question bank. Questions used in a published or closed exam can't be deleted."
        confirmLabel="Delete"
        variant="danger"
        isProcessing={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </Page>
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
