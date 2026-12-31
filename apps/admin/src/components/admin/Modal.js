'use client';

import { useEffect, useId, useRef } from 'react';
import styles from './Modal.module.css';

/** Accessible dialog: closes on Escape or backdrop click, and returns focus where it came from. */
export function Modal({ title, busy = false, onClose, footer, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current = busy ? null : onClose;
  });

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const focusable = () =>
      [...dialogRef.current.querySelectorAll('input, textarea, select, button')].filter((el) => !el.disabled);

    (focusable()[0] || dialogRef.current).focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeRef.current?.();
      if (e.key !== 'Tab') return;

      // Keep keyboard focus inside the dialog
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <div className={styles.backdrop} onClick={busy ? undefined : onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        <div className={styles.body}>{children}</div>
        <div className={styles.footer}>{footer}</div>
      </div>
    </div>
  );
}
