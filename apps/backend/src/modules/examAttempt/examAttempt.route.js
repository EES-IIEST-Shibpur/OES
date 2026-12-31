import express from "express";
import {
  getExamForAttempt,
  getAttemptStatus,
  saveAnswer,
  startExam,
  submitExam,
  logViolation,
  getExamViolations,
  getLiveExamMonitor,
  forceSubmitAttempt,
  disqualifyAttempt,
  extendAttemptTime,
  resetAttemptSessionLock,
} from "./examAttempt.controller.js";
import { requireAuth, requireEmailVerified } from "../../middlewares/auth.middleware.js";
import requireRole from "../../middlewares/role.middleware.js";
import {
  examActionLimiter,
  examSaveLimiter,
  examViolationLimiter,
} from "../../middlewares/rateLimit.middleware.js";

const router = express.Router();

router.use(requireAuth);
router.use(requireEmailVerified);

router.post("/:examId/start", examActionLimiter, startExam);
router.get("/:examId/attempt", examActionLimiter, getExamForAttempt);
router.get("/:examId/status", examActionLimiter, getAttemptStatus);
router.post("/:examId/save", examSaveLimiter, saveAnswer);
router.post("/:examId/submit", examActionLimiter, submitExam);
router.post("/:examId/violation", examViolationLimiter, logViolation);

// Admin monitoring & live-exam control routes
router.get("/:examId/violations", requireRole("ADMIN"), getExamViolations);
router.get("/:examId/monitor", requireRole("ADMIN"), getLiveExamMonitor);
router.post("/:examId/attempts/:attemptId/force-submit", requireRole("ADMIN"), forceSubmitAttempt);
router.post("/:examId/attempts/:attemptId/disqualify", requireRole("ADMIN"), disqualifyAttempt);
router.post("/:examId/attempts/:attemptId/extend-time", requireRole("ADMIN"), extendAttemptTime);
router.post("/:examId/attempts/:attemptId/reset-session", requireRole("ADMIN"), resetAttemptSessionLock);

export default router;