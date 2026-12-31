'use client';

import { memo } from 'react';
import { Inbox } from 'lucide-react';
import ExamCard from './ExamCard';
import DashboardSkeleton from '@/components/skeletons/DashboardSkeleton';

/**
 * ExamSection Component
 * Displays a section of exams (Live or Upcoming)
 */
const ExamSection = memo(({
  title,
  exams,
  isLoading,
  emptyMessage,
  emptySubtitle,
  onExamAction,
}) => {
  const isLive = title.includes('Live');

  if (isLoading) {
    return (
      <div className="mb-12">
        <h2 className="text-xl font-bold text-gray-900 mb-4">{title}</h2>
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="mb-10">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2.5">
          {isLive && (
            <span className="relative flex h-2.5 w-2.5">
              {exams.length > 0 && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  exams.length > 0 ? 'bg-green-600' : 'bg-gray-300'
                }`}
              />
            </span>
          )}
          {title}
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
            {exams.length}
          </span>
        </h2>
      </div>

      {exams.length === 0 ? (
        <div className="bg-white rounded-xl p-10 text-center border border-dashed border-gray-300">
          <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
            <Inbox className="w-5 h-5 text-gray-400" />
          </div>
          <div className="text-gray-700 font-semibold mb-1">{emptyMessage}</div>
          <p className="text-sm text-gray-500">{emptySubtitle}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              isLive={isLive}
              onStart={onExamAction}
            />
          ))}
        </div>
      )}
    </div>
  );
});

ExamSection.displayName = 'ExamSection';

export default ExamSection;
