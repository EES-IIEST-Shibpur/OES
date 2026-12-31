import { ATTEMPT_STATUS, formatDateTime } from '@/lib/format';

/** Score summary for one finished exam. */
export default function ResultsScoreCard({ examTitle, score, totalMarks, percentage, status, submittedAt, correct, incorrect, skipped }) {
  const statusInfo = ATTEMPT_STATUS[status] || { label: status, className: 'bg-gray-100 text-gray-800' };
  const counts = [
    ['Correct', correct, 'text-green-700'],
    ['Incorrect', incorrect, 'text-red-700'],
    ['Skipped', skipped, 'text-gray-700'],
  ];

  return (
    <div className="p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 break-words">{examTitle}</h1>
          <p className="mt-1 text-sm text-gray-600">Submitted {formatDateTime(submittedAt)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${statusInfo.className}`}>{statusInfo.label}</span>
      </div>

      <div className="mt-7 flex flex-wrap items-end gap-x-10 gap-y-6">
        <div>
          <p className="text-sm text-gray-600">Your score</p>
          <p className="mt-1 text-4xl font-bold text-gray-900">
            {score}<span className="text-xl font-medium text-gray-500"> / {totalMarks}</span>
          </p>
          <p className="mt-1 text-sm font-medium text-gray-700">{Math.round(percentage)}%</p>
        </div>
        <dl className="grid grid-cols-3 gap-x-8">
          {counts.map(([label, value, color]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="mt-1 text-sm text-gray-600">{label}</dt>
              <dd className={`text-2xl font-bold ${color}`}>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
