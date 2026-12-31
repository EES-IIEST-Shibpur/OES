import { fromUTC, toUTC } from "../../utils/dateTime.util.js";
import { Exam, Question, ExamQuestion, ExamAttempt } from "../association/index.js";
import sequelize from "../../config/db.js";
import { Op } from "sequelize";
import { invalidateExamCache } from "../../services/cache.service.js";

const timezone = "Asia/Kolkata";

const parseExamTime = (value) => {
    try {
        return toUTC(value, timezone);
    } catch {
        return null;
    }
};

// Joined questions come back in arbitrary order; put them in exam order
const sortExamQuestions = (examData) => {
    examData.questions?.sort(
        (a, b) => (a.ExamQuestion?.questionOrder ?? 0) - (b.ExamQuestion?.questionOrder ?? 0)
    );
    return examData;
};

// Create a new exam (initially in DRAFT state)
export const createExam = async (req, res) => {
    try {
        const {
            title,
            description,
            durationMinutes,
            startTime,
            endTime,
        } = req.body;

        if (!title || !durationMinutes || !startTime || !endTime) {
            return res.status(400).json({
                success: false,
                message: "Missing required fields"
            });
        }

        const parsedDuration = Number(durationMinutes);
        if (!Number.isInteger(parsedDuration) || parsedDuration <= 0) {
            return res.status(400).json({
                success: false,
                message: "Duration must be a positive whole number of minutes",
            });
        }

        const startUTC = parseExamTime(startTime);
        const endUTC = parseExamTime(endTime);

        if (!startUTC || !endUTC) {
            return res.status(400).json({
                success: false,
                message: "Invalid start or end time",
            });
        }

        if (startUTC >= endUTC) {
            return res.status(400).json({
                success: false,
                message: "Start time must be before end time",
            });
        }

        const windowMinutes = (endUTC.getTime() - startUTC.getTime()) / (1000 * 60);
        if (parsedDuration > windowMinutes) {
            return res.status(400).json({
                success: false,
                message: `Duration (${parsedDuration} min) exceeds exam window (${Math.floor(windowMinutes)} min)`,
            });
        }

        const exam = await Exam.create({
            title,
            description,
            durationMinutes: parsedDuration,
            startTime: startUTC,
            endTime: endUTC,
            createdBy: req.user.userId,
            state: "DRAFT",
        });

        res.status(201).json({
            success: true,
            message: "Exam created as draft",
            exam,
        });
    } catch (error) {
        console.error("Error creating exam:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to create exam",
        });
    }
};

// Retrieve all exams with their associated questions
export const getExams = async (req, res) => {
    try {

        const exams = await Exam.findAll({
            order: [["createdAt", "DESC"]],
            include: {
                model: Question,
                as: "questions",
                through: {
                    attributes: ["questionOrder", "marksForEachQuestion"],
                },
            },
        });

        const formattedExams = exams.map(exam => {
            const data = sortExamQuestions(exam.toJSON());

            try {
                return {
                    ...data,
                    startTime: data.startTime
                        ? fromUTC(data.startTime, timezone)
                        : null,
                    endTime: data.endTime
                        ? fromUTC(data.endTime, timezone)
                        : null,
                    createdAt: data.createdAt
                        ? fromUTC(data.createdAt, timezone)
                        : null,
                    updatedAt: data.updatedAt
                        ? fromUTC(data.updatedAt, timezone)
                        : null,
                };
            } catch (formatError) {
                console.error(
                    `Date formatting error for exam ${data.id}:`,
                    formatError.message
                );

                // Fail-safe: return raw UTC values instead of crashing
                return {
                    ...data,
                    startTime: data.startTime,
                    endTime: data.endTime,
                    createdAt: data.createdAt,
                    updatedAt: data.updatedAt,
                };
            }
        });

        res.status(200).json({
            success: true,
            exams: formattedExams,
        });
    } catch (error) {
        console.error("Error retrieving exams:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to retrieve exams",
        });
    }
};

