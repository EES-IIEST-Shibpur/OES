'use client';

import { ShieldAlert, Maximize2, CopyX } from 'lucide-react';

/**
 * Blocking overlay displayed when duplicate exam tabs are detected
 * or when the student must enter/re-enter fullscreen mode.
 */
export default function ExamSecurityOverlay({
  isDuplicateTab,
  requireFullscreen,
  onEnterFullscreen,
  violationCount,
  maxViolations,
}) {
  if (isDuplicateTab) {
    return (
      <div className="fixed inset-0 z-50 bg-gray-900/90 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <CopyX className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">
            Exam Already Open in Another Tab
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            This exam can only be active in a single browser tab. Please close this tab and continue from your original exam tab.
          </p>
        </div>
      </div>
    );
  }

  if (requireFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-gray-900/85 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-gray-900">
              Fullscreen Mode Required
            </h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              To maintain exam integrity, this test must be taken in fullscreen mode. Exiting fullscreen or switching tabs is recorded.
            </p>
          </div>
          {violationCount > 0 && (
            <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg py-2 px-3">
              Warnings recorded: {violationCount} / {maxViolations}
              {violationCount >= maxViolations - 1 && ' — One more may auto-submit your exam.'}
            </p>
          )}
          <button
            type="button"
            onClick={onEnterFullscreen}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg text-white font-semibold hover:opacity-90 transition cursor-pointer"
            style={{ backgroundColor: '#2E8540' }}
          >
            <Maximize2 className="w-4 h-4" />
            Enter Fullscreen to Continue
          </button>
        </div>
      </div>
    );
  }

  return null;
}
