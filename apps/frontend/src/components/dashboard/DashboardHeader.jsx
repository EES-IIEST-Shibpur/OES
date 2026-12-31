'use client';

import { memo } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3, User, AlertCircle } from 'lucide-react';

/**
 * DashboardHeader Component
 * Displays user greeting, quick navigation actions, and profile completion nudge
 */
const DashboardHeader = memo(({ userName, profileComplete = true }) => {
  const router = useRouter();

  return (
    <div className="mb-8 space-y-4">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5a9454] mb-1">
            Candidate Dashboard
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Welcome back, {userName}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Join live exams, track upcoming schedules, and review past results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => router.push('/results')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-[#5a9454]" />
            My Results
          </button>
          <button
            type="button"
            onClick={() => router.push('/profile')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition cursor-pointer"
          >
            <User className="w-4 h-4 text-[#5a9454]" />
            Profile
          </button>
        </div>
      </div>

      {!profileComplete && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-sm text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              Complete your academic profile (department, year, enrollment no.) so you appear properly on the leaderboard.
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push('/profile')}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition cursor-pointer whitespace-nowrap"
          >
            Complete Profile
          </button>
        </div>
      )}
    </div>
  );
});

DashboardHeader.displayName = 'DashboardHeader';

export default DashboardHeader;
