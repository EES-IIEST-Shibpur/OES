import sequelize from "../../config/db.js";
import { Question, Option, NumericalAnswer, ExamQuestion, Exam, StudentAnswer } from "../association/index.js";
import { invalidateExamCache } from "../../services/cache.service.js";

// Returns an error message, or null when the options are valid for the question type
const validateOptions = (questionType, options) => {
  if (!Array.isArray(options) || options.length === 0) {
    return "Options are required for MCQ questions";
  }

  if (options.some(o => typeof o?.text !== "string" || !o.text.trim())) {
    return "Option text cannot be empty";
  }

  if (options.some(o => o.text.length > 255)) {
    return "Option text cannot exceed 255 characters";
  }

  const correctCount = options.filter(o => o.isCorrect).length;

  if (questionType === "SINGLE_CORRECT" && correctCount !== 1) {
    return "SINGLE_CORRECT must have exactly one correct option";
  }

  if (questionType === "MULTIPLE_CORRECT" && correctCount < 1) {
    return "MULTIPLE_CORRECT must have at least one correct option";
  }

  return null;
};

// marks is an INTEGER column; undefined means "not provided"
const validateMarks = (marks, negativeMarks) => {
  if (marks !== undefined && (!Number.isInteger(Number(marks)) || Number(marks) < 1)) {
    return "Marks must be a positive whole number";
  }

  if (negativeMarks !== undefined && !(Number.isFinite(Number(negativeMarks)) && Number(negativeMarks) >= 0)) {
    return "Negative marks must be zero or a positive number";
  }

  return null;
};

// Create a new question
export const createQuestion = async (req, res) => {
  const t = await sequelize.transaction();

  try {
    let {
      statement,
      questionType,
      domain,
      marks = 1,
      negativeMarks = 0,
      difficulty = "MEDIUM",
      options,
      numericalAnswer,
      tolerance = 0,
      imageUrls,
    } = req.body;

    // Normalize inputs
    questionType = questionType?.toUpperCase();
    difficulty = difficulty?.toUpperCase();
    domain = domain?.toLowerCase();

    if (!statement || !questionType || !domain) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: "Required fields are missing",
      });
    }

    // Validate based on question type
    if (
      questionType === "SINGLE_CORRECT" ||
      questionType === "MULTIPLE_CORRECT"
    ) {
      const optionsError = validateOptions(questionType, options);
      if (optionsError) {
        await t.rollback();
        return res.status(400).json({ success: false, message: optionsError });
      }
    }

    const marksError = validateMarks(marks, negativeMarks);
    if (marksError) {
      await t.rollback();
      return res.status(400).json({ success: false, message: marksError });
    }

    if (questionType === "NUMERICAL") {
      if (numericalAnswer === undefined || numericalAnswer === null) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: "Numerical answer is required",
        });
      }
    }

    // Create Question
    const question = await Question.create(
      {
        statement,
        questionType,
        domain,
        marks,
        negativeMarks,
        difficulty,
        imageUrls: Array.isArray(imageUrls) ? imageUrls : [],
      },
      { transaction: t }
    );

    if (
      questionType === "SINGLE_CORRECT" ||
      questionType === "MULTIPLE_CORRECT"
    ) {
      const optionRecords = options.map((opt, index) => ({
        questionId: question.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
        order: index + 1,
      }));

      await Option.bulkCreate(optionRecords, { transaction: t });
    }

    if (questionType === "NUMERICAL") {
      await NumericalAnswer.create(
        {
          questionId: question.id,
          value: numericalAnswer,
          tolerance,
        },
        { transaction: t }
      );
    }

    await t.commit();

    return res.status(201).json({
      success: true,
      message: "Question created successfully",
      data: { id: question.id },
    });
  } catch (error) {
    if (!t.finished) await t.rollback();
    console.error("Create question error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error: Failed to create question",
    });
  }
};

