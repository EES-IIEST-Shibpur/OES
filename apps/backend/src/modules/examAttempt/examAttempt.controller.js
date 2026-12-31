import {
    Exam,
    ExamAttempt,
    ExamViolation,
    Question,
    Option,
    StudentAnswer,
    ExamQuestion,
    User,
    UserProfile,
} from "../association/index.js";
import { VIOLATION_TYPES } from "./examViolation.model.js";

import { CACHE_KEYS, getOrSetCache } from "../../services/cache.service.js";
import sequelize from "../../config/db.js";
import { calculateExamScore } from "../../services/examScore.service.js";
import { addScoreCalculationJob, isScoreQueueInitialized } from "../../services/scoreCalculationQueue.service.js";
import { notifyAttemptStarted } from "../../cron/autoSubmitExamAttempts.cron.js";
import { getHardEndTime } from "../../utils/examTime.util.js";
import { getClientIp, getUserAgent, seededShuffle } from "../../utils/examSecurity.util.js";

const MAX_VIOLATIONS = Math.max(1, Number(process.env.EXAM_MAX_VIOLATIONS) || 5);
const PASSIVE_ANOMALY_TYPES = new Set(["IP_CHANGE", "USER_AGENT_CHANGE"]);

/**
 * Record an anti-cheat violation and update attempt counters/flags.
 * Passive anomalies (IP/UA change) flag the attempt without incrementing auto-submit count.
 */
const recordViolation = async ({ attempt, type, details = null, req }) => {
    try {
        const ipAddress = req ? getClientIp(req) : null;
        const userAgent = req ? getUserAgent(req) : null;

        await ExamViolation.create({
            examAttemptId: attempt.id,
            examId: attempt.examId,
            userId: attempt.userId,
            type,
            details: details ? String(details).slice(0, 500) : null,
            ipAddress,
            userAgent,
        });

        const isPassive = PASSIVE_ANOMALY_TYPES.has(type);
        const where = { id: attempt.id };

        await ExamAttempt.update({ isFlagged: true }, { where });
        attempt.isFlagged = true;

        if (!isPassive) {
            // Increment in the database so simultaneous violations are not lost
            await ExamAttempt.increment("violationCount", { by: 1, where });
            const fresh = await ExamAttempt.findByPk(attempt.id, { attributes: ["violationCount"] });
            attempt.violationCount = fresh.violationCount;
        }

        return { violationCount: attempt.violationCount || 0, isPassive };
    } catch (err) {
        console.error(`Failed to record violation (${type}) for attempt ${attempt.id}:`, err.message);
        return { violationCount: attempt.violationCount || 0, isPassive: false };
    }
};

/**
 * Compare current request IP and User-Agent against the attempt's recorded baseline.
 * Logs anomalies and updates lastIp/lastUserAgent without blocking the student.
 */
const checkAndTrackClientAnomaly = async (attempt, req) => {
    try {
        const currentIp = getClientIp(req);
        const currentUa = getUserAgent(req);
        const updates = {};

        if (!attempt.startIp && currentIp) {
            updates.startIp = currentIp;
            attempt.startIp = currentIp;
        }
        if (!attempt.startUserAgent && currentUa) {
            updates.startUserAgent = currentUa;
            attempt.startUserAgent = currentUa;
        }

        if (currentIp && attempt.lastIp && currentIp !== attempt.lastIp) {
            await recordViolation({
                attempt,
                type: "IP_CHANGE",
                details: `IP changed from ${attempt.lastIp} to ${currentIp}`,
                req,
            });
        }

        if (currentUa && attempt.lastUserAgent && currentUa !== attempt.lastUserAgent) {
            await recordViolation({
                attempt,
                type: "USER_AGENT_CHANGE",
                details: "User-Agent changed",
                req,
            });
        }

        if (currentIp && currentIp !== attempt.lastIp) {
            updates.lastIp = currentIp;
            attempt.lastIp = currentIp;
        }
        if (currentUa && currentUa !== attempt.lastUserAgent) {
            updates.lastUserAgent = currentUa;
            attempt.lastUserAgent = currentUa;
        }

        if (Object.keys(updates).length > 0) {
            await ExamAttempt.update(updates, { where: { id: attempt.id } });
        }
    } catch (err) {
        console.error(`Anomaly check failed for attempt ${attempt.id}:`, err.message);
    }
};

