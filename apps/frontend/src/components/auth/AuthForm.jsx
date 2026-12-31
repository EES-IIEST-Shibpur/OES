'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export const linkClass = 'font-medium text-(--color-primary) underline-offset-2 hover:underline';

// 16px text on phones stops iOS from zooming into the field
export const inputClass =
  'w-full h-11 rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm placeholder:text-gray-400 ' +
  'focus:outline-none focus:border-(--color-primary) focus:ring-2 focus:ring-(--color-primary)/25 ' +
  'aria-invalid:border-red-500 aria-invalid:focus:ring-red-500/25';

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/** Turns an apiFetch result into a message a student can act on. */
export const apiMessage = (res, fallback) => {
  if (res?.status === 0) return "We can't reach the server. Check your connection and try again.";
  // Server faults only say "Internal server error", which helps nobody
  if (res?.status >= 500) return fallback;
  return res?.data?.message || fallback;
};

/** Label, input and error text, linked together for screen readers. */
export function Field({ id, label, error, hint, action, input: Input = 'input', className = '', ...props }) {
  const noteId = error || hint ? `${id}-note` : undefined;
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <label htmlFor={id} className="text-sm font-medium text-gray-800">{label}</label>
        {action}
      </div>
      <Input
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={noteId}
        className={`${inputClass} ${className}`}
        {...props}
      />
      {noteId && (
        <p id={noteId} className={`mt-1.5 text-sm ${error ? 'text-red-600' : 'text-gray-500'}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function Notice({ type = 'error', children }) {
  if (!children) return null;
  const isError = type === 'error';
  const Icon = isError ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${
        isError ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-900'
      }`}
    >
      <Icon aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Submit button that explains itself when the free server is waking up. */
export function SubmitButton({ pending, pendingText, children }) {
  return (
    <div>
      <button
        type="submit"
        disabled={pending}
        className="w-full h-11 flex items-center justify-center gap-2 rounded-lg bg-(--color-primary) text-white text-sm font-semibold hover:bg-(--color-primary-hover) transition cursor-pointer disabled:opacity-70 disabled:cursor-wait"
      >
        {pending && (
          <span aria-hidden="true" className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
        )}
        {pending ? pendingText : children}
      </button>
      {pending && <SlowHint />}
    </div>
  );
}

function SlowHint() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  return slow ? (
    <p role="status" className="mt-2.5 text-sm text-center text-gray-600">
      The server is waking up. This can take up to a minute.
    </p>
  ) : null;
}

/** Button that sends an email again, with a wait between tries. `onResend` returns an apiFetch result. */
export function ResendButton({ label, sentText, onResend, startWaiting = false }) {
  const [wait, setWait] = useState(startWaiting ? 30 : 0);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const handleClick = async () => {
    setPending(true);
    setResult(null);
    const res = await onResend();
    setPending(false);
    setResult(res?.ok ? { type: 'success', text: sentText } : { type: 'error', text: apiMessage(res, 'Could not send the email. Please try again.') });
    if (res?.ok) setWait(30);
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending || wait > 0}
        className="w-full h-11 rounded-lg border border-gray-300 bg-white text-sm font-semibold text-gray-800 hover:bg-gray-50 transition cursor-pointer disabled:text-gray-500 disabled:cursor-not-allowed"
      >
        {pending ? 'Sending...' : wait > 0 ? `${label} (${wait}s)` : label}
      </button>
      {result && <Notice type={result.type}>{result.text}</Notice>}
    </div>
  );
}