// Get all questions with optional filters
export const getQuestions = async (req, res) => {
  try {
    let {
      domain,
      difficulty,
      questionType,
      page = 1,
      limit = 10,
    } = req.query;

    domain = domain?.toLowerCase();
    difficulty = difficulty?.toUpperCase();
    questionType = questionType?.toUpperCase();

    page = Math.max(parseInt(page, 10) || 1, 1);
    limit = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100); // safety cap
    const offset = (page - 1) * limit;

    const where = {};
    if (domain) where.domain = domain;
    if (difficulty) where.difficulty = difficulty;
    if (questionType) where.questionType = questionType;

    const { rows: questions, count: total } =
      await Question.findAndCountAll({
        where,
        limit,
        offset,
        distinct: true, // count questions, not joined option rows
        order: [
          ["createdAt", "DESC"],
          ["id", "ASC"], // stable paging when timestamps are equal
          [{ model: Option, as: "options" }, "order", "ASC"],
        ],
        include: [
          { model: Option, as: "options" },
          { model: NumericalAnswer, as: "numericalAnswer" },
        ],
      });

    return res.status(200).json({
      success: true,
      pagination: {
        totalItems: total,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
        limit,
      },
      data: questions,
    });
  } catch (error) {
    console.error("Error fetching questions:", error);
    return res.status(500).json({
      success: false,
      message: "Server error: Failed to fetch questions",
    });
  }
};

// Get a question by ID
export const getQuestionById = async (req, res) => {
  try {
    const { id: questionId } = req.params;

    if (!questionId) {
      return res.status(400).json({
        success: false,
        message: "Question ID is required",
      });
    }

    // First fetch only to determine questionType
    const baseQuestion = await Question.findByPk(questionId, {
      attributes: ["id", "questionType"],
    });

    if (!baseQuestion) {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    const include = [];
    const order = [];

    if (baseQuestion.questionType !== "NUMERICAL") {
      include.push({ model: Option, as: "options" });
      order.push([{ model: Option, as: "options" }, "order", "ASC"]);
    } else {
      include.push({
        model: NumericalAnswer,
        as: "numericalAnswer",
      });
    }

    const fullQuestion = await Question.findByPk(questionId, {
      include,
      order,
    });

    return res.status(200).json({
      success: true,
      data: fullQuestion,
    });
  } catch (error) {
    console.error("Error fetching question by ID:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error: Failed to fetch question",
    });
  }
};

