import { Queue, Worker } from "bullmq";
import { getBullMQConnectionOptions, isRedisInitialized, LOW_USAGE_WORKER_OPTIONS } from "../config/redis.js";
import { calculateExamScore } from "./examScore.service.js";
import { ExamAttempt } from "../modules/association/index.js";

let scoreQueue = null;
let scoreWorker = null;
let isInitialized = false;

/**
 * Initialize the score calculation queue and worker
 */
export const initializeScoreQueue = async () => {
    if (isInitialized) {
        return { scoreQueue, scoreWorker };
    }

    if (!isRedisInitialized()) {
        throw new Error("Redis must be initialized before score calculation queue");
    }

    try {
        const connection = getBullMQConnectionOptions();

        // Create queue
        scoreQueue = new Queue("score-calculation", {
            connection,
        });

        // Create worker to process score calculation jobs
        scoreWorker = new Worker(
            "score-calculation",
            async (job) => {
                try {
                    const { attemptId } = job.data;

                    const attempt = await ExamAttempt.findByPk(attemptId);

                    if (!attempt) {
                        throw new Error(`Attempt ${attemptId} not found`);
                    }

                    // Skip if already calculated
                    if (attempt.score !== null) {
                        return {
                            success: true,
                            attemptId,
                            score: attempt.score,
                            alreadyCalculated: true,
                        };
                    }

                    // calculateExamScore manages its own transaction and expects (examId, userId)
                    const result = await calculateExamScore(attempt.examId, attempt.userId);

                    // calculateExamScore reports failures instead of throwing; throw so BullMQ retries
                    if (!result.success && result.error === "SERVER_ERROR") {
                        throw new Error(result.details || result.message);
                    }

                    return {
                        success: result.success,
                        attemptId,
                        score: result.data?.score ?? null,
                        alreadyCalculated: Boolean(result.alreadyCalculated),
                    };
                } catch (error) {
                    console.error(`Score calculation job failed for attempt ${job.data.attemptId}:`, error.message);
                    throw error;
                }
            },
            {
                connection,
                ...LOW_USAGE_WORKER_OPTIONS,
                concurrency: 3, // Process up to 3 score calculations concurrently
            }
        );

        isInitialized = true;
        return { scoreQueue, scoreWorker };
    } catch (error) {
        console.error("Failed to initialize score calculation queue:", error.message);
        throw error;
    }
};

/**
 * Check if score queue is initialized
 */
export const isScoreQueueInitialized = () => isInitialized;

/**
 * Get the score calculation queue instance
 */
export const getScoreQueue = () => {
    if (!scoreQueue) {
        throw new Error("Score queue not initialized. Call initializeScoreQueue first.");
    }
    return scoreQueue;
};

/**
 * Add score calculation job to queue
 * @param {string} attemptId - ExamAttempt ID
 * @param {Object} options - Job options (priority, delay, etc.)
 * @returns {Promise<Job>} - BullMQ job instance
 */
export const addScoreCalculationJob = async (attemptId, options = {}) => {
    try {
        const queue = getScoreQueue();

        const job = await queue.add(
            "calculate-score",
            { attemptId },
            {
                priority: options.priority || 1,
                delay: options.delay || 0,
                attempts: 3, // Retry transient failures
                backoff: {
                    type: "exponential",
                    delay: 1000, // Start with 1 second
                },
                removeOnComplete: {
                    age: 3600, // Keep completed jobs for 1 hour
                    count: 1000, // Keep last 1000 completed jobs
                },
                removeOnFail: false, // Keep failed jobs for debugging
                ...options,
            }
        );


        return job;
    } catch (error) {
        console.error(`Failed to add score calculation job for attempt ${attemptId}:`, error.message);
        throw error;
    }
};

/**
 * Close queue and worker connections
 */
export const closeScoreQueue = async () => {
    try {
        if (scoreWorker) {
            await scoreWorker.close();
            scoreWorker = null;
        }
        if (scoreQueue) {
            await scoreQueue.close();
            scoreQueue = null;
        }
        isInitialized = false;
    } catch (error) {
        console.error("Error closing score calculation queue:", error.message);
        throw error;
    }
};
