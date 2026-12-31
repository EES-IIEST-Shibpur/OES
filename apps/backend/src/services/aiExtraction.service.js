/**
 * AI Question Extraction Service
 * 
 * Handles integration with AI models for question extraction.
 * Uses Google Gemini for extraction, Tesseract.js for OCR.
 * 
 * SAFETY CRITICAL:
 * - AI output is UNTRUSTED and goes ONLY to draft tables
 * - Never writes to production question tables
 * - Admin confirmation is mandatory
 * 
 * Responsibilities:
 * - Call OCR using Tesseract.js (real implementation)
 * - Call Gemini API to extract questions (real implementation)
 * - Parse and structure AI response
 * - Calculate confidence scores
 */

import Tesseract from 'tesseract.js';

// ACTIVE AI SERVICE: Google Gemini (Free tier via Google AI Studio)
import {
    extractQuestionsWithGemini,
    extractQuestionsFromFileWithGemini,
    mapQuestionType,
    extractDomain,
    calculateOverallConfidence,
} from './llm/geminiExtractor.service.js';

// BACKUP AI SERVICES (Kept for reference)
// GitHub Models (Free via GitHub)
// import {
//     extractQuestionsWithGitHub,
//     mapQuestionType,
//     extractDomain,
//     calculateOverallConfidence,
// } from './llm/githubExtractor.service.js';
//
// ChatGPT (Paid)
// import {
//     extractQuestionsWithChatGPT,
//     mapQuestionType,
//     extractDomain,
//     calculateOverallConfidence,
// } from './llm/chatgptExtractor.service.js';

/**
 * Real AI Model using GitHub Models (Azure OpenAI)
 * 
 * IMPORTANT SAFETY NOTES:
 * - AI output is treated as UNTRUSTED data
 * - All extracted questions go to DRAFT tables only
 * - Admin must review and confirm before production creation
 * - Invalid/ambiguous output results in null fields for human review
 * 
 * @param {string} content - Extracted text from OCR or user input
 * @param {string} sourceType - TEXT | IMAGE | PDF | CSV
 * @param {object} context - Optional context (exam name, subject, etc.)
 * @returns {Promise<object>} Extracted questions in standard format
 */
export const callAIQuestionExtraction = async (content, sourceType, context = {}) => {

    try {
        // Call Gemini API to extract questions (FREE tier via Google AI Studio)
        const geminiResult = await extractQuestionsWithGemini(content, context);

        if (!geminiResult.success || !geminiResult.questions || geminiResult.questions.length === 0) {
            console.warn('[AI Extraction] Gemini returned no questions');
            return {
                success: true,
                questionsExtracted: 0,
                questions: [],
                usage: geminiResult.usage || null,
            };
        }

        // Transform Gemini output to OES format
        const transformedQuestions = geminiResult.questions.map((geminiQuestion) => {
            const oesQuestionType = mapQuestionType(geminiQuestion.questionType);
            const domain = context.subject || context.domain || geminiQuestion.domain || extractDomain(context, geminiQuestion.statement);
            const difficulty = ['EASY', 'MEDIUM', 'HARD'].includes(geminiQuestion.difficulty)
                ? geminiQuestion.difficulty
                : 'MEDIUM';
            const overallConfidence = calculateOverallConfidence(geminiQuestion.confidence);

            const options = (geminiQuestion.options || []).map((option) => ({
                text: option.text || '',
                isCorrect: false,
                confidence: geminiQuestion.confidence.options,
            }));

            return {
                statement: geminiQuestion.statement || '',
                questionType: oesQuestionType,
                domain: domain,
                difficulty: difficulty,
                confidence: overallConfidence,
                options: options,
            };
        });


        return {
            success: true,
            questionsExtracted: transformedQuestions.length,
            questions: transformedQuestions,
            usage: geminiResult.usage || null,
        };
    } catch (error) {
        console.error('[AI Extraction] ========== EXTRACTION FAILED ==========');
        console.error('[AI Extraction] Error:', error.message);
        console.error('[AI Extraction] ====================================');

        // Return error but don't crash - upstream will handle
        return {
            success: false,
            error: error.message,
            questionsExtracted: 0,
            questions: [],
        };
    }
};

/**
 * Extract questions directly from a PDF or Image buffer using Gemini multimodal
 */
export const callAIQuestionExtractionFromFile = async (fileBuffer, mimeType, sourceType, context = {}) => {
    try {
        const geminiResult = await extractQuestionsFromFileWithGemini(fileBuffer, mimeType, context);

        if (!geminiResult.success || !geminiResult.questions || geminiResult.questions.length === 0) {
            console.warn('[AI Extraction] Gemini returned no questions from file');
            return {
                success: true,
                questionsExtracted: 0,
                questions: [],
                usage: geminiResult.usage || null,
            };
        }

        const transformedQuestions = geminiResult.questions.map((geminiQuestion) => ({
            statement: geminiQuestion.statement || '',
            questionType: mapQuestionType(geminiQuestion.questionType),
            domain: context.subject || context.domain || geminiQuestion.domain || extractDomain(context, geminiQuestion.statement),
            difficulty: ['EASY', 'MEDIUM', 'HARD'].includes(geminiQuestion.difficulty)
                ? geminiQuestion.difficulty
                : 'MEDIUM',
            confidence: calculateOverallConfidence(geminiQuestion.confidence),
            options: (geminiQuestion.options || []).map((option) => ({
                text: option.text || '',
                isCorrect: false,
                confidence: geminiQuestion.confidence.options,
            })),
        }));

        return {
            success: true,
            questionsExtracted: transformedQuestions.length,
            questions: transformedQuestions,
            usage: geminiResult.usage || null,
        };
    } catch (error) {
        console.error('[AI File Extraction] Error:', error.message);
        return {
            success: false,
            error: error.message,
            questionsExtracted: 0,
            questions: [],
        };
    }
};

/**
 * OCR Service: Uses Tesseract.js to extract text from images/PDFs
 * 
 * Real implementation using Tesseract.js for text recognition
 */
export const performOCR = async (fileBuffer, fileType) => {
    try {

        // Convert buffer to format Tesseract can process
        const { data: { text, confidence } } = await Tesseract.recognize(
            fileBuffer,
            'eng', // Language code (English)
        );

        return {
            success: true,
            extractedText: text,
            confidence: confidence,
        };
    } catch (error) {
        console.error('[OCR] Tesseract error:', error);
        return {
            success: false,
            error: error.message,
            extractedText: '',
            confidence: 0,
        };
    }
};

/**
 * Validates AI-extracted question data before saving to draft
 */
export const validateExtractedQuestion = (question) => {
    const errors = [];

    if (!question.statement || question.statement.trim().length === 0) {
        errors.push("Question statement is empty");
    }

    if (!["SINGLE_CORRECT", "MULTIPLE_CORRECT", "NUMERICAL"].includes(question.questionType)) {
        errors.push("Invalid question type");
    }

    if (question.questionType !== "NUMERICAL" && (!question.options || question.options.length < 2)) {
        errors.push("Question must have at least 2 options");
    }

    // Option columns hold 255 characters; one longer option would fail the whole batch
    if (question.options?.some((option) => option.text?.length > 255)) {
        errors.push("Option text cannot exceed 255 characters");
    }

    // NOTE: We do NOT validate correct answers here
    // WHY: AI output has all isCorrect=false by design (safety rule)
    // Admin must manually mark correct answers during review
    // This validation is only for basic structure, not correctness

    return {
        isValid: errors.length === 0,
        errors,
    };
};