// Update a question by ID
export const updateQuestion = async (req, res) => {
  const t = await sequelize.transaction();

  try {
    const { id } = req.params;
    const {
      statement,
      domain,
      marks,
      negativeMarks,
      difficulty,
      options,
      numericalAnswer,
      tolerance,
      imageUrls,
    } = req.body;

    const isBlank = (value) => typeof value !== "string" || !value.trim();
    const inputError =
      (statement !== undefined && isBlank(statement) && "Question statement cannot be empty") ||
      (domain !== undefined && isBlank(domain) && "Domain cannot be empty") ||
      (difficulty !== undefined &&
        !["EASY", "MEDIUM", "HARD"].includes(String(difficulty).toUpperCase()) &&
        "Difficulty must be EASY, MEDIUM or HARD") ||
      validateMarks(marks, negativeMarks);

    if (inputError) {
      await t.rollback();
      return res.status(400).json({ success: false, message: inputError });
    }

    const question = await Question.findByPk(id, { transaction: t });

    if (!question) {
      await t.rollback();
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    // 1. update question fields (normalize domain/difficulty for consistent filtering)
    await question.update(
      {
        ...(statement !== undefined && { statement }),
        ...(domain !== undefined && { domain: domain.trim().toLowerCase() }),
        ...(marks !== undefined && { marks }),
        ...(negativeMarks !== undefined && { negativeMarks }),
        ...(difficulty !== undefined && { difficulty: difficulty.toUpperCase() }),
        ...(Array.isArray(imageUrls) && { imageUrls }),
      },
      { transaction: t }
    );

    // 2. MCQ update
    // Options are updated in place: student answers store option ids, so ids must never change
    if (question.questionType !== "NUMERICAL" && options) {
      const optionsError = validateOptions(question.questionType, options);
      if (optionsError) {
        await t.rollback();
        return res.status(400).json({ success: false, message: optionsError });
      }

      const existing = await Option.findAll({
        where: { questionId: id },
        order: [["order", "ASC"]],
        transaction: t,
      });
      const existingById = new Map(existing.map(o => [o.id, o]));
      const hasIds = options.some(o => o.id);
      const matched = options.map((opt, index) =>
        (hasIds ? existingById.get(opt.id) : existing[index]) || null
      );
      const kept = new Set(matched.filter(Boolean).map(o => o.id));
      const removedIds = existing.filter(o => !kept.has(o.id)).map(o => o.id);

      if (removedIds.length > 0) {
        const liveUsage = await ExamQuestion.findOne({
          where: { questionId: id },
          include: [
            { model: Exam, as: "exam", attributes: ["title"], where: { state: ["PUBLISHED", "CLOSED"] } },
          ],
          transaction: t,
        });

        if (liveUsage) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            message: `Cannot remove options because this question is used in a published exam (${liveUsage.exam.title}). You can still edit their text.`,
          });
        }

        await Option.destroy({ where: { id: removedIds }, transaction: t });
      }

      for (const [index, opt] of options.entries()) {
        const values = { text: opt.text, isCorrect: Boolean(opt.isCorrect), order: index + 1 };

        if (matched[index]) {
          await matched[index].update(values, { transaction: t });
        } else {
          await Option.create({ ...values, questionId: id }, { transaction: t });
        }
      }
    }

    // 3. Numerical update
    if (question.questionType === "NUMERICAL" && (numericalAnswer !== undefined || tolerance !== undefined)) {
      const isNumber = (value) => value !== null && value !== "" && Number.isFinite(Number(value));

      if (
        (numericalAnswer !== undefined && !isNumber(numericalAnswer)) ||
        (tolerance !== undefined && !(isNumber(tolerance) && Number(tolerance) >= 0))
      ) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: "Numerical answer must be a number and tolerance must be zero or more",
        });
      }

      const current = await NumericalAnswer.findOne({ where: { questionId: id }, transaction: t });

      if (current) {
        await current.update(
          {
            ...(numericalAnswer !== undefined && { value: numericalAnswer }),
            ...(tolerance !== undefined && { tolerance }),
          },
          { transaction: t }
        );
      } else if (numericalAnswer !== undefined) {
        await NumericalAnswer.create(
          { questionId: id, value: numericalAnswer, tolerance: tolerance ?? 0 },
          { transaction: t }
        );
      }
    }

    const examLinks = await ExamQuestion.findAll({
      where: { questionId: id },
      attributes: ["examId"],
      transaction: t,
    });

    await t.commit();

    // Exam papers are cached; without this students keep getting the old wording
    if (examLinks.length > 0) {
      await invalidateExamCache(examLinks.map(link => link.examId));
    }

    return res.status(200).json({
      success: true,
      message: "Question updated successfully",
    });
  } catch (error) {
    if (!t.finished) await t.rollback();
    console.error("Error updating question:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error: Failed to update question",
    });
  }
};

// Delete a question by ID
export const deleteQuestion = async (req, res) => {
  try {
    const question = await Question.findByPk(req.params.id);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    // Prevent deleting questions that belong to published/closed exams or have student answers
    const nonDraftUsage = await ExamQuestion.findOne({
      where: { questionId: question.id },
      include: [
        {
          model: Exam,
          as: "exam",
          attributes: ["id", "title", "state"],
          where: { state: ["PUBLISHED", "CLOSED"] },
        },
      ],
    });

    if (nonDraftUsage) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete question because it is used in a ${nonDraftUsage.exam.state} exam (${nonDraftUsage.exam.title}).`,
      });
    }

    const answerCount = await StudentAnswer.count({
      where: { questionId: question.id },
    });

    if (answerCount > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete question because student answers exist for it.",
      });
    }

    await question.destroy(); // cascades to options, numerical answer & draft exam links

    return res.status(204).send();
  } catch (error) {
    console.error("Error deleting question:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error: Failed to delete question",
    });
  }
};