const enqueueOrCalculateScore = async (attemptId, examId, userId) => {
    try {
        if (isScoreQueueInitialized()) {
            await addScoreCalculationJob(attemptId);
            return;
        }
        const result = await calculateExamScore(examId, userId);
        if (!result.success) {
            console.error(`Score calculation failed for attempt ${attemptId}:`, result.details || result.message);
        }
    } catch (error) {
        console.error(`Error queueing score for attempt ${attemptId}, falling back to direct calculation:`, error.message);
        try {
            await calculateExamScore(examId, userId);
        } catch (fallbackError) {
            console.error(`Fallback score calculation failed for attempt ${attemptId}:`, fallbackError.message);
        }
    }
};

//Auto-submit attempt helper function (atomic transition avoids race with manual submit)
const autoSubmitAttempt = async (attempt) => {
    const [updatedCount] = await ExamAttempt.update(
        {
            status: "AUTO_SUBMITTED",
            submittedAt: new Date(),
        },
        {
            where: {
                id: attempt.id,
                status: "IN_PROGRESS",
            },
        }
    );

    if (updatedCount === 0) {
        return;
    }

    attempt.status = "AUTO_SUBMITTED";

    // Enqueue score calculation (or fall back to direct calculation)
    await enqueueOrCalculateScore(attempt.id, attempt.examId, attempt.userId);
};

//Start exam
export const startExam = async (req, res) => {
    const { examId } = req.params;
    const userId = req.user.userId;

    try {
        const exam = await Exam.findByPk(examId);

        if (!exam || exam.state !== "PUBLISHED") {
            return res.status(400).json({ message: "Exam not available" });
        }

        const now = new Date();
        if (now < exam.startTime || now > exam.endTime) {
            return res.status(400).json({ message: "Exam not active" });
        }

        const existingAttempt = await ExamAttempt.findOne({
            where: { examId, userId },
        });

        if (existingAttempt) {
            return res.status(400).json({
                message: "You have already attempted this exam",
            });
        }


        const clientIp = getClientIp(req);
        const userAgent = getUserAgent(req);

        const attempt = await sequelize.transaction(async (t) => {
            return await ExamAttempt.create(
                {
                    examId,
                    userId,
                    sessionId: req.user.sessionId || null,
                    startIp: clientIp,
                    lastIp: clientIp,
                    startUserAgent: userAgent,
                    lastUserAgent: userAgent,
                },
                { transaction: t }
            );
        });

        notifyAttemptStarted();

        return res.status(201).json({
            success: true,
            message: "Exam started",
            attemptId: attempt.id,
        });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(400).json({
                message: "Exam already started",
            });
        }

        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to start exam",
        });
    }
};