// Update questions in an exam (add/remove)
export const updateQuestionsToExam = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { examId } = req.params;
        const {
            addQuestionIds = [],
            removeQuestionIds = []
        } = req.body;

        if (
            (!Array.isArray(addQuestionIds) || addQuestionIds.length === 0) &&
            (!Array.isArray(removeQuestionIds) || removeQuestionIds.length === 0)
        ) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: "addQuestionIds or removeQuestionIds must be provided",
            });
        }

        const exam = await Exam.findByPk(examId, { transaction });

        if (!exam) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: "Exam not found",
            });
        }

        if (exam.state !== "DRAFT") {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: "Cannot modify a published or closed exam",
            });
        }

        // 1Remove questions
        if (Array.isArray(removeQuestionIds) && removeQuestionIds.length > 0) {
            await ExamQuestion.destroy({
                where: {
                    examId,
                    questionId: removeQuestionIds,
                },
                transaction,
            });
        }

        // Add questions
        if (Array.isArray(addQuestionIds) && addQuestionIds.length > 0) {
            // Validate that all question IDs exist in the questions table
            const requested = [...new Map(addQuestionIds.map(q => [q.questionId, q])).values()];
            const questionIds = requested.map(q => q.questionId);
            const validQuestions = await Question.findAll({
                where: {
                    id: questionIds,
                },
                attributes: ['id', 'marks'],
                transaction,
            });

            if (validQuestions.length !== questionIds.length) {
                await transaction.rollback();
                const foundIds = validQuestions.map(q => q.id);
                const invalidIds = questionIds.filter(id => !foundIds.includes(id));
                return res.status(400).json({
                    success: false,
                    message: "One or more question IDs do not exist",
                    invalidQuestionIds: invalidIds,
                });
            }

            // Find last order
            const lastQuestion = await ExamQuestion.findOne({
                where: { examId },
                order: [["questionOrder", "DESC"]],
                transaction,
            });

            let order = lastQuestion ? lastQuestion.questionOrder + 1 : 1;

            // Prevent duplicates
            const existing = await ExamQuestion.findAll({
                where: {
                    examId,
                    questionId: questionIds,
                },
                transaction,
            });

            if (existing.length > 0) {
                await transaction.rollback();
                return res.status(409).json({
                    success: false,
                    message: "One or more questions already exist in exam",
                });
            }

            // Default to the marks set on the question itself
            const marksById = new Map(validQuestions.map(q => [q.id, q.marks]));
            const rows = requested.map(q => ({
                examId,
                questionId: q.questionId,
                questionOrder: order++,
                marksForEachQuestion: q.marks ?? marksById.get(q.questionId) ?? 1,
            }));

            if (rows.some(r => !Number.isInteger(Number(r.marksForEachQuestion)) || r.marksForEachQuestion < 1)) {
                await transaction.rollback();
                return res.status(400).json({
                    success: false,
                    message: "Marks must be a positive whole number",
                });
            }

            await ExamQuestion.bulkCreate(rows, { transaction });
        }

        await transaction.commit();
        await invalidateExamCache(examId);

        res.status(200).json({
            success: true,
            message: "Exam questions updated successfully",
        });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        console.error("Error updating exam questions:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to update exam questions",
        });
    }
};

// Get exam details by ID, including associated questions
export const getExamById = async (req, res) => {
    try {
        const { examId } = req.params;

        const exam = await Exam.findByPk(examId, {
            include: {
                model: Question,
                as: "questions",
                through: {
                    attributes: ["questionOrder", "marksForEachQuestion"],
                },
            },
        });

        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        const examData = sortExamQuestions(exam.toJSON());

        const formattedExam = {
            ...examData,
            startTime: examData.startTime
                ? fromUTC(examData.startTime, timezone)
                : null,
            endTime: examData.endTime
                ? fromUTC(examData.endTime, timezone)
                : null,
            createdAt: examData.createdAt
                ? fromUTC(examData.createdAt, timezone)
                : null,
            updatedAt: examData.updatedAt
                ? fromUTC(examData.updatedAt, timezone)
                : null,
        };

        res.status(200).json({
            success: true,
            exam: formattedExam,
        });
    } catch (error) {
        console.error("Error retrieving exam by ID:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to retrieve exam details",
        });
    }
};

// Update exam details (only if in DRAFT state)
export const updateDraftExamDetails = async (req, res) => {
    try {
        const { examId } = req.params;
        const {
            title,
            description,
            startTime,
            endTime,
            durationMinutes,
        } = req.body;

        const exam = await Exam.findByPk(examId);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found",
            });
        }

        if (exam.state !== "DRAFT") {
            return res.status(400).json({
                success: false,
                message: "Only draft exams can be updated",
            });
        }

        const nextStartUTC = startTime !== undefined ? parseExamTime(startTime) : exam.startTime;
        const nextEndUTC = endTime !== undefined ? parseExamTime(endTime) : exam.endTime;
        const nextDuration = durationMinutes !== undefined ? Number(durationMinutes) : exam.durationMinutes;

        if (!nextStartUTC || !nextEndUTC) {
            return res.status(400).json({
                success: false,
                message: "Invalid start or end time",
            });
        }

        if (!Number.isInteger(nextDuration) || nextDuration <= 0) {
            return res.status(400).json({
                success: false,
                message: "Duration must be a positive whole number of minutes",
            });
        }

        if (nextStartUTC >= nextEndUTC) {
            return res.status(400).json({
                success: false,
                message: "End time must be after start time",
            });
        }

        const windowMinutes = (new Date(nextEndUTC).getTime() - new Date(nextStartUTC).getTime()) / (1000 * 60);
        if (nextDuration > windowMinutes) {
            return res.status(400).json({
                success: false,
                message: `Duration (${nextDuration} min) exceeds exam window (${Math.floor(windowMinutes)} min)`,
            });
        }

        await exam.update({
            ...(title !== undefined && { title }),
            ...(description !== undefined && { description }),
            ...(startTime !== undefined && { startTime: nextStartUTC }),
            ...(endTime !== undefined && { endTime: nextEndUTC }),
            ...(durationMinutes !== undefined && { durationMinutes: nextDuration }),
        });
        await invalidateExamCache(exam.id);

        res.status(200).json({
            success: true,
            message: "Exam details updated successfully",
        });
    } catch (error) {
        console.error("Error updating exam details:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to update exam details",
        });
    }
};

