/**
 * Question Draft Service
 * 
 * Handles all operations related to question drafts:
 * - Creating draft batches and questions
 * - Updating draft fields
 * - Confirming drafts to production
 * - Discarding drafts
 * 
 * Enforces strict separation: AI predictions vs admin edits
 */

import { Op } from "sequelize";
import { getSequelizeInstance } from "../config/db.js";
import { QuestionDraftBatch, QuestionDraft, QuestionOptionDraft, Question, Option, NumericalAnswer } from "../modules/association/index.js"

// Error the controller reports to the admin as-is instead of a generic 500
const requestError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const OPTIONS_IN_ORDER = [{ model: QuestionOptionDraft, as: "options" }, "order", "ASC"];

const assertEditable = (draft) => {
    if (draft.status === "CONFIRMED" || draft.status === "DISCARDED") {
        throw requestError(`This draft is already ${draft.status} and can no longer be changed`);
    }
};

const resolveBatchStatus = ({ totalDrafts, confirmedDrafts, discardedDrafts }) => {
    if (confirmedDrafts + discardedDrafts >= totalDrafts) {
        return confirmedDrafts > 0 ? "CONFIRMED" : "DISCARDED";
    }
    return confirmedDrafts > 0 ? "PARTIALLY_CONFIRMED" : "PENDING";
};

/**
 * Aggregate AI token/request usage across all draft batches
 */
export const getAIUsageStats = async () => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const batches = await QuestionDraftBatch.findAll({
        attributes: ["aiModel", "inputTokens", "outputTokens", "totalTokens", "totalDrafts", "createdAt"],
        order: [["createdAt", "DESC"]],
    });

    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalTokens = 0;
    let totalQuestions = 0;

    let todayRequests = 0;
    let todayInputTokens = 0;
    let todayOutputTokens = 0;
    let todayTokens = 0;

    for (const b of batches) {
        const inp = Number(b.inputTokens) || 0;
        const out = Number(b.outputTokens) || 0;
        const tot = Number(b.totalTokens) || inp + out;
        totalInputTokens += inp;
        totalOutputTokens += out;
        totalTokens += tot;
        totalQuestions += Number(b.totalDrafts) || 0;

        if (new Date(b.createdAt) >= startOfDay) {
            todayRequests += 1;
            todayInputTokens += inp;
            todayOutputTokens += out;
            todayTokens += tot;
        }
    }

    return {
        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        dailyRequestLimit: Number(process.env.GEMINI_DAILY_REQUEST_LIMIT) || 500,
        totalRequests: batches.length,
        todayRequests,
        totalInputTokens,
        totalOutputTokens,
        totalTokens,
        todayInputTokens,
        todayOutputTokens,
        todayTokens,
        totalQuestions,
        avgTokensPerQuestion: totalQuestions > 0 ? Math.round(totalTokens / totalQuestions) : 0,
    };
};

/**
 * List all draft batches (newest first)
 */
export const listDraftBatches = async () => {
    return QuestionDraftBatch.findAll({
        order: [["createdAt", "DESC"]],
    });
};

/**
 * Create a new draft batch from AI-extracted questions
 * 
 * @param {Object} params
 * @param {string} params.batchName - Name/description of the batch
 * @param {string} params.sourceType - TEXT | IMAGE | PDF | CSV
 * @param {string} params.sourceFileName - Original filename
 * @param {string} params.adminId - UUID of admin creating batch
 * @param {Array} params.extractedQuestions - Array of AI-extracted questions
 * @param {boolean} params.ocrApplied - Whether OCR was used
 * 
 * @returns {Object} Created batch with all draft questions
 */