//Load exam questions for an active attempt including saved answers
export const getExamForAttempt = async (req, res) => {
    try {
        const { examId } = req.params;
        const userId = req.user.userId;

        const exam = await getOrSetCache(
            CACHE_KEYS.EXAM(examId),
            async () => {
                const record = await Exam.findByPk(examId, {
                    attributes: ["id", "title", "durationMinutes", "startTime", "endTime"],
                });
                return record ? record.toJSON() : null;
            },
            300 // 5 minutes to keep exam metadata reasonably fresh
        );

        if (!exam) {
            return res.status(403).json({ message: "No exams exist" })
        }

        const attempt = await ExamAttempt.findOne({
            where: { examId, userId, status: "IN_PROGRESS" },
        });

        if (!attempt) {
            return res.status(403).json({ message: "No active attempt" });
        }

        // Single-device / single-session lock for live attempt
        if (attempt.sessionId && req.user.sessionId && attempt.sessionId !== req.user.sessionId) {
            await recordViolation({
                attempt,
                type: "SESSION_MISMATCH",
                details: "Attempted to load exam from a different session",
                req,
            });
            return res.status(403).json({
                message: "This exam attempt is locked to another device/session.",
                code: "SESSION_MISMATCH",
            });
        }

        // First load after an admin cleared the lock: bind the attempt to this session again
        if (!attempt.sessionId && req.user.sessionId) {
            await attempt.update({ sessionId: req.user.sessionId });
        }

        await checkAndTrackClientAnomaly(attempt, req);

        const examQuestions = await getOrSetCache(
            CACHE_KEYS.EXAM_QUESTIONS(examId),
            async () => {
                const rows = await ExamQuestion.findAll({
                    where: { examId },
                    order: [
                        ["questionOrder", "ASC"],
                        [{ model: Question, as: "question" }, { model: Option, as: "options" }, "order", "ASC"],
                    ],
                    include: [
                        {
                            model: Question,
                            as: "question",
                            attributes: ["id", "statement", "questionType", "domain", "imageUrls"],
                            include: [
                                {
                                    model: Option,
                                    as: "options",
                                    attributes: ["id", "text", "order"],
                                },
                            ],
                        },
                    ],
                });

                return rows.map((eq) => ({
                    id: eq.id,
                    questionId: eq.questionId,
                    questionOrder: eq.questionOrder,
                    marksForEachQuestion: eq.marksForEachQuestion,
                    question: eq.question
                        ? {
                            id: eq.question.id,
                            statement: eq.question.statement,
                            questionType: eq.question.questionType,
                            domain: eq.question.domain,
                            imageUrls: eq.question.imageUrls || [],
                            options: (eq.question.options || [])
                                .slice()
                                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                                .map((opt) => ({
                                    id: opt.id,
                                    text: opt.text,
                                })),
                        }
                        : null,
                }));
            },
            600 // 10 minutes cache for static exam paper data
        );

        // Load any saved student answers for this attempt
        const savedAnswers = await StudentAnswer.findAll({
            where: { examAttemptId: attempt.id },
        });

        const answerMap = {};
        savedAnswers.forEach(ans => {
            answerMap[ans.questionId] = {
                selectedOptionIds: ans.selectedOptionIds,
                numericalAnswer: ans.numericalAnswer,
            };
        });

        const rawQuestionsWithStudentAnswers = examQuestions.map(eq => {
            const q = eq.question || {};
            const shuffledOptions = Array.isArray(q.options)
                ? seededShuffle(q.options, `${attempt.id}:${eq.questionId}:options`)
                : [];
            return {
                examQuestionId: eq.id,
                questionOrder: eq.questionOrder,
                marks: eq.marksForEachQuestion,

                ...q,
                options: shuffledOptions,

                studentAnswer: answerMap[eq.questionId] || null,
            };
        });

        // Deterministic per-attempt question order (same on refresh, different per student)
        const questionsWithStudentAnswers = seededShuffle(
            rawQuestionsWithStudentAnswers,
            `${attempt.id}:questions`
        );

        // Calculate remaining time
        const now = new Date();
        const hardEnd = getHardEndTime(exam, attempt);
        const remainingSeconds = Math.max(0, Math.floor((hardEnd - now) / 1000));

        if (remainingSeconds === 0) {
            await autoSubmitAttempt(attempt);
            return res.status(403).json({
                message: "Time over. Exam auto-submitted.",
            });
        }

        res.status(200).json({
            success: true,
            message: "Exam loaded",
            exam: {
                id: exam.id,
                title: exam.title,
                questions: questionsWithStudentAnswers,
            },
            attemptId: attempt.id,
            remainingSeconds,
            violationCount: attempt.violationCount || 0,
            maxViolations: MAX_VIOLATIONS,
        });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            success: false,
            message: "Server Error: Unable to load exam",
        });
    }
};

// Lightweight status used by the exam page to pick up time extensions and admin actions
export const getAttemptStatus = async (req, res) => {
    try {
        const attempt = await ExamAttempt.findOne({
            where: { examId: req.params.examId, userId: req.user.userId },
            include: Exam,
        });

        if (!attempt) {
            return res.status(404).json({ success: false, message: "No attempt found" });
        }

        const remainingMs = getHardEndTime(attempt.Exam, attempt).getTime() - Date.now();

        return res.status(200).json({
            success: true,
            status: attempt.status,
            remainingSeconds:
                attempt.status === "IN_PROGRESS" ? Math.max(0, Math.floor(remainingMs / 1000)) : 0,
        });
    } catch (error) {
        console.error("getAttemptStatus error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to load attempt status",
        });
    }
};

