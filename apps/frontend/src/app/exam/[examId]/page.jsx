"use client";

import { useCallback, useContext, useEffect, useReducer, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useExamAttempt, useSaveExamAnswer, useSubmitExam } from "@/hooks/useApi";
import { useExamSecurity } from "@/hooks/useExamSecurity";
import { AuthContext } from "@/context/AuthContext";
import { Clock, ChevronLeft, ChevronRight, Save, Send, X, AlertCircle, WifiOff, ShieldAlert } from "lucide-react";
import { useOfflineQueue } from "@/hooks/useOffline";
import { apiFetch } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { isNetworkError, getErrorMessage } from "@/utils/errorHandler";
import SubmitConfirmModal from "@/components/exam/SubmitConfirmModal";
import ExamWatermark from "@/components/exam/ExamWatermark";
import ExamSecurityOverlay from "@/components/exam/ExamSecurityOverlay";
import MathText from "@/components/MathText";
import QuestionImages from "@/components/QuestionImages";

const PENDING_SYNC_MS = 15000;
const STATUS_POLL_MS = 30000;
const EXPIRY_RETRY_MS = 10000;

const hasAnswerValue = (a) =>
  (Array.isArray(a?.selectedOptionIds) && a.selectedOptionIds.length > 0) ||
  (a?.numericalAnswer !== null && a?.numericalAnswer !== undefined && a?.numericalAnswer !== '');

const isSameAnswer = (a, b) => {
  const idsA = a?.selectedOptionIds || [];
  const idsB = b?.selectedOptionIds || [];
  return (
    String(a?.numericalAnswer ?? '') === String(b?.numericalAnswer ?? '') &&
    idsA.length === idsB.length &&
    idsA.every((id) => idsB.includes(id))
  );
};

// Reducer function for managing exam state
const examReducer = (state, action) => {
  switch (action.type) {
    case 'INIT_EXAM':
      return {
        ...state,
        questions: action.payload.questions,
        examTitle: action.payload.examTitle,
        remainingSeconds: action.payload.remainingSeconds,
        timerActive: action.payload.remainingSeconds > 0,
        answersMap: action.payload.answersMap,
        savedMap: action.payload.savedMap,
        serverMap: action.payload.serverMap,
      };
    
    case 'SET_CURRENT_INDEX':
      return { ...state, currentIndex: action.payload };

    case 'ADVANCE_FROM':
      // Skip if the student already moved to another question while the save was in flight
      return state.questions[state.currentIndex]?.id === action.payload.questionId
        ? { ...state, currentIndex: Math.min(state.currentIndex + 1, state.questions.length - 1) }
        : state;
    
    case 'SET_REMAINING_SECONDS': {
      const next = Math.max(0, action.payload);
      return next === state.remainingSeconds ? state : { ...state, remainingSeconds: next };
    }
    
    case 'UPDATE_ANSWER':
      return {
        ...state,
        answersMap: {
          ...state.answersMap,
          [action.payload.questionId]: action.payload.answer,
        },
        savedMap: {
          ...state.savedMap,
          [action.payload.questionId]: false,
        },
      };
    
    // The server now holds `answer`. The question only counts as saved if that is still the current choice.
    case 'SERVER_SAVED': {
      const { questionId, answer } = action.payload;
      const hasAnswer = hasAnswerValue(answer);
      return {
        ...state,
        serverMap: { ...state.serverMap, [questionId]: hasAnswer },
        savedMap: hasAnswer && isSameAnswer(state.answersMap[questionId], answer)
          ? { ...state.savedMap, [questionId]: true }
          : state.savedMap,
      };
    }
    
    case 'CLEAR_ANSWER':
      const { [action.payload.questionId]: removedAnswer, ...restAnswers } = state.answersMap;
      const { [action.payload.questionId]: removedSaved, ...restSaved } = state.savedMap;
      return {
        ...state,
        answersMap: restAnswers,
        savedMap: restSaved,
      };
    
    default:
      return state;
  }
};

