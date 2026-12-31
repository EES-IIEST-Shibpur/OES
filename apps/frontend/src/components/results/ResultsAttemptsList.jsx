'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useMyAttempts } from '@/hooks/useApi';
import { ATTEMPT_STATUS, formatDateTime, formatShortDateTime } from '@/lib/format';
import ResultsAttemptsListSkeleton from '@/components/skeletons/ResultsAttemptsListSkeleton';

const actionClass =
  'inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg bg-(--color-primary) text-white text-sm font-semibold hover:bg-(--color-primary-hover) transition cursor-pointer';

export default function ResultsAttemptsList({ onSelectExam }) {
  const { data, isLoading, refetch } = useMyAttempts();

  if (isLoading) return <ResultsAttemptsListSkeleton />;

  const attempts = data?.data?.data || [];
  const failed = data && !data.ok && data.status !== 404; // 404 = no attempts yet

  return (
    <>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">My results</h1>
      <p className="mt-1 mb-6 text-gray-600">Scores open after the exam closes for everyone.</p>

      {failed && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
          <p>We couldn&apos;t load your results.</p>
          <button type="button" onClick={() => refetch()} className="mt-2 font-semibold underline cursor-pointer">Try again</button>
        </div>
      )}

      {!failed && attempts.length === 0 && (
        <div className="rounded-xl border border-dashed border-gray-300 px-5 py-10 text-center">
          <p className="font-semibold text-gray-900">No exams taken yet</p>
          <p className="mt-1 text-gray-600">Your results will appear here after your first exam.</p>
          <Link href="/dashboard" className={`mt-5 ${actionClass}`}>See available exams</Link>
        </div>
      )}

      {attempts.length > 0 && (
        <ul className="rounded-xl border bg-white divide-y divide-gray-200">
          {attempts.map((attempt) => {
            const status = ATTEMPT_STATUS[attempt.status] || { label: attempt.status, className: 'bg-gray-100 text-gray-800' };
            const inProgress = attempt.status === 'IN_PROGRESS';
            const isAvailable = !inProgress && attempt.isResultAvailable !== false;

            return (
              <li key={attempt.attemptId} className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-gray-900 break-words">{attempt.examTitle}</h2>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-gray-600">
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${status.className}`}>{status.label}</span>
                    {formatDateTime(attempt.submittedAt || attempt.startedAt)}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5">
                  {isAvailable && (
                    <p className="text-gray-600">
                      <span className="text-2xl font-bold text-gray-900">{attempt.score ?? '-'}</span> marks
                    </p>
                  )}
                  {isAvailable && (
                    <button type="button" onClick={() => onSelectExam(attempt.examId)} className={actionClass}>
                      View result<ChevronRight aria-hidden="true" className="w-4 h-4" />
                    </button>
                  )}
                  {inProgress && <Link href={`/exam/${attempt.examId}`} className={actionClass}>Resume exam</Link>}
                  {!isAvailable && !inProgress && (
                    <p className="text-sm text-gray-700">
                      Score opens <span className="font-medium text-gray-900">{formatShortDateTime(attempt.endTime)}</span>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