// Save answer
export const saveAnswer = async (req, res) => {
    try {
        const { examId } = req.params;
        const { questionId, selectedOptionIds, numericalAnswer } = req.body;
        const userId = req.user.userId;

        const attempt = await ExamAttempt.findOne({
            where: { examId, userId, status: "IN_PROGRESS" },
            include: Exam,
        });

        if (!attempt) {
            return res.status(403).json({ message: "Attempt not active" });
        }

        if (attempt.sessionId && req.user.sessionId && attempt.sessionId !== req.user.sessionId) {
            await recordViolation({
                attempt,
                type: "SESSION_MISMATCH",
                details: "Attempted to save answer from a different session",
                req,
            });
            return res.status(403).json({
                message: "This exam attempt is locked to another device/session.",
                code: "SESSION_MISMATCH",
            });
        }

        await checkAndTrackClientAnomaly(attempt, req);

        const hardEnd = getHardEndTime(attempt.Exam, attempt);

        if (new Date() > hardEnd) {
            await autoSubmitAttempt(attempt);
            return res.status(403).json({
                message: "Time over. Exam auto-submitted.",
            });
        }

        const question = await Question.findByPk(questionId);

        if (!question) {
            return res.status(404).json({ message: "Question not found" });
        }

        const examQuestion = await ExamQuestion.findOne({
            where: { examId, questionId },
        });

        if (!examQuestion) {
            return res.status(400).json({
                message: "Question does not belong to this exam",
            });
        }


        if (question.questionType === "SINGLE_CORRECT" || question.questionType === "MULTIPLE_CORRECT") {
            if (selectedOptionIds !== undefined && selectedOptionIds !== null && !Array.isArray(selectedOptionIds)) {
                return res.status(400).json({
                    message: "selectedOptionIds must be an array",
                });
            }
            if (question.questionType === "SINGLE_CORRECT" && Array.isArray(selectedOptionIds) && selectedOptionIds.length > 1) {
                return res.status(400).json({
                    message:
                        "Only one option can be selected for SINGLE_CORRECT question",
                });
            }
            if (Array.isArray(selectedOptionIds) && selectedOptionIds.length > 0) {
                const uniqueIds = [...new Set(selectedOptionIds)];
                const validOptions = await Option.findAll({
                    where: { id: uniqueIds, questionId },
                    attributes: ["id"],
                });
                if (validOptions.length !== uniqueIds.length) {
                    return res.status(400).json({
                        message: "One or more selected options do not belong to this question",
                    });
                }
            }
            if (numericalAnswer !== undefined && numericalAnswer !== null && numericalAnswer !== "") {
                return res.status(400).json({
                    message: "Invalid answer type",
                });
            }
        }

        // normalize numericalAnswer (treat empty string / null as cleared)
        const isClearedNumerical =
            numericalAnswer === undefined ||
            numericalAnswer === null ||
            (typeof numericalAnswer === "string" && numericalAnswer.trim() === "");

        if (question.questionType === "NUMERICAL" && !isClearedNumerical) {
            if (typeof numericalAnswer !== "string" && typeof numericalAnswer !== "number") {
                return res.status(400).json({
                    message: "Valid numerical answer is required for this question",
                });
            }
        }

        const normalizedNumerical = !isClearedNumerical ? Number(numericalAnswer) : null;

        if (question.questionType === "NUMERICAL") {
            if (normalizedNumerical !== null && !Number.isFinite(normalizedNumerical)) {
                return res.status(400).json({
                    message: "Valid numerical answer is required for this question",
                });
            }
        }

        await StudentAnswer.upsert({
            examAttemptId: attempt.id,
            questionId,
            selectedOptionIds: question.questionType === "NUMERICAL" ? null : (selectedOptionIds || []),
            numericalAnswer: question.questionType === "NUMERICAL" ? normalizedNumerical : null,
        });

        res.status(200).json({
            success: true,
            message: "Answer saved",
        });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            success: false,
            message: "Server Error: Unable to save answer",
        });
    }
};