const initialState = {
  questions: [],
  examTitle: "",
  currentIndex: 0,
  remainingSeconds: 0,
  timerActive: false,
  answersMap: {},
  savedMap: {},
  serverMap: {}, // questions that have an answer stored on the server
};

export default function ExamPage() {
  const { examId } = useParams();
  const router = useRouter();
  const { user } = useContext(AuthContext);
  
  // Offline queue and error handling
  const { isOnline, queueAnswer, clearPending, loadPendingAnswers, clearAllPending } = useOfflineQueue(examId);
  const [savingError, setSavingError] = useState(null);
  const [showErrorAlert, setShowErrorAlert] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [removedFromExam, setRemovedFromExam] = useState(false);

  const { data: examData, isLoading, error: fetchError, refetch: refetchExam } = useExamAttempt(examId);
  const saveAnswerMutation = useSaveExamAnswer();
  const { mutateAsync: submitAttempt } = useSubmitExam();

  const [state, dispatch] = useReducer(examReducer, initialState);
  const timerRef = useRef(null);
  const endAtRef = useRef(null);
  const hasSubmittedRef = useRef(false);
  const syncPromiseRef = useRef(null);
  const nextExpiryTryRef = useRef(0);
  const examLoaded = state.questions.length > 0;

  // Send queued offline answers. Resolves to true when nothing is left in the queue.
  const flushPending = useCallback(() => {
    if (syncPromiseRef.current) return syncPromiseRef.current;

    const run = async () => {
      for (const [questionId, payload] of Object.entries(loadPendingAnswers())) {
        const res = await apiFetch(`/api/exam-attempt/${examId}/save`, {
          method: 'POST',
          body: payload,
        });

        // Only an answer the server explicitly refuses is dropped; offline, 401, 429 and 5xx are retried later
        const isRejected = [400, 403, 404].includes(res.status);
        if (!res.ok && !isRejected) break;

        if (res.ok) {
          dispatch({ type: 'SERVER_SAVED', payload: { questionId, answer: payload } });
        }
        // Keep it if a newer answer was queued meanwhile
        if (isSameAnswer(loadPendingAnswers()[questionId], payload)) {
          clearPending(questionId);
        }
      }

      const allSent = Object.keys(loadPendingAnswers()).length === 0;
      if (allSent) {
        setSavingError((prev) => (prev?.type === 'offline' ? null : prev));
      }
      return allSent;
    };

    syncPromiseRef.current = run().finally(() => {
      syncPromiseRef.current = null;
    });
    return syncPromiseRef.current;
  }, [examId, loadPendingAnswers, clearPending]);

  // Retry queued answers when the connection returns, and regularly in case only the server was down
  useEffect(() => {
    if (!isOnline || !examLoaded) return;

    const sync = () => {
      if (Object.keys(loadPendingAnswers()).length > 0) flushPending();
    };

    sync();
    const interval = setInterval(sync, PENDING_SYNC_MS);
    return () => clearInterval(interval);
  }, [isOnline, examLoaded, loadPendingAnswers, flushPending]);

  // Prevent back navigation
  useEffect(() => {
    const handlePopState = (e) => {
      e.preventDefault();
      window.history.pushState(null, '', window.location.href);
    };

    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    if (examData?.data?.success) {
      const { exam, remainingSeconds } = examData.data;

      const initAnswers = {};
      const initSaved = {};

      exam.questions.forEach((q) => {
        if (q.studentAnswer) {
          const selectedOptionIds = q.studentAnswer.selectedOptionIds || [];
          const numericalAnswer = q.studentAnswer.numericalAnswer ?? null;
          const hasAnswer =
            selectedOptionIds.length > 0 ||
            (numericalAnswer !== null && numericalAnswer !== '');

          if (hasAnswer) {
            initAnswers[q.id] = { selectedOptionIds, numericalAnswer };
            initSaved[q.id] = true;
          }
        }
      });

      const serverMap = { ...initSaved };

      // Show answers that were queued offline before a reload; they are sent right after this
      Object.entries(loadPendingAnswers()).forEach(([questionId, payload]) => {
        delete initAnswers[questionId];
        delete initSaved[questionId];
        if (hasAnswerValue(payload)) {
          initAnswers[questionId] = {
            selectedOptionIds: payload.selectedOptionIds || [],
            numericalAnswer: payload.numericalAnswer ?? null,
          };
        }
      });

      endAtRef.current = Date.now() + Math.max(0, remainingSeconds) * 1000;

      dispatch({
        type: 'INIT_EXAM',
        payload: {
          questions: exam.questions || [],
          examTitle: exam.title || "",
          remainingSeconds,
          answersMap: initAnswers,
          savedMap: initSaved,
          serverMap,
        },
      });
    }
  }, [examData, loadPendingAnswers]);

  const finishExam = useCallback(() => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    clearAllPending();
    queryClient.invalidateQueries({ queryKey: ['exams', 'live'] });
    queryClient.invalidateQueries({ queryKey: ['my-attempts'] });
    router.push(`/exam/thank-you?examId=${examId}`);
  }, [examId, router, clearAllPending]);

  // Ask the server for the attempt's real state: picks up extra time granted by an admin,
  // and attempts that were ended elsewhere. Returns seconds left, 0 if ended, null if unknown.
  const checkStatus = useCallback(async () => {
    const res = await apiFetch(`/api/exam-attempt/${examId}/status`);
    if (!res.ok || !res.data?.success || hasSubmittedRef.current) return null;

    const { status, remainingSeconds } = res.data;

    if (status === 'DISQUALIFIED') {
      hasSubmittedRef.current = true;
      clearAllPending();
      setRemovedFromExam(true);
      return 0;
    }

    if (status !== 'IN_PROGRESS') {
      finishExam();
      return 0;
    }

    const serverEndAt = Date.now() + remainingSeconds * 1000;
    // Ignore rounding and network jitter so the clock does not jump around
    if (!endAtRef.current || Math.abs(serverEndAt - endAtRef.current) > 3000) {
      endAtRef.current = serverEndAt;
    }
    return remainingSeconds;
  }, [examId, clearAllPending, finishExam]);

  useEffect(() => {
    if (!examLoaded || removedFromExam) return;
    const interval = setInterval(checkStatus, STATUS_POLL_MS);
    return () => clearInterval(interval);
  }, [examLoaded, removedFromExam, checkStatus]);

  // Submit and move on if the attempt is over; otherwise return the failed response
  const sendSubmit = useCallback(async () => {
    const res = await submitAttempt(examId);
    if (res.ok || (res.status === 403 && res.data?.message?.toLowerCase().includes('auto-submitted'))) {
      finishExam();
      return null;
    }
    // "No active attempt": it was already ended by the server or an admin
    if (res.status === 400 && (await checkStatus()) === 0) return null;
    return res;
  }, [examId, submitAttempt, finishExam, checkStatus]);

  // Runs when the local clock reaches zero, and again every few seconds until the server confirms
  const handleExpiry = useCallback(async () => {
    if (hasSubmittedRef.current) return;

    await flushPending();
    const secondsLeft = await checkStatus();
    // Extra time was granted: carry on (a second or two is only clock drift)
    if (hasSubmittedRef.current || secondsLeft > 3) return;

    const failed = await sendSubmit();
    if (failed) {
      setSavingError({
        type: 'error',
        message: failed.data?.message || 'Time expired, but the server could not be reached. Retrying automatically - please keep this page open.',
      });
      setShowErrorAlert(true);
    }
  }, [flushPending, checkStatus, sendSubmit]);

  const handleExpiryRef = useRef(null);
  useEffect(() => {
    handleExpiryRef.current = handleExpiry;
  }, [handleExpiry]);

  const isExamActive = Boolean(examData?.data?.success && !hasSubmittedRef.current && !removedFromExam && state.questions.length > 0);
  const {
    violationCount,
    maxViolations,
    lastWarning,
    dismissWarning,
    isFullscreen,
    isDuplicateTab,
    enterFullscreen,
  } = useExamSecurity({
    examId,
    active: isExamActive,
    initialViolations: examData?.data?.violationCount ?? 0,
    maxViolations: examData?.data?.maxViolations ?? 5,
    onAutoSubmit: finishExam,
  });

  const candidateEmail = user?.data?.email || user?.email || "";
  const candidateName = user?.data?.fullName || user?.fullName || "Candidate";
  const watermarkLabel = [candidateName, candidateEmail].filter(Boolean).join(" • ");

  useEffect(() => {
    if (!state.timerActive || !endAtRef.current) return;

    const tick = () => {
      const secsLeft = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      dispatch({ type: 'SET_REMAINING_SECONDS', payload: secsLeft });
      // Keep ticking: the server may report extra time, or the submit may need another try
      if (secsLeft <= 0 && Date.now() >= nextExpiryTryRef.current) {
        nextExpiryTryRef.current = Date.now() + EXPIRY_RETRY_MS;
        handleExpiryRef.current?.();
      }
    };

    tick();
    timerRef.current = setInterval(tick, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [state.timerActive]);

  const currentQuestion = state.questions[state.currentIndex];

  const handleOptionChange = (optionId) => {
    const isMultiple = currentQuestion.questionType === "MULTIPLE_CORRECT";
    const prevAns = state.answersMap[currentQuestion.id] || { selectedOptionIds: [] };

    const updated = isMultiple
      ? prevAns.selectedOptionIds.includes(optionId)
        ? prevAns.selectedOptionIds.filter((id) => id !== optionId)
        : [...prevAns.selectedOptionIds, optionId]
      : [optionId];

    dispatch({
      type: 'UPDATE_ANSWER',
      payload: {
        questionId: currentQuestion.id,
        answer: { selectedOptionIds: updated },
      },
    });
  };

  const handleNumericalChange = (value) => {
    dispatch({
      type: 'UPDATE_ANSWER',
      payload: {
        questionId: currentQuestion.id,
        answer: { numericalAnswer: value },
      },
    });
  };

  const clearAnswer = () => {
    if (!currentQuestion) return;
    const q = currentQuestion;
    const prevAnswer = state.answersMap[q.id];
    const wasSaved = Boolean(state.savedMap[q.id]);
    // The server can hold an older answer even when the current selection is unsaved
    const needsServerClear = Boolean(state.serverMap[q.id]) || q.id in loadPendingAnswers();

    dispatch({
      type: 'CLEAR_ANSWER',
      payload: { questionId: q.id },
    });

    // Clear it on the backend too (with rollback/queue on failure)
    if (needsServerClear) {
      const payload = q.questionType === "NUMERICAL"
        ? { questionId: q.id, numericalAnswer: null }
        : { questionId: q.id, selectedOptionIds: [] };
      saveAnswerMutation.mutate(
        { examId, data: payload },
        {
          onSuccess: (res) => {
            if (!res?.ok) {
              if (res?.error?.isNetworkError) {
                queueAnswer(examId, q.id, payload);
                setSavingError({
                  type: 'offline',
                  message: 'Server offline - Clear queued and will sync when connection is restored.',
                });
              } else {
                if (prevAnswer) {
                  dispatch({ type: 'UPDATE_ANSWER', payload: { questionId: q.id, answer: prevAnswer } });
                  if (wasSaved) dispatch({ type: 'SERVER_SAVED', payload: { questionId: q.id, answer: prevAnswer } });
                }
                setSavingError({
                  type: 'error',
                  message: res?.data?.message || 'Failed to clear saved answer on server.',
                });
              }
              setShowErrorAlert(true);
              return;
            }
            clearPending(q.id);
            dispatch({ type: 'SERVER_SAVED', payload: { questionId: q.id, answer: payload } });
          },
          onError: () => {
            if (prevAnswer) {
              dispatch({ type: 'UPDATE_ANSWER', payload: { questionId: q.id, answer: prevAnswer } });
              if (wasSaved) dispatch({ type: 'SERVER_SAVED', payload: { questionId: q.id, answer: prevAnswer } });
            }
            setSavingError({
              type: 'error',
              message: 'Failed to clear saved answer on server.',
            });
            setShowErrorAlert(true);
          },
        }
      );
    }
  };

  const saveAndNext = () => {
    const q = currentQuestion;
    if (!q || saveAnswerMutation.isPending) return;

    try {
      const ans = state.answersMap[q.id] || {};
      const payload = { questionId: q.id };

      if (q.questionType === "NUMERICAL") {
        payload.numericalAnswer = ans.numericalAnswer ?? null;
      } else {
        payload.selectedOptionIds = ans.selectedOptionIds || [];
      }

      saveAnswerMutation.mutate(
        { examId, data: payload },
        {
          onSuccess: (res) => {
            if (!res?.ok) {
              if (res?.error?.isNetworkError) {
                queueAnswer(examId, q.id, payload);
                setSavingError({
                  type: 'offline',
                  message: 'Server offline - Answer saved locally and will sync when connection is restored',
                });
              } else {
                setSavingError({
                  type: 'error',
                  message: res?.data?.message || res?.error?.message || 'Failed to save answer.',
                });
                // The attempt may have been ended by the server or an admin
                if (res?.status === 403) checkStatus();
              }
              setShowErrorAlert(true);
              return;
            }
            setSavingError(null);
            setShowErrorAlert(false);
            clearPending(q.id);
            dispatch({ type: 'SERVER_SAVED', payload: { questionId: q.id, answer: payload } });
            dispatch({ type: 'ADVANCE_FROM', payload: { questionId: q.id } });
          },
          onError: (err) => {
            console.error("Save failed", err);
            
            // Check if it's a network error
            if (isNetworkError(err)) {
              // Queue the answer locally for later sync
              queueAnswer(examId, q.id, payload);
              setSavingError({
                type: 'offline',
                message: 'Server offline - Answer saved locally and will sync when connection is restored',
              });
            } else {
              setSavingError({
                type: 'error',
                message: getErrorMessage(err),
              });
            }
            setShowErrorAlert(true);
          },
        }
      );
    } catch (error) {
      console.error("Error in saveAndNext:", error);
      setSavingError({
        type: 'error',
        message: 'Failed to save answer. Please try again.',
      });
      setShowErrorAlert(true);
    }
  };

  const submitExam = () => {
    if (isSubmitting) return;
    setShowSubmitModal(true);
  };

  const handleConfirmSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      // Queued answers would be lost once the attempt is closed
      const allSent = await flushPending();
      const failed = allSent ? await sendSubmit() : { error: { isNetworkError: true } };
      setShowSubmitModal(false);

      if (failed) {
        setSavingError({
          type: 'error',
          message: failed.error?.isNetworkError
            ? 'Cannot submit - Server is offline. Your saved answers are kept on this device. Try again when connection is restored.'
            : failed.data?.message || 'Failed to submit exam. Please try again.',
        });
        setShowErrorAlert(true);
      }
    } catch (err) {
      console.error("Submit failed", err);
      setShowSubmitModal(false);
      setSavingError({ type: 'error', message: getErrorMessage(err) });
      setShowErrorAlert(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Error boundary for fetch errors
  if (fetchError) {
    throw new Error(`Failed to load exam: ${fetchError.message}`);
  }

  if (isLoading) return (
    <div className="min-h-screen bg-gray-50 select-none">
      {/* Header Skeleton */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-6 bg-gray-200 rounded w-48 animate-pulse"></div>
            <div className="h-4 bg-gray-200 rounded w-32 animate-pulse"></div>
          </div>
          <div className="h-10 bg-gray-200 rounded-lg w-32 animate-pulse"></div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid lg:grid-cols-[1fr_300px] gap-6">
          {/* Question Panel Skeleton */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="mb-6">
              <div className="h-6 bg-gray-200 rounded-full w-24 mb-3 animate-pulse"></div>
              <div className="space-y-2">
                <div className="h-5 bg-gray-200 rounded w-full animate-pulse"></div>
                <div className="h-5 bg-gray-200 rounded w-3/4 animate-pulse"></div>
              </div>
            </div>

            <div className="space-y-3 mb-8">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 bg-gray-100 rounded-lg border-2 border-gray-200 animate-pulse"></div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="h-10 bg-gray-200 rounded-lg w-28 animate-pulse"></div>
              <div className="h-10 bg-gray-200 rounded-lg w-24 animate-pulse"></div>
              <div className="h-10 bg-gray-200 rounded-lg w-24 animate-pulse"></div>
              <div className="h-10 bg-gray-200 rounded-lg w-32 animate-pulse"></div>
              <div className="ml-auto h-10 bg-gray-200 rounded-lg w-28 animate-pulse"></div>
            </div>
          </div>

          {/* Sidebar Skeleton */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="mb-4">
              <div className="h-4 bg-gray-200 rounded w-20 mb-2 animate-pulse"></div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-gray-200 rounded-full w-1/3 animate-pulse"></div>
              </div>
            </div>

            <div className="space-y-2 mb-4 pb-4 border-b border-gray-200">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-4 bg-gray-200 rounded w-32 animate-pulse"></div>
              ))}
            </div>

            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 25 }).map((_, i) => (
                <div key={i} className="w-full aspect-square bg-gray-200 rounded-lg animate-pulse"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (removedFromExam) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-md border border-gray-200 p-8 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto" />
        <h2 className="text-xl font-bold text-gray-900">Removed From Exam</h2>
        <p className="text-sm text-gray-600">
          An administrator has ended your attempt. Please contact your exam coordinator for details.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="w-full py-2.5 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 cursor-pointer"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );

  if (examData && !examData.ok) {
    const msg = examData.data?.message || 'Unable to load exam.';
    const wasAutoSubmitted = examData.status === 403 && msg.toLowerCase().includes('auto-submitted');
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-md border border-gray-200 p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="text-xl font-bold text-gray-900">
            {wasAutoSubmitted ? 'Exam Time Expired' : 'Cannot Open Exam'}
          </h2>
          <p className="text-sm text-gray-600">{msg}</p>
          <div className="flex flex-col gap-2 pt-2">
            {wasAutoSubmitted && (
              <button
                onClick={() => router.push(`/exam/thank-you?examId=${examId}`)}
                className="w-full py-2.5 rounded-lg text-white font-medium cursor-pointer"
                style={{ backgroundColor: '#2E8540' }}
              >
                Continue
              </button>
            )}
            {examData.status !== 403 && (
              <button
                onClick={() => refetchExam()}
                className="w-full py-2.5 rounded-lg text-white font-medium cursor-pointer"
                style={{ backgroundColor: '#2E8540' }}
              >
                Try Again
              </button>
            )}
            <button
              onClick={() => router.push('/dashboard')}
              className="w-full py-2.5 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-gray-500">No questions available</div>
    </div>
  );

  const answeredCount = Object.values(state.savedMap).filter(Boolean).length;
  const unsavedCount = Object.keys(state.answersMap).filter((qId) => !state.savedMap[qId]).length;

  return (
  <div className="min-h-screen bg-gray-50 select-none">
    {/* Candidate Watermark Overlay */}
    <ExamWatermark label={watermarkLabel} />

    {/* Fullscreen / Duplicate Tab Lockdown Overlay */}
    <ExamSecurityOverlay
      isDuplicateTab={isDuplicateTab}
      requireFullscreen={isExamActive && !isFullscreen}
      onEnterFullscreen={enterFullscreen}
      violationCount={violationCount}
      maxViolations={maxViolations}
    />

    {/* Anti-Cheat Warning Banner */}
    {lastWarning && (
      <div className="bg-amber-50 border-b border-amber-300 px-4 py-2.5 flex items-center justify-between gap-3 text-amber-900">
        <div className="flex items-center gap-2 text-sm font-medium">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{lastWarning.message}</span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 whitespace-nowrap">
            Warning {violationCount}/{maxViolations}
          </span>
        </div>
        <button
          type="button"
          onClick={dismissWarning}
          className="text-lg leading-none font-bold opacity-60 hover:opacity-100 cursor-pointer"
          aria-label="Dismiss warning"
        >
          ×
        </button>
      </div>
    )}

    {/* Online/Offline Status Banner */}
    {!isOnline && (
      <div className="bg-red-50 border-b border-red-200 px-4 py-3 flex items-center gap-2 text-red-700">
        <WifiOff className="w-4 h-4" />
        <span className="text-sm font-medium">No internet connection - Answers are being saved locally</span>
      </div>
    )}

    {/* Error Alert */}
    {showErrorAlert && savingError && (
      <div className={`border-b px-4 py-3 flex items-center justify-between gap-2 ${
        savingError.type === 'offline' 
          ? 'bg-yellow-50 border-yellow-200 text-yellow-700' 
          : 'bg-red-50 border-red-200 text-red-700'
      }`}>
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span className="text-sm font-medium">{savingError.message}</span>
        </div>
        <button
          onClick={() => setShowErrorAlert(false)}
          className="text-xl leading-none font-bold opacity-60 hover:opacity-100 cursor-pointer"
        >
          ×
        </button>
      </div>
    )}

    {/* Header */}
    <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">{state.examTitle}</h1>
          <p className="text-sm text-gray-500">Question {state.currentIndex + 1} of {state.questions.length}</p>
        </div>
        <div className="flex items-center gap-3">
          {violationCount > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" />
              Warnings: {violationCount}/{maxViolations}
            </div>
          )}
          <div className="flex items-center gap-3 px-4 py-2 rounded-lg bg-gray-50">
            <Clock className="w-5 h-5 text-gray-600" />
            <div className="text-lg font-mono font-semibold text-gray-900">
              {formatTime(state.remainingSeconds)}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="grid lg:grid-cols-[1fr_300px] gap-6">
        {/* Question Panel */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          {/* Question Statement */}
          <div className="mb-6">
            <div className="inline-block px-3 py-1 bg-gray-100 rounded-full text-sm font-medium text-gray-700 mb-3">
              Question {state.currentIndex + 1}
            </div>
            <h2 className="text-lg font-medium text-gray-900 leading-relaxed">
              <MathText text={currentQuestion.statement} />
            </h2>
            <QuestionImages imageUrls={currentQuestion.imageUrls} />
          </div>

          {/* Options/Input */}
          <div className="space-y-3 mb-8">
            {(currentQuestion.questionType === "SINGLE_CORRECT" ||
              currentQuestion.questionType === "MULTIPLE_CORRECT") &&
              currentQuestion.options.map((opt) => {
                const checked = state.answersMap[currentQuestion.id]?.selectedOptionIds?.includes(opt.id) || false;
                const inputType = currentQuestion.questionType === "MULTIPLE_CORRECT" ? "checkbox" : "radio";

                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${checked
                        ? "border-[#2E8540] bg-green-50"
                        : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                  >
                    <input
                      type={inputType}
                      checked={checked}
                      onChange={() => handleOptionChange(opt.id)}
                      className="w-4 h-4 accent-[#2E8540]"
                    />
                    <span className="text-gray-900"><MathText text={opt.text} /></span>
                  </label>
                );
              })}

            {currentQuestion.questionType === "NUMERICAL" && (
              <input
                type="number"
                step="any"
                value={state.answersMap[currentQuestion.id]?.numericalAnswer ?? ""}
                onChange={(e) => handleNumericalChange(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-[#2E8540] focus:outline-none text-gray-900"
                placeholder="Enter your answer"
              />
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 *:justify-center *:min-h-11">
            <button
              disabled={state.currentIndex === 0}
              onClick={() => dispatch({ type: 'SET_CURRENT_INDEX', payload: state.currentIndex - 1 })}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <button
              onClick={clearAnswer}
              disabled={saveAnswerMutation.isPending}
              className="order-1 sm:order-none flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <X className="w-4 h-4" />
              Clear
            </button>

            <button
              disabled={state.currentIndex === state.questions.length - 1}
              onClick={() => dispatch({ type: 'SET_CURRENT_INDEX', payload: Math.min(state.currentIndex + 1, state.questions.length - 1) })}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              Next
            </button>

            <button
              onClick={saveAndNext}
              disabled={saveAnswerMutation.isPending}
              className="order-1 sm:order-none flex items-center gap-2 px-4 py-2 rounded-lg text-white transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              style={{ backgroundColor: "#2E8540" }}
            >
              {saveAnswerMutation.isPending ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save & Next
                </>
              )}
            </button>

            <button
              onClick={submitExam}
              disabled={isSubmitting}
              className="order-2 sm:order-none col-span-2 mt-3 sm:mt-0 sm:ml-auto flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-800 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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

        {/* Sidebar */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 h-fit lg:sticky lg:top-24">
          {/* Progress */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Progress</span>
              <span className="text-sm font-semibold text-gray-900">
                {answeredCount}/{state.questions.length}
              </span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  backgroundColor: "#2E8540",
                  width: `${(answeredCount / state.questions.length) * 100}%`
                }}
              />
            </div>
          </div>

          {/* Legend */}
          <div className="space-y-2 mb-4 pb-4 border-b border-gray-200">
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <div className="w-3 h-3 rounded bg-blue-500" />
              Current
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <div className="w-3 h-3 rounded bg-green-500" />
              Answered
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <div className="w-3 h-3 rounded bg-yellow-500" />
              Selected
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <div className="w-3 h-3 rounded bg-gray-200" />
              Not Answered
            </div>
          </div>

          {/* Question Grid */}
          <div className="grid grid-cols-5 gap-2">
            {state.questions.map((q, idx) => {
              const isCurrent = idx === state.currentIndex;
              const hasAnswer = state.answersMap[q.id];
              const isSaved = state.savedMap[q.id];

              const bgColor = isCurrent
                ? "bg-blue-500 text-white"
                : isSaved
                  ? "bg-green-500 text-white"
                  : hasAnswer
                    ? "bg-yellow-500 text-white"
                    : "bg-gray-200 text-gray-700";

              return (
                <button
                  key={q.id}
                  onClick={() => dispatch({ type: 'SET_CURRENT_INDEX', payload: idx })}
                  className={`w-full aspect-square rounded-lg text-sm font-medium transition hover:opacity-80 cursor-pointer ${bgColor}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>

    {/* Submit Confirmation Modal */}
    <SubmitConfirmModal
      isOpen={showSubmitModal}
      onClose={() => setShowSubmitModal(false)}
      onConfirm={handleConfirmSubmit}
      isSubmitting={isSubmitting}
      answeredCount={answeredCount}
      totalQuestions={state.questions.length}
      unsavedCount={unsavedCount}
    />
  </div>
);
}