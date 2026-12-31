'use client';

import { AlertCircle, Send } from 'lucide-react';

/**
 * SubmitConfirmModal Component
 * Modal to confirm exam submission
 */
export default function SubmitConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  isSubmitting,
  answeredCount = 0,
  totalQuestions = 0,
  unsavedCount = 0,
}) {
  if (!isOpen) return null;

  const unansweredCount = Math.max(0, totalQuestions - answeredCount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
        {/* Icon */}
        <div className="flex justify-center pt-8">
          <div className="p-4 bg-orange-100 rounded-full">
            <AlertCircle className="w-8 h-8 text-orange-600" />
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-6 text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Submit Exam?</h2>
          <p className="text-gray-600 mb-4">
            Are you sure you want to submit? You cannot change your answers after submission.
          </p>

          {totalQuestions > 0 && (
            <div className="mb-5 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-green-800">
                <div className="font-bold text-lg">{answeredCount}</div>
                <div className="text-xs">Saved</div>
              </div>
              <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-gray-700">
                <div className="font-bold text-lg">{unansweredCount}</div>
                <div className="text-xs">Not Saved</div>
              </div>
            </div>
          )}

          {unsavedCount > 0 && (
            <div className="mb-5 rounded-lg bg-amber-50 border border-amber-300 px-3 py-2.5 text-left text-xs text-amber-900">
              <strong>Warning:</strong> You have <strong>{unsavedCount}</strong> selected answer{unsavedCount === 1 ? '' : 's'} not saved yet. Click <em>Save &amp; Next</em> first or they will not be counted.
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 px-4 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={isSubmitting}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