//Submit exam
export const submitExam = async (req, res) => {
    try {
        const { examId } = req.params;
        const userId = req.user.userId;

        const attempt = await ExamAttempt.findOne({
            where: { examId, userId, status: "IN_PROGRESS" },
            include: Exam,
        });

        if (!attempt) {
            return res.status(400).json({ message: "No active attempt" });
        }

        if (attempt.sessionId && req.user.sessionId && attempt.sessionId !== req.user.sessionId) {
            await recordViolation({
                attempt,
                type: "SESSION_MISMATCH",
                details: "Attempted to submit exam from a different session",
                req,
            });
            return res.status(403).json({
                message: "This exam attempt is locked to another device/session.",
                code: "SESSION_MISMATCH",
            });
        }

        await checkAndTrackClientAnomaly(attempt, req);

        // Check if time is still valid
        const hardEnd = getHardEndTime(attempt.Exam, attempt);
        if (new Date() > hardEnd) {
            await autoSubmitAttempt(attempt);
            return res.status(403).json({
                message: "Time over. Exam auto-submitted.",
            });
        }

        // Submit exam with transaction for atomicity
        await sequelize.transaction(async (t) => {
            // Re-fetch with lock to prevent race conditions
            const lockedAttempt = await ExamAttempt.findOne({
                where: { id: attempt.id },
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            if (lockedAttempt.status !== "IN_PROGRESS") {
                throw new Error("Attempt already submitted");
            }

            lockedAttempt.status = "SUBMITTED";
            lockedAttempt.submittedAt = new Date();
            await lockedAttempt.save({ transaction: t });
        });

        // Enqueue score calculation via BullMQ (with direct calculation fallback)
        enqueueOrCalculateScore(attempt.id, examId, userId).catch(error => {
            console.error("Error scheduling score after submission:", error);
        });

        res.status(200).json({
            success: true,
            message: "Exam submitted successfully. Score will be shown after window time ends.",
            attemptId: attempt.id,
            status: "SUBMITTED",
        });
    } catch (error) {
        console.error(error.message);

        if (error.message === "Attempt already submitted") {
            return res.status(400).json({
                success: false,
                message: "Exam already submitted",
            });
        }

        res.status(500).json({
            success: false,
            message: "Server Error: Unable to submit exam",
        });
    }
};

// Log a client-detected anti-cheat violation during an active attempt
export const logViolation = async (req, res) => {
    try {
        const { examId } = req.params;
        const { type, details } = req.body || {};
        const userId = req.user.userId;

        if (!type || !VIOLATION_TYPES.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid violation type",
            });
        }

        const attempt = await ExamAttempt.findOne({
            where: { examId, userId, status: "IN_PROGRESS" },
        });

        if (!attempt) {
            return res.status(403).json({
                success: false,
                message: "No active attempt",
            });
        }

        const { violationCount, isPassive } = await recordViolation({
            attempt,
            type,
            details: details || null,
            req,
        });

        let autoSubmitted = false;
        if (!isPassive && violationCount >= MAX_VIOLATIONS) {
            await autoSubmitAttempt(attempt);
            autoSubmitted = attempt.status === "AUTO_SUBMITTED";
        }

        return res.status(200).json({
            success: true,
            violationCount,
            maxViolations: MAX_VIOLATIONS,
            autoSubmitted,
        });
    } catch (error) {
        console.error("logViolation error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to log violation",
        });
    }
};

// Admin: Get all flagged attempts and violation logs for an exam
export const getExamViolations = async (req, res) => {
    try {
        const { examId } = req.params;

        const exam = await Exam.findByPk(examId, {
            attributes: ["id", "title", "referenceNo"],
        });

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found",
            });
        }

        const attempts = await ExamAttempt.findAll({
            where: { examId, isFlagged: true },
            include: [
                {
                    model: User,
                    attributes: ["id", "fullName", "email"],
                    include: [
                        {
                            model: UserProfile,
                            as: "profile",
                            attributes: ["enrollmentNumber", "department", "year"],
                        },
                    ],
                },
                {
                    model: ExamViolation,
                    as: "violations",
                    attributes: ["id", "type", "details", "ipAddress", "userAgent", "createdAt"],
                },
            ],
            order: [
                ["violationCount", "DESC"],
                [{ model: ExamViolation, as: "violations" }, "createdAt", "DESC"],
            ],
        });

        return res.status(200).json({
            success: true,
            exam,
            count: attempts.length,
            flaggedAttempts: attempts,
        });
    } catch (error) {
        console.error("getExamViolations error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to fetch violations",
        });
    }
};