export const createDraftBatch = async ({
    batchName,
    sourceType,
    sourceFileName,
    adminId,
    extractedQuestions,
    ocrApplied = false,
    usage = null,
}) => {
    const sequelize = getSequelizeInstance();
    const transaction = await sequelize.transaction();

    try {
        // Create the batch
        const batch = await QuestionDraftBatch.create(
            {
                batchName,
                sourceType,
                sourceFileName,
                createdByAdminId: adminId,
                ocrApplied,
                totalDrafts: extractedQuestions.length,
                aiModel: usage?.model || null,
                inputTokens: usage?.inputTokens || 0,
                outputTokens: usage?.outputTokens || 0,
                totalTokens: usage?.totalTokens || 0,
            },
            { transaction }
        );

        // Create draft questions and their options
        for (let i = 0; i < extractedQuestions.length; i++) {
            const aiQuestion = extractedQuestions[i];

            // Create draft question
            const draftQuestion = await QuestionDraft.create(
                {
                    batchId: batch.id,
                    predicted_statement: aiQuestion.statement,
                    predicted_questionType: aiQuestion.questionType,
                    predicted_domain: aiQuestion.domain,
                    predicted_difficulty: aiQuestion.difficulty || "MEDIUM",
                    predicted_confidence: aiQuestion.confidence || 0,
                    orderInBatch: i,
                    // Initialize final fields with AI predictions (admin can edit these)
                    final_statement: aiQuestion.statement,
                    final_questionType: aiQuestion.questionType,
                    final_domain: aiQuestion.domain,
                    final_difficulty: aiQuestion.difficulty || "MEDIUM",
                },
                { transaction }
            );

            // Create draft options
            if (aiQuestion.options && Array.isArray(aiQuestion.options)) {
                for (let j = 0; j < aiQuestion.options.length; j++) {
                    const aiOption = aiQuestion.options[j];

                    await QuestionOptionDraft.create(
                        {
                            draftQuestionId: draftQuestion.id,
                            predicted_text: aiOption.text,
                            predicted_isCorrect: aiOption.isCorrect,
                            predicted_confidence: aiOption.confidence || 0,
                            order: j,
                            final_text: aiOption.text,
                            final_isCorrect: aiOption.isCorrect,
                        },
                        { transaction }
                    );
                }
            }
        }

        await transaction.commit();

        // Fetch the complete batch with all relations
        return await getBatchWithDrafts(batch.id);
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
};

/**
 * Get a batch with all its draft questions and options
 */
export const getBatchWithDrafts = async (batchId) => {
    return await QuestionDraftBatch.findByPk(batchId, {
        include: [
            {
                association: "drafts",
                include: [{ association: "options" }],
            },
        ],
        order: [
            [{ model: QuestionDraft, as: "drafts" }, "orderInBatch", "ASC"],
            [{ model: QuestionDraft, as: "drafts" }, { model: QuestionOptionDraft, as: "options" }, "order", "ASC"],
        ],
    });
};

/**
 * Get all drafts in a batch
 */
export const getDraftsByBatchId = async (batchId, filters = {}) => {
    const where = { batchId };

    if (filters.status) {
        where.status = filters.status;
    }

    return await QuestionDraft.findAll({
        where,
        include: [{ association: "options" }],
        order: [["orderInBatch", "ASC"], OPTIONS_IN_ORDER],
    });
};

/**
 * Get a single draft question with options
 */
export const getDraftQuestion = async (draftQuestionId) => {
    return await QuestionDraft.findByPk(draftQuestionId, {
        include: [{ association: "options" }],
        order: [OPTIONS_IN_ORDER],
    });
};

/**
 * Update admin-editable fields of a draft question
 * 
 * IMPORTANT: This only updates final_* fields, never predicted_* fields
 */
export const updateDraftQuestion = async (draftQuestionId, updates) => {
    const draft = await QuestionDraft.findByPk(draftQuestionId);

    if (!draft) {
        throw new Error("Draft question not found");
    }

    assertEditable(draft);

    // Only allow updates to final_* fields
    const allowedFields = [
        "final_statement",
        "final_questionType",
        "final_domain",
        "final_marks",
        "final_negativeMarks",
        "final_difficulty",
        "final_numericalAnswer",
        "final_tolerance",
        "imageUrls",
        "adminNotes",
    ];

    const editedFields = [];
    const updateData = {};

    for (const field of allowedFields) {
        if (field in updates) {
            updateData[field] = updates[field];
            if (field !== "adminNotes") {
                editedFields.push(field);
            }
        }
    }

    // Track which fields were edited by admin
    const currentEdited = draft.editedFields || [];
    const allEdited = [...new Set([...currentEdited, ...editedFields])];

    updateData.editedFields = allEdited;

    await draft.update(updateData);

    return draft;
};

/**
 * Update a draft option
 * 
 * IMPORTANT: This only updates final_* fields
 */
export const updateDraftOption = async (optionId, updates) => {
    const option = await QuestionOptionDraft.findByPk(optionId, {
        include: [{ association: "question", attributes: ["id", "status"] }],
    });

    if (!option) {
        throw new Error("Draft option not found");
    }

    assertEditable(option.question);

    const allowedFields = ["final_text", "final_isCorrect", "adminNotes"];

    const updateData = {};

    for (const field of allowedFields) {
        if (field in updates) {
            updateData[field] = updates[field];
            if (field === "final_text" || field === "final_isCorrect") {
                updateData.isEdited = true;
            }
        }
    }

    await option.update(updateData);

    return option;
};

/**
 * Mark a draft as ready for confirmation
 */
export const markDraftReady = async (draftQuestionId) => {
    const draft = await QuestionDraft.findByPk(draftQuestionId, {
        include: [
            {
                model: QuestionOptionDraft,
                as: "options",
            }
        ]
    });

    if (!draft) {
        throw new Error("Draft question not found");
    }

    assertEditable(draft);

    // Validate that all required final_* fields are filled
    const validation = validateDraftForConfirmation(draft);

    if (!validation.isValid) {
        const error = new Error("Draft validation failed");
        error.details = validation.errors;
        throw error;
    }

    await draft.update({ status: "MARKED_READY" });

    return draft;
};

/**
 * Discard a draft question
 */
export const discardDraft = async (draftQuestionId) => {
    const draft = await QuestionDraft.findByPk(draftQuestionId);

    if (!draft) {
        throw new Error("Draft question not found");
    }

    const sequelize = getSequelizeInstance();
    const transaction = await sequelize.transaction();

    try {
        // Lock the batch so discards and confirmations of the same batch run one at a time
        const batch = await QuestionDraftBatch.findByPk(draft.batchId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        await draft.reload({ transaction });
        assertEditable(draft);

        await draft.update({ status: "DISCARDED" }, { transaction });

        batch.discardedDrafts += 1;
        batch.status = resolveBatchStatus(batch);
        await batch.save({ transaction });

        await transaction.commit();

        return draft;
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
};

/**
 * Confirm a batch of drafts: Create production questions from final_* fields
 * 
 * @param {string} batchId - Batch ID to confirm
 * @param {Array} draftIds - Array of draft IDs to confirm (if null, confirm all MARKED_READY)
 * 
 * @returns {Object} { confirmedCount, failedDrafts, createdQuestions }
 */
export const confirmDraftBatch = async (batchId, draftIds = null) => {
    const sequelize = getSequelizeInstance();
    const transaction = await sequelize.transaction();

    try {
        // Lock the batch first so a double click cannot confirm the same drafts twice
        const batch = await QuestionDraftBatch.findByPk(batchId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        if (!batch) {
            throw requestError("Batch not found", 404);
        }

        // Get drafts to confirm
        let draftsToConfirm;

        if (draftIds && draftIds.length > 0) {
            draftsToConfirm = await QuestionDraft.findAll({
                where: {
                    id: draftIds,
                    batchId,
                    status: {
                        [Op.notIn]: ["CONFIRMED", "DISCARDED"],
                    },
                },
                include: [{ association: "options" }],
                order: [["orderInBatch", "ASC"], OPTIONS_IN_ORDER],
                transaction,
            });
        } else {
            draftsToConfirm = await QuestionDraft.findAll({
                where: {
                    batchId,
                    status: "MARKED_READY",
                },
                include: [{ association: "options" }],
                order: [["orderInBatch", "ASC"], OPTIONS_IN_ORDER],
                transaction,
            });
        }

        if (draftsToConfirm.length === 0) {
            throw requestError("There are no drafts ready to confirm in this batch");
        }

        const createdQuestions = [];
        const failedDrafts = [];

        for (const draft of draftsToConfirm) {
            try {
                // Validate draft
                const validation = validateDraftForConfirmation(draft);

                if (!validation.isValid) {
                    failedDrafts.push({
                        draftId: draft.id,
                        reason: validation.errors.join("; "),
                    });
                    continue;
                }

                // Savepoint per draft: a failed statement would otherwise abort the whole Postgres transaction
                const question = await sequelize.transaction({ transaction }, async (savepoint) => {
                    // Create production question from final_* fields
                    const created = await Question.create(
                        {
                            statement: draft.final_statement,
                            questionType: draft.final_questionType,
                            domain: draft.final_domain.trim().toLowerCase(),
                            marks: draft.final_marks,
                            negativeMarks: draft.final_negativeMarks,
                            difficulty: draft.final_difficulty,
                            imageUrls: Array.isArray(draft.imageUrls) ? draft.imageUrls : [],
                        },
                        { transaction: savepoint }
                    );

                    if (draft.final_questionType === "NUMERICAL") {
                        await NumericalAnswer.create(
                            {
                                questionId: created.id,
                                value: draft.final_numericalAnswer,
                                tolerance: draft.final_tolerance ?? 0,
                            },
                            { transaction: savepoint }
                        );
                    } else {
                        // Create production options
                        for (const [index, draftOption] of draft.options.entries()) {
                            await Option.create(
                                {
                                    questionId: created.id,
                                    text: draftOption.final_text,
                                    isCorrect: Boolean(draftOption.final_isCorrect),
                                    order: index + 1,
                                },
                                { transaction: savepoint }
                            );
                        }
                    }

                    // Mark draft as confirmed
                    await draft.update({ status: "CONFIRMED" }, { transaction: savepoint });

                    return created;
                });

                createdQuestions.push({
                    draftId: draft.id,
                    questionId: question.id,
                });
            } catch (error) {
                failedDrafts.push({
                    draftId: draft.id,
                    reason: error.message,
                });
            }
        }

        // Update batch status
        const confirmedCount = createdQuestions.length;

        batch.confirmedDrafts += confirmedCount;
        batch.status = resolveBatchStatus(batch);
        await batch.save({ transaction });

        await transaction.commit();

        return {
            success: confirmedCount > 0,
            message: confirmedCount > 0 ? undefined : "No drafts could be confirmed",
            confirmedCount,
            failedCount: failedDrafts.length,
            createdQuestions,
            failedDrafts,
        };
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
};

/**
 * Validate a draft is ready for confirmation
 * 
 * Checks that all final_* fields are properly filled
 */
const validateDraftForConfirmation = (draft) => {
    const errors = [];

    if (!draft.final_statement || draft.final_statement.trim().length === 0) {
        errors.push("Question statement is required");
    }

    if (!draft.final_questionType) {
        errors.push("Question type is required");
    }

    if (!draft.final_domain || draft.final_domain.trim().length === 0) {
        errors.push("Domain is required");
    }

    if (!Number.isInteger(draft.final_marks) || draft.final_marks < 1) {
        errors.push("Marks must be a positive whole number");
    }

    if (!Number.isFinite(draft.final_negativeMarks) || draft.final_negativeMarks < 0) {
        errors.push("Negative marks must be zero or a positive number");
    }

    if (draft.final_questionType === "NUMERICAL") {
        if (!Number.isFinite(draft.final_numericalAnswer)) {
            errors.push("Numerical answer is required");
        }

        if (draft.final_tolerance !== null && !(draft.final_tolerance >= 0)) {
            errors.push("Tolerance must be zero or a positive number");
        }

        // Leftover options are irrelevant for a numerical question
        return { isValid: errors.length === 0, errors };
    }

    if (draft.final_questionType !== "NUMERICAL" && (!draft.options || draft.options.length < 2)) {
        errors.push("Question must have at least 2 options");
    }

    // Validate options
    if (draft.options && draft.options.length > 0) {
        const missingTexts = draft.options.some((o) => !o.final_text || o.final_text.trim().length === 0);

        if (missingTexts) {
            errors.push("All options must have text");
        }

        if (draft.final_questionType !== "NUMERICAL") {
            const correctCount = draft.options.filter((o) => o.final_isCorrect).length;

            if (draft.final_questionType === "SINGLE_CORRECT" && correctCount !== 1) {
                errors.push("SINGLE_CORRECT must have exactly 1 correct option");
            }

            if (draft.final_questionType === "MULTIPLE_CORRECT" && correctCount === 0) {
                errors.push("MULTIPLE_CORRECT must have at least 1 correct option");
            }
        }
    }

    return {
        isValid: errors.length === 0,
        errors,
    };
};

/**
 * Get batch statistics
 */
export const getBatchStats = async (batchId) => {
    const batch = await QuestionDraftBatch.findByPk(batchId);

    if (!batch) {
        throw new Error("Batch not found");
    }

    const drafts = await QuestionDraft.findAll({
        where: { batchId },
        attributes: ["status"],
    });

    const statusCounts = {
        PENDING: 0,
        MARKED_READY: 0,
        CONFIRMED: 0,
        DISCARDED: 0,
    };

    drafts.forEach((draft) => {
        statusCounts[draft.status]++;
    });

    return {
        batchId: batch.id,
        batchName: batch.batchName,
        totalDrafts: batch.totalDrafts,
        statusCounts,
        confirmedDrafts: batch.confirmedDrafts,
        discardedDrafts: batch.discardedDrafts,
        createdAt: batch.createdAt,
    };
};
