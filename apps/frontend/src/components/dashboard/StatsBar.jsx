'use client';

import { memo } from 'react';
import { Radio, CalendarClock, Trophy } from 'lucide-react';
import { useRouter } from 'next/navigation';

/**
 * StatsBar Component
 * Displays quick statistics about exams and a shortcut to results
 */
const StatsBar = memo(({ liveCount, upcomingCount }) => {
  const router = useRouter();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
      <div className="bg-white rounded-xl p-5 shadow-xs border border-gray-200 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
          <Radio className="w-5 h-5 text-green-700" />
        </div>
        <div>
          <div className="text-2xl font-bold text-gray-900 leading-tight">{liveCount}</div>
          <div className="text-xs font-medium text-gray-500">Live Right Now</div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 shadow-xs border border-gray-200 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
          <CalendarClock className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <div className="text-2xl font-bold text-gray-900 leading-tight">{upcomingCount}</div>
          <div className="text-xs font-medium text-gray-500">Upcoming Exams</div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => router.push('/results')}
        className="bg-white rounded-xl p-5 shadow-xs border border-gray-200 hover:border-green-300 hover:shadow-sm transition flex items-center gap-4 text-left cursor-pointer"
      >
        <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
          <Trophy className="w-5 h-5 text-amber-600" />
        </div>
        <div>
          <div className="text-sm font-bold text-gray-900 leading-tight">Scores &amp; Analysis</div>
          <div className="text-xs font-medium text-[#5a9454] mt-0.5">Open My Results →</div>
        </div>
      </button>
    </div>
  );
});

StatsBar.displayName = 'StatsBar';

export default StatsBar;
