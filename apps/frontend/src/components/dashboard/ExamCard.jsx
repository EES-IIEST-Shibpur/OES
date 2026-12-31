import { CheckCircle2, Clock, FileText, Play } from 'lucide-react';
import { formatShortDateTime } from '@/lib/format';

/** One exam with its key facts and the action available right now. */
export default function ExamCard({ exam, isLive, onStart }) {
  const inProgress = exam.hasAttempt && exam.attemptStatus === 'IN_PROGRESS';
  const isDone = exam.hasAttempt && !inProgress;

  return (
    <article className="bg-white rounded-xl border p-5 flex flex-col">
      <h3 className="text-lg font-semibold text-gray-900 leading-snug break-words">{exam.title}</h3>
      {exam.description && <p className="mt-1.5 text-sm text-gray-600 line-clamp-2 leading-relaxed">{exam.description}</p>}

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-gray-700">
        {exam.durationMinutes > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden="true" className="w-4 h-4 text-gray-500" />{exam.durationMinutes} min
          </span>
        )}
        {exam.totalQuestions > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <FileText aria-hidden="true" className="w-4 h-4 text-gray-500" />
            {exam.totalQuestions} question{exam.totalQuestions === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <div className="mt-auto pt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          {isLive ? 'Closes' : 'Opens'}{' '}
          <span className="font-medium text-gray-900">{formatShortDateTime(isLive ? exam.endTime : exam.startTime)}</span>
        </p>
        {isLive && !isDone && (
          <button
            type="button"
            onClick={() => (inProgress ? onStart(exam.id) : onStart(exam.id, exam.title))}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-(--color-primary) text-white text-sm font-semibold hover:bg-(--color-primary-hover) transition cursor-pointer"
          >
            <Play aria-hidden="true" className="w-4 h-4" />
            {inProgress ? 'Resume Exam' : 'Start Exam'}
          </button>
        )}
        {isDone && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-green-800">
            <CheckCircle2 aria-hidden="true" className="w-4 h-4" />Submitted
          </span>
        )}
      </div>
    </article>
  );
}
