import Link from 'next/link';
import { AlertCircle } from 'lucide-react';

/** Greeting, plus a reminder while the academic profile is incomplete. */
export default function DashboardHeader({ userName, profileComplete = true }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 break-words">Hello, {userName}</h1>
      <p className="mt-1 text-gray-600">Your live and upcoming exams are below.</p>

      {!profileComplete && (
        <div className="mt-5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-amber-950">
          <p className="flex items-start gap-2.5">
            <AlertCircle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
            Add your department, year and enrollment number so the leaderboard shows you correctly.
          </p>
          <Link href="/profile" className="font-semibold underline underline-offset-2 whitespace-nowrap">Complete profile</Link>
        </div>
      )}
    </div>
  );
}
