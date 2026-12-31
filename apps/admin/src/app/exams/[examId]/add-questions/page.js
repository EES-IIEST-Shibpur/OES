'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { useAdminApi } from '@/hooks/useAdminApi';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { ReferenceBadge } from '@/components/admin/ReferenceBadge';
import { Alert, DifficultyBadge, EmptyState, Loading, Page, PageHeader, TypeBadge } from '@/components/admin/ui';
import MathText from '@/components/MathText';
import { fetchAllQuestions } from '@/lib/fetchAllQuestions';
import { plural, truncate } from '@/lib/format';
import styles from '../addQuestions.module.css';

// Render long banks in steps; typesetting every formula at once makes the page sluggish
const PAGE_SIZE = 50;

function AddQuestionsContent() {
  const router = useRouter();
  const params = useParams();
  const { apiFetch } = useAdminApi();
  const [questions, setQuestions] = useState([]);
  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDomain, setFilterDomain] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError('');
        
        // Fetch exam details first to check status
        const examRes = await apiFetch(`/api/exam/${params.examId}`);
        const examData = examRes.data?.exam || examRes.data;
        setExam(examData);
        
        // If exam is not in DRAFT status, redirect
        if (examData.state !== 'DRAFT') {
          setError('Cannot add questions to a non-draft exam');
          setTimeout(() => {
            router.push(`/exams/${params.examId}`);
          }, 2000);
          return;
        }
        
        // Fetch questions and exclude any already attached to this exam
        const existingIds = new Set((examData.questions || []).map((q) => q.id));
        const allQuestions = await fetchAllQuestions(apiFetch);
        setQuestions(allQuestions.filter((q) => !existingIds.has(q.id)));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (params.examId) {
      fetchData();
    }
  }, [params.examId, apiFetch, router]);

  const handleToggleQuestion = (questionId) => {
    setSelectedQuestions((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  const handleAddQuestions = async () => {
    if (selectedQuestions.length === 0) {
      setError('Please select at least one question');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        addQuestionIds: selectedQuestions.map((id) => ({ questionId: id })),
      };

      const res = await apiFetch(`/api/exam/${params.examId}/questions`, {
        method: 'POST',
        body: payload,
      });

      if (res.ok) {
        setSuccessMessage('Questions added');
        setTimeout(() => {
          router.push(`/exams/${params.examId}`);
        }, 1500);
      } else {
        setError(res.data?.message || 'Failed to add questions');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const domains = [...new Set(questions.map((q) => q.domain).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const term = searchTerm.trim().toLowerCase();
  const filteredQuestions = questions.filter(
    (q) =>
      (!filterDomain || q.domain === filterDomain) &&
      (!term || q.statement?.toLowerCase().includes(term) || q.referenceNo?.toLowerCase().includes(term))
  );
  const visibleQuestions = filteredQuestions.slice(0, visibleCount);

  const selected = new Set(selectedQuestions);
  const allFilteredSelected = filteredQuestions.length > 0 && filteredQuestions.every((q) => selected.has(q.id));

  const toggleAllFiltered = () => {
    const ids = filteredQuestions.map((q) => q.id);
    setSelectedQuestions((prev) =>
      allFilteredSelected ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    );
  };

  if (loading) return <Loading label="Loading questions…" />;

  return (
    <Page>
      <PageHeader
        title="Add questions"
        subtitle={exam?.title ? `Choose from the question bank for "${exam.title}".` : undefined}
        referenceNo={exam?.referenceNo}
        backHref={`/exams/${params.examId}`}
        backLabel="Back to exam"
      />

      <Alert>{error}</Alert>
      <Alert type="success" floating>{successMessage}</Alert>

      {questions.length === 0 ? (
        !error && (
          <EmptyState
            title="Nothing left to add"
            action={<Link href="/questions/create" className="btn btn-primary">Create a question</Link>}
          >
            Every question in the bank is already in this exam, or the bank is empty.
          </EmptyState>
        )
      ) : (
        <>
          <div className={styles.filters}>
            <div className={styles.search}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search questions"
                placeholder="Search by question or ref ID"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
              />
            </div>
            <select
              aria-label="Domain"
              value={filterDomain}
              onChange={(e) => {
                setFilterDomain(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              <option value="">All domains</option>
              {domains.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          {filteredQuestions.length === 0 ? (
            <EmptyState title="No matching questions">Try another search or domain.</EmptyState>
          ) : (
            <div className="card card-flush">
              <label className={styles.selectAll}>
                <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} />
                Select all {filteredQuestions.length} {filteredQuestions.length < questions.length ? 'matching' : ''}
              </label>
              <ul className={styles.list}>
                {visibleQuestions.map((question) => (
                  <li key={question.id} className={selected.has(question.id) ? styles.selected : ''}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.has(question.id)}
                        onChange={() => handleToggleQuestion(question.id)}
                      />
                      <span className={styles.statement}>
                        <MathText text={truncate(question.statement, 180)} />
                      </span>
                    </label>
                    <div className={styles.meta}>
                      <TypeBadge type={question.questionType} />
                      <DifficultyBadge difficulty={question.difficulty} />
                      <span>{question.domain || 'No domain'}</span>
                      <ReferenceBadge value={question.referenceNo} />
                    </div>
                  </li>
                ))}
              </ul>
              {visibleQuestions.length < filteredQuestions.length && (
                <div className={styles.more}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  >
                    Show more ({filteredQuestions.length - visibleQuestions.length} left)
                  </button>
                </div>
              )}
            </div>
          )}

          <div className={styles.bar}>
            <span role="status">{plural(selectedQuestions.length, 'question')} selected</span>
            <div>
              {selectedQuestions.length > 0 && (
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedQuestions([])}>Clear</button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAddQuestions}
                disabled={submitting || Boolean(successMessage) || selectedQuestions.length === 0}
              >
                {submitting ? 'Adding…' : 'Add to exam'}
              </button>
            </div>
          </div>
        </>
      )}
    </Page>
  );
}

export default function AddQuestionsPage() {
  return (
    <ProtectedAdminRoute>
      <AdminLayout>
        <AddQuestionsContent />
      </AdminLayout>
    </ProtectedAdminRoute>
  );
}