// Admin: Live exam monitor — all candidates, counts, progress, flags & session state
export const getLiveExamMonitor = async (req, res) => {
    try {
        const { examId } = req.params;

        const exam = await Exam.findByPk(examId, {
            attributes: ["id", "title", "referenceNo", "state", "startTime", "endTime", "durationMinutes"],
        });

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found",
            });
        }

        const totalQuestions = await ExamQuestion.count({ where: { examId } });

        const attempts = await ExamAttempt.findAll({
            where: { examId },
            include: [
                {
                    model: User,
                    attributes: ["id", "fullName", "email"],
                    include: [
                        {
                            model: UserProfile,
                            as: "profile",
                            attributes: ["enrollmentNumber", "department", "year"],
                        },
                    ],
                },
                {
                    model: ExamViolation,
                    as: "violations",
                    attributes: ["id", "type", "details", "ipAddress", "createdAt"],
                },
            ],
            order: [
                ["isFlagged", "DESC"],
                ["violationCount", "DESC"],
                ["startedAt", "DESC"],
            ],
        });

        // Count answered questions per attempt in one grouped query
        const attemptIds = attempts.map((a) => a.id);
        const answeredCountMap = {};
        if (attemptIds.length > 0) {
            const answerRows = await StudentAnswer.findAll({
                where: { examAttemptId: attemptIds },
                attributes: ["examAttemptId", "selectedOptionIds", "numericalAnswer"],
            });
            for (const row of answerRows) {
                const hasOpt = Array.isArray(row.selectedOptionIds) && row.selectedOptionIds.length > 0;
                const hasNum = row.numericalAnswer !== null && row.numericalAnswer !== undefined;
                if (hasOpt || hasNum) {
                    answeredCountMap[row.examAttemptId] = (answeredCountMap[row.examAttemptId] || 0) + 1;
                }
            }
        }

        const summary = {
            total: attempts.length,
            inProgress: 0,
            submitted: 0,
            autoSubmitted: 0,
            disqualified: 0,
            flagged: 0,
        };

        const rows = attempts.map((attempt) => {
            if (attempt.status === "IN_PROGRESS") summary.inProgress += 1;
            else if (attempt.status === "SUBMITTED") summary.submitted += 1;
            else if (attempt.status === "AUTO_SUBMITTED") summary.autoSubmitted += 1;
            else if (attempt.status === "DISQUALIFIED") summary.disqualified += 1;
            if (attempt.isFlagged) summary.flagged += 1;

            const user = attempt.User || {};
            const profile = user.profile || {};
            const hardEnd = getHardEndTime(exam, attempt);
            const remainingSeconds =
                attempt.status === "IN_PROGRESS"
                    ? Math.max(0, Math.floor((hardEnd.getTime() - Date.now()) / 1000))
                    : 0;

            return {
                attemptId: attempt.id,
                userId: attempt.userId,
                fullName: user.fullName || "Unknown",
                email: user.email || "",
                enrollmentNo: profile.enrollmentNumber || null,
                department: profile.department || null,
                year: profile.year || null,
                status: attempt.status,
                score: attempt.score,
                answeredCount: answeredCountMap[attempt.id] || 0,
                totalQuestions,
                violationCount: attempt.violationCount || 0,
                isFlagged: Boolean(attempt.isFlagged),
                startIp: attempt.startIp || null,
                lastIp: attempt.lastIp || null,
                ipChanged: Boolean(attempt.startIp && attempt.lastIp && attempt.startIp !== attempt.lastIp),
                uaChanged: Boolean(
                    attempt.startUserAgent &&
                    attempt.lastUserAgent &&
                    attempt.startUserAgent !== attempt.lastUserAgent
                ),
                hasSessionLock: Boolean(attempt.sessionId),
                extraTimeMinutes: attempt.extraTimeMinutes || 0,
                disqualificationReason: attempt.disqualificationReason || null,
                startedAt: attempt.startedAt,
                submittedAt: attempt.submittedAt,
                remainingSeconds,
                recentViolations: (attempt.violations || [])
                    .slice()
                    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                    .slice(0, 5),
            };
        });

        return res.status(200).json({
            success: true,
            exam: {
                id: exam.id,
                title: exam.title,
                referenceNo: exam.referenceNo,
                state: exam.state,
                startTime: exam.startTime,
                endTime: exam.endTime,
                durationMinutes: exam.durationMinutes,
                totalQuestions,
            },
            summary,
            serverTime: new Date().toISOString(),
            attempts: rows,
        });
    } catch (error) {
        console.error("getLiveExamMonitor error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to load live exam monitor",
        });
    }
};

