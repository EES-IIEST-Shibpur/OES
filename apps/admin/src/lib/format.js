const TYPE_LABELS = {
  SINGLE_CORRECT: 'Single correct',
  MULTIPLE_CORRECT: 'Multiple correct',
  NUMERICAL: 'Numerical',
};

/** MARKED_READY -> "Marked ready" */
export const humanize = (value) => {
  if (!value) return '—';
  if (value === 'AUTO_SUBMITTED') return 'Auto-submitted';
  const text = String(value).replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const questionTypeLabel = (type) => TYPE_LABELS[type] || humanize(type);

export const formatDateTime = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Where an exam is in its life. PUBLISHED alone does not say whether students can take it right
 * now, so split it by the exam window.
 * @returns {'DRAFT' | 'UPCOMING' | 'LIVE' | 'ENDED'}
 */
export const getExamPhase = (exam) => {
  if (exam.state === 'DRAFT') return 'DRAFT';
  const now = Date.now();
  if (exam.state === 'CLOSED' || now > new Date(exam.endTime).getTime()) return 'ENDED';
  return now < new Date(exam.startTime).getTime() ? 'UPCOMING' : 'LIVE';
};

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const truncate = (text, max) => (text?.length > max ? `${text.slice(0, max)}…` : text);
