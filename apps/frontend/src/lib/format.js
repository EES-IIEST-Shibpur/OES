const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
const shortDateTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});

/** "31 Dec 2026, 5:01 pm" */
export const formatDateTime = (value) => (value ? dateTime.format(new Date(value)) : '-');

/** "31 Dec, 5:01 pm" */
export const formatShortDateTime = (value) => (value ? shortDateTime.format(new Date(value)) : '-');

export const ATTEMPT_STATUS = {
  IN_PROGRESS: { label: 'In progress', className: 'bg-blue-50 text-blue-800' },
  SUBMITTED: { label: 'Submitted', className: 'bg-green-50 text-green-800' },
  AUTO_SUBMITTED: { label: 'Submitted automatically', className: 'bg-amber-50 text-amber-900' },
  DISQUALIFIED: { label: 'Disqualified', className: 'bg-red-50 text-red-800' },
};