// Admin: Force-submit an in-progress attempt and compute score
export const forceSubmitAttempt = async (req, res) => {
    try {
        const { examId, attemptId } = req.params;
        const attempt = await ExamAttempt.findOne({
            where: { id: attemptId, examId },
        });

        if (!attempt) {
            return res.status(404).json({ success: false, message: "Attempt not found" });
        }

        if (attempt.status !== "IN_PROGRESS") {
            return res.status(400).json({
                success: false,
                message: `Cannot force-submit attempt with status ${attempt.status}`,
            });
        }

        const [updated] = await ExamAttempt.update(
            { status: "AUTO_SUBMITTED", submittedAt: new Date() },
            { where: { id: attempt.id, status: "IN_PROGRESS" } }
        );

        if (updated === 0) {
            return res.status(409).json({ success: false, message: "Attempt already ended" });
        }

        attempt.status = "AUTO_SUBMITTED";
        await ExamViolation.create({
            examAttemptId: attempt.id,
            examId: attempt.examId,
            userId: attempt.userId,
            type: "OTHER",
            details: "Force-submitted by admin during live exam",
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        await enqueueOrCalculateScore(attempt.id, attempt.examId, attempt.userId);

        return res.status(200).json({
            success: true,
            message: "Candidate attempt force-submitted",
        });
    } catch (error) {
        console.error("forceSubmitAttempt error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to force-submit attempt",
        });
    }
};

// Admin: Disqualify / remove a candidate from an exam
export const disqualifyAttempt = async (req, res) => {
    try {
        const { examId, attemptId } = req.params;
        const { reason } = req.body || {};

        const attempt = await ExamAttempt.findOne({
            where: { id: attemptId, examId },
        });

        if (!attempt) {
            return res.status(404).json({ success: false, message: "Attempt not found" });
        }

        if (attempt.status === "DISQUALIFIED") {
            return res.status(400).json({ success: false, message: "Candidate is already disqualified" });
        }

        const cleanReason =
            typeof reason === "string" && reason.trim().length > 0
                ? reason.trim().slice(0, 500)
                : "Removed by admin for exam policy violation";

        await attempt.update({
            status: "DISQUALIFIED",
            score: 0,
            isFlagged: true,
            submittedAt: attempt.submittedAt || new Date(),
            sessionId: null,
            disqualificationReason: cleanReason,
        });

        await ExamViolation.create({
            examAttemptId: attempt.id,
            examId: attempt.examId,
            userId: attempt.userId,
            type: "OTHER",
            details: `Disqualified by admin: ${cleanReason}`,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return res.status(200).json({
            success: true,
            message: "Candidate disqualified and removed from exam",
        });
    } catch (error) {
        console.error("disqualifyAttempt error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to disqualify candidate",
        });
    }
};

// Admin: Extend remaining time for a candidate during a live exam
export const extendAttemptTime = async (req, res) => {
    try {
        const { examId, attemptId } = req.params;
        const minutes = Number(req.body?.minutes);

        if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) {
            return res.status(400).json({
                success: false,
                message: "Minutes must be an integer between 1 and 60",
            });
        }

        const attempt = await ExamAttempt.findOne({
            where: { id: attemptId, examId },
        });

        if (!attempt) {
            return res.status(404).json({ success: false, message: "Attempt not found" });
        }

        if (attempt.status !== "IN_PROGRESS") {
            return res.status(400).json({
                success: false,
                message: "Time can only be extended for in-progress attempts",
            });
        }

        const nextExtra = (attempt.extraTimeMinutes || 0) + minutes;
        await attempt.update({ extraTimeMinutes: nextExtra });

        return res.status(200).json({
            success: true,
            message: `Extended time by ${minutes} minute(s)`,
            extraTimeMinutes: nextExtra,
        });
    } catch (error) {
        console.error("extendAttemptTime error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to extend time",
        });
    }
};

// Admin: Clear device/session lock so a candidate can resume after a crash
export const resetAttemptSessionLock = async (req, res) => {
    try {
        const { examId, attemptId } = req.params;

        const attempt = await ExamAttempt.findOne({
            where: { id: attemptId, examId },
        });

        if (!attempt) {
            return res.status(404).json({ success: false, message: "Attempt not found" });
        }

        if (attempt.status !== "IN_PROGRESS") {
            return res.status(400).json({
                success: false,
                message: "Session lock can only be reset for in-progress attempts",
            });
        }

        await attempt.update({ sessionId: null });

        await ExamViolation.create({
            examAttemptId: attempt.id,
            examId: attempt.examId,
            userId: attempt.userId,
            type: "OTHER",
            details: "Session lock cleared by admin to allow resume",
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return res.status(200).json({
            success: true,
            message: "Session lock cleared. Candidate can now resume from their new device.",
        });
    } catch (error) {
        console.error("resetAttemptSessionLock error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error: Unable to reset session lock",
        });
    }
};