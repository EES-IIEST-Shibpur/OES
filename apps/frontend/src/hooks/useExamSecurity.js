'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';

const REPORT_DEBOUNCE_MS = 1500;
const TAB_BLUR_DEDUPE_MS = 1200;
const BLUR_SETTLE_MS = 300;

/**
 * Client-side anti-cheat security hook for live exams.
 * Coordinates fullscreen, tab-switch/blur detection, clipboard & shortcut blocking,
 * beforeunload guard, multi-tab BroadcastChannel lock, and backend violation logging.
 */
export function useExamSecurity({
  examId,
  active,
  initialViolations = 0,
  maxViolations = 5,
  onAutoSubmit,
}) {
  const [reportedViolations, setReportedViolations] = useState(0);
  const [reportedMax, setReportedMax] = useState(null);
  const violationCount = Math.max(reportedViolations, initialViolations || 0);
  const maxLimit = reportedMax ?? (maxViolations > 0 ? maxViolations : 5);
  const [lastWarning, setLastWarning] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );
  const [hasEnteredFullscreen, setHasEnteredFullscreen] = useState(false);
  const [isDuplicateTab, setIsDuplicateTab] = useState(false);

  const onAutoSubmitRef = useRef(onAutoSubmit);
  const lastReportRef = useRef({});
  const lastTabSwitchAtRef = useRef(0);
  const activeRef = useRef(active);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    onAutoSubmitRef.current = onAutoSubmit;
  }, [onAutoSubmit]);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const reportViolation = useCallback(
    async (type, details, warningMessage) => {
      if (!activeRef.current || !examId || autoSubmittedRef.current) return;

      const now = Date.now();
      const lastSent = lastReportRef.current[type] || 0;
      if (now - lastSent < REPORT_DEBOUNCE_MS) return;
      lastReportRef.current[type] = now;

      if (warningMessage) {
        setLastWarning({ type, message: warningMessage, at: now });
      }

      try {
        const res = await apiFetch(`/api/exam-attempt/${examId}/violation`, {
          method: 'POST',
          body: { type, details },
        });

        if (res?.ok && res.data) {
          if (typeof res.data.violationCount === 'number') {
            setReportedViolations(res.data.violationCount);
          }
          if (typeof res.data.maxViolations === 'number') {
            setReportedMax(res.data.maxViolations);
          }
          if (res.data.autoSubmitted) {
            autoSubmittedRef.current = true;
            onAutoSubmitRef.current?.();
          }
        }
      } catch (err) {
        console.error('Failed to report violation:', err);
      }
    },
    [examId]
  );

  const reportViolationRef = useRef(reportViolation);
  useEffect(() => {
    reportViolationRef.current = reportViolation;
  }, [reportViolation]);

  const enterFullscreen = useCallback(async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
      setIsFullscreen(true);
      setHasEnteredFullscreen(true);
    } catch {
      // Browser may block fullscreen outside direct user gesture; overlay remains visible
    }
  }, []);

  const dismissWarning = useCallback(() => {
    setLastWarning(null);
  }, []);

  // Track fullscreen changes
  useEffect(() => {
    if (!active) return;

    const handleFullscreenChange = () => {
      const inFs = Boolean(document.fullscreenElement);
      setIsFullscreen(inFs);
      if (inFs) {
        setHasEnteredFullscreen(true);
      } else if (hasEnteredFullscreen) {
        reportViolationRef.current?.(
          'FULLSCREEN_EXIT',
          'Exited fullscreen mode during exam',
          'Fullscreen exited. Please return to fullscreen immediately to continue.'
        );
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [active, hasEnteredFullscreen]);

  // Tab switch & window blur detection
  useEffect(() => {
    if (!active) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        lastTabSwitchAtRef.current = Date.now();
        reportViolationRef.current?.(
          'TAB_SWITCH',
          'Switched tab or minimized browser window',
          'Tab switch detected! Leaving the exam tab is recorded as a violation.'
        );
      }
    };

    let blurTimer = null;

    const handleWindowBlur = () => {
      // Browsers fire blur just before visibilitychange on a tab switch, so wait a moment;
      // otherwise one tab switch counts as two violations
      clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (document.hidden || Date.now() - lastTabSwitchAtRef.current < TAB_BLUR_DEDUPE_MS) {
          return;
        }
        reportViolationRef.current?.(
          'WINDOW_BLUR',
          'Exam window lost focus',
          'Focus lost! Please stay inside the exam window during the test.'
        );
      }, BLUR_SETTLE_MS);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      clearTimeout(blurTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [active]);

  // Block copy, cut, paste, context menu, drag, and restricted shortcuts
  useEffect(() => {
    if (!active) return;

    const handleContextMenu = (e) => {
      e.preventDefault();
      reportViolationRef.current?.(
        'RIGHT_CLICK',
        'Attempted to open context menu',
        'Right-click is disabled during the exam.'
      );
    };

    const handleCopy = (e) => {
      e.preventDefault();
      reportViolationRef.current?.(
        'COPY_ATTEMPT',
        'Attempted to copy content',
        'Copying exam content is disabled.'
      );
    };

    const handleCut = (e) => {
      e.preventDefault();
      reportViolationRef.current?.(
        'CUT_ATTEMPT',
        'Attempted to cut content',
        'Cutting content is disabled during the exam.'
      );
    };

    const handlePaste = (e) => {
      e.preventDefault();
      reportViolationRef.current?.(
        'PASTE_ATTEMPT',
        'Attempted to paste content',
        'Pasting content is disabled during the exam.'
      );
    };

    const handleDragStart = (e) => {
      e.preventDefault();
    };

    const handleKeyDown = (e) => {
      const key = e.key?.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      // PrintScreen
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        reportViolationRef.current?.(
          'PRINT_SCREEN',
          'Pressed PrintScreen key',
          'Screenshots are prohibited during the exam.'
        );
        return;
      }

      // DevTools & View Source & Save/Print shortcuts
      const isDevTools =
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        (ctrlOrMeta && key === 'u');

      if (isDevTools) {
        e.preventDefault();
        reportViolationRef.current?.(
          'DEVTOOLS_SHORTCUT',
          `Blocked shortcut: ${e.key}`,
          'Developer tools and page-inspection shortcuts are disabled.'
        );
        return;
      }

      if (ctrlOrMeta && ['p', 's'].includes(key)) {
        e.preventDefault();
        reportViolationRef.current?.(
          'DEVTOOLS_SHORTCUT',
          `Blocked shortcut: Ctrl+${key.toUpperCase()}`,
          'Saving or printing the exam page is disabled.'
        );
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('dragstart', handleDragStart);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('dragstart', handleDragStart);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [active]);

  // Warn before accidentally closing or refreshing tab
  useEffect(() => {
    if (!active) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [active]);

  // Multi-tab guard via BroadcastChannel
  useEffect(() => {
    if (!active || !examId || typeof BroadcastChannel === 'undefined') return;

    const channel = new BroadcastChannel(`oes-exam-lock-${examId}`);
    const tabId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    channel.onmessage = (event) => {
      const msg = event.data;
      if (!msg || msg.tabId === tabId) return;

      if (msg.type === 'TAB_OPENED') {
        // Tell the newly opened tab that an exam tab is already active
        channel.postMessage({ type: 'TAB_ALREADY_ACTIVE', tabId });
      } else if (msg.type === 'TAB_ALREADY_ACTIVE') {
        setIsDuplicateTab(true);
        reportViolationRef.current?.(
          'MULTI_TAB',
          'Opened the same exam in multiple browser tabs',
          'Multiple exam tabs detected! Please close extra tabs.'
        );
      }
    };

    channel.postMessage({ type: 'TAB_OPENED', tabId });

    return () => {
      channel.close();
    };
  }, [active, examId]);

  return {
    violationCount,
    maxViolations: maxLimit,
    lastWarning,
    dismissWarning,
    isFullscreen,
    hasEnteredFullscreen,
    isDuplicateTab,
    enterFullscreen,
  };
}