// Publish an exam (change state from DRAFT to PUBLISHED)
export const publishExam = async (req, res) => {
    try {
        const { examId } = req.params;

        const exam = await Exam.findByPk(examId);

        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        if (exam.state !== "DRAFT") {
            return res.status(400).json({
                message: "Exam is already published or closed",
            });
        }

        const questionCount = await ExamQuestion.count({
            where: { examId },
        });

        if (questionCount === 0) {
            return res.status(400).json({
                message: "Cannot publish exam without questions",
            });
        }

        exam.state = "PUBLISHED";
        await exam.save();
        await invalidateExamCache(exam.id);

        res.status(200).json({
            success: true,
            message: "Exam published successfully",
            exam,
        });
    } catch (error) {
        console.error("Error publishing exam:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to publish exam"
        });
    }
};

// Delete an exam (only if in DRAFT state)
export const deleteExam = async (req, res) => {
    try {
        const { examId } = req.params;

        const exam = await Exam.findByPk(examId);

        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        if (exam.state !== "DRAFT") {
            return res.status(400).json({
                message: "Only draft exams can be deleted",
            });
        }

        await exam.destroy();

        res.status(200).json({ message: "Exam deleted" });
    } catch (error) {
        console.error("Error deleting exam:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to delete exam"
        });
    }
};

//Get live exams
export const getLiveExams = async (req, res) => {
    try {
        const now = new Date(); // UTC
        const userId = req.user?.userId;

        const exams = await Exam.findAll({
            where: {
                state: "PUBLISHED",
                startTime: { [Op.lte]: now },
                endTime: { [Op.gte]: now },
            },
            order: [["startTime", "ASC"]],
            attributes: [
                "id",
                "title",
                "description",
                "startTime",
                "endTime",
                "durationMinutes",
            ],
            include: [
                {
                    model: ExamQuestion,
                    as: "examQuestions",
                    attributes: ["id"],
                    required: false,
                },
                ...(userId ? [{
                    model: ExamAttempt,
                    as: "attempts",
                    where: { userId },
                    required: false,
                    attributes: ["id", "status", "startedAt", "submittedAt"],
                }] : []),
            ],
        });

        // Format the response to include attempt info and question count
        const formattedExams = exams.map(exam => {
            const examData = exam.toJSON();
            const attempt = examData.attempts && examData.attempts.length > 0 
                ? examData.attempts[0] 
                : null;
            const totalQuestions = examData.examQuestions ? examData.examQuestions.length : 0;
            
            return {
                ...examData,
                totalQuestions,
                hasAttempt: !!attempt,
                attemptStatus: attempt?.status || null,
                attemptId: attempt?.id || null,
                examQuestions: undefined,
                attempts: undefined, // Remove the attempts array from response
            };
        });

        res.status(200).json({
            success: true,
            exams: formattedExams,
        });
    } catch (error) {
        console.error("Error fetching live exams:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to retrieve live exams",
        });
    }
};

//Get upcoming exams
export const getUpcomingExams = async (req, res) => {
    try {
        const now = new Date(); // UTC

        const exams = await Exam.findAll({
            where: {
                state: "PUBLISHED",
                startTime: { [Op.gt]: now },
            },
            order: [["startTime", "ASC"]],
            attributes: [
                "id",
                "title",
                "description",
                "startTime",
                "endTime",
                "durationMinutes",
            ],
            include: [
                {
                    model: ExamQuestion,
                    as: "examQuestions",
                    attributes: ["id"],
                    required: false,
                },
            ],
        });

        const formattedExams = exams.map((exam) => {
            const examData = exam.toJSON();
            return {
                ...examData,
                totalQuestions: examData.examQuestions ? examData.examQuestions.length : 0,
                examQuestions: undefined,
            };
        });

        res.status(200).json({
            success: true,
            exams: formattedExams,
        });
    } catch (error) {
        console.error("Error fetching upcoming exams:", error.message);
        res.status(500).json({
            success: false,
            message: "Server error: Failed to retrieve upcoming exams",
        });
    }
};