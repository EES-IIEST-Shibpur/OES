'use client';

import { useMemo } from 'react';
import katex from 'katex';

// Matches $$...$$ (display) or $...$ (inline) math segments
const MATH_PATTERN = /(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$)/g;

/**
 * Safely renders mixed plain text and LaTeX math ($...$ / $$...$$) using KaTeX.
 * Plain text stays as React text nodes (no XSS from arbitrary HTML).
 */
export default function MathText({ text, className = '' }) {
  const parts = useMemo(() => {
    if (text === null || text === undefined) return [];
    const str = String(text);
    const segments = [];
    let lastIndex = 0;

    for (const match of str.matchAll(MATH_PATTERN)) {
      const start = match.index ?? 0;
      if (start > lastIndex) {
        segments.push({ type: 'text', value: str.slice(lastIndex, start) });
      }

      const token = match[0];
      const isDisplay = token.startsWith('$$') && token.endsWith('$$');
      const latex = isDisplay ? token.slice(2, -2).trim() : token.slice(1, -1).trim();

      segments.push({
        type: 'math',
        displayMode: isDisplay,
        latex,
        raw: token,
      });
      lastIndex = start + token.length;
    }

    if (lastIndex < str.length) {
      segments.push({ type: 'text', value: str.slice(lastIndex) });
    }

    return segments;
  }, [text]);

  if (parts.length === 0) return null;

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part.type === 'text') {
          return <span key={idx}>{part.value}</span>;
        }

        try {
          const html = katex.renderToString(part.latex, {
            displayMode: part.displayMode,
            throwOnError: false,
            strict: 'ignore',
          });

          return part.displayMode ? (
            <span
              key={idx}
              style={{ display: 'block', margin: '0.5rem 0', overflowX: 'auto' }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />
          );
        } catch {
          return <span key={idx}>{part.raw}</span>;
        }
      })}
    </span>
  );
}
