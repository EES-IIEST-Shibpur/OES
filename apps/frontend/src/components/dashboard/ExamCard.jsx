'use client';

import { memo, useMemo } from 'react';
import { Clock, FileText, Calendar, Play, Lock, CheckCircle2 } from 'lucide-react';

/**
 * ExamCard Component
 * Displays individual exam information and actions
 */
const ExamCard = memo(({ exam, isLive, onStart }) => {
  const formattedStartDate = useMemo(() => {
    if (!exam.startTime) return null;
    return new Date(exam.startTime).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [exam.startTime]);

  const formattedEndDate = useMemo(() => {
    if (!exam.endTime) return null;
    return new Date(exam.endTime).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [exam.endTime]);

  const buttonState = useMemo(() => {
    if (!isLive) {
      return {
        disabled: true,
        icon: <Lock className="w-4 h-4" />,
        text: 'Starts Soon',
        className: 'bg-gray-100 text-gray-400 cursor-not-allowed',
      };
    }

    if (exam.hasAttempt) {
      if (exam.attemptStatus === 'IN_PROGRESS') {
        return {
          disabled: false,
          icon: <Play className="w-4 h-4" />,
          text: 'Resume Exam',
          className: 'bg-[#75B06F] text-white hover:bg-[#5e9658] cursor-pointer',
        };
      }
      return {
        disabled: true,
        icon: <CheckCircle2 className="w-4 h-4" />,
        text: 'Submitted',
        className: 'bg-green-50 text-green-700 border border-green-200 cursor-not-allowed',
      };
    }

    return {
      disabled: false,
      icon: <Play className="w-4 h-4" />,
      text: 'Start Exam',
      className: 'bg-[#75B06F] text-white hover:bg-[#5e9658] cursor-pointer',
    };
  }, [exam.hasAttempt, exam.attemptStatus, isLive]);

  const handleButtonClick = () => {
    if (onStart) {
      if (isLive && exam.hasAttempt && exam.attemptStatus === 'IN_PROGRESS') {
        onStart(exam.id);
      } else if (isLive && !exam.hasAttempt) {
        onStart(exam.id, exam.title);
      }
    }
  };

  return (
    <div className="bg-white rounded-xl p-6 shadow-xs border border-gray-200 hover:border-green-300 hover:shadow-md transition flex flex-col">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="text-lg font-bold text-gray-900 leading-snug">{exam.title}</h3>
          <span
            className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
              isLive
                ? 'bg-green-100 text-green-700'
                : 'bg-blue-50 text-blue-700'
            }`}
          >
            {isLive && <span className="w-1.5 h-1.5 rounded-full bg-green-600" />}
            {isLive ? 'Live' : 'Upcoming'}
          </span>
        </div>
        {exam.description && (
          <p className="text-sm text-gray-500 line-clamp-2 leading-relaxed">
            {exam.description}
          </p>
        )}
      </div>

      {/* Metadata Grid */}
      <div className="grid grid-cols-2 gap-2.5 mb-5 text-xs text-gray-600 flex-1">
        {exam.durationMinutes > 0 && (
          <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
            <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="font-medium text-gray-800">{exam.durationMinutes} min</span>
          </div>
        )}

        {exam.totalQuestions > 0 && (
          <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
            <FileText className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="font-medium text-gray-800">{exam.totalQuestions} questions</span>
          </div>
        )}

        {exam.startTime && (
          <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
            <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="truncate">Start: {formattedStartDate}</span>
          </div>
        )}

        {exam.endTime && (
          <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
            <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="truncate">End: {formattedEndDate}</span>
          </div>
        )}
      </div>

      {/* Action Button */}
      <button
        onClick={handleButtonClick}
        disabled={buttonState.disabled}
        className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition ${buttonState.className}`}
      >
        {buttonState.icon}
        {buttonState.text}
      </button>
    </div>
  );
});

ExamCard.displayName = 'ExamCard';

export default ExamCard;
