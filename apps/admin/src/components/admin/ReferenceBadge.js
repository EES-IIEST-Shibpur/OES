'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export function ReferenceBadge({ value }) {
  const [copied, setCopied] = useState(false);

  if (!value) {
    return <span style={{ color: '#9ca3af', fontSize: '0.78rem' }}>—</span>;
  }

  const handleCopy = (e) => {
    e.stopPropagation();
    e.preventDefault();
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Click to copy ${value}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.3rem',
        padding: '0.18rem 0.5rem',
        borderRadius: '0.375rem',
        border: '1px solid #cbd5e1',
        background: '#f1f5f9',
        color: '#0f172a',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        fontSize: '0.76rem',
        fontWeight: 600,
        letterSpacing: '0.02em',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      <span>{value}</span>
      {copied ? <Check size={12} color="#16a34a" /> : <Copy size={11} color="#64748b" />}
    </button>
  );
}
