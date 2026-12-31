import cron from "node-cron";
import { Exam, ExamAttempt } from "../modules/association/index.js";
import { getHardEndTime } from "../utils/examTime.util.js";
import { calculateExamScore } from "../services/examScore.service.js";
import { addScoreCalculationJob, isScoreQueueInitialized } from "../services/scoreCalculationQueue.service.js";

let cronJob = null;
let isRunning = false;

/**
 * Initialize the auto-submit cron job
 */
export const initializeAutoSubmitCron = () => {
  if (cronJob) {
    return cronJob;
  }

  // Cron job to auto-submit overdue exam attempts every minute
  cronJob = cron.schedule("*/1 * * * *", async () => {
    if (isRunning) return;
    isRunning = true;

    try {
      const attempts = await ExamAttempt.findAll({
        where: { status: "IN_PROGRESS" },
        include: Exam,
      });

      const now = new Date();

      for (const attempt of attempts) {
        const hardEnd = getHardEndTime(attempt.Exam, attempt);

        if (now > hardEnd) {
          // Atomically transition only if still IN_PROGRESS (avoids overwriting manual submit)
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

          if (updatedCount === 0) continue;

          // Enqueue score calculation via BullMQ (with direct fallback)
          try {
            if (isScoreQueueInitialized()) {
              await addScoreCalculationJob(attempt.id);
            } else {
              await calculateExamScore(attempt.examId, attempt.userId);
            }
          } catch (error) {
            console.error(
              `Failed to queue score for attempt ${attempt.id}, falling back:`,
              error.message
            );
            try {
              await calculateExamScore(attempt.examId, attempt.userId);
            } catch (fallbackError) {
              console.error(
                `Fallback score calculation failed for attempt ${attempt.id}:`,
                fallbackError.message
              );
            }
          }
        }
      }
    } catch (error) {
      console.error("Auto-submit cron error:", error.message);
    } finally {
      isRunning = false;
    }
  }, {
    scheduled: false // Don't start automatically
  });
  return cronJob;
};

/**
 * Start the auto-submit cron job
 */
export const startAutoSubmitCron = () => {
  if (!cronJob) {
    initializeAutoSubmitCron();
  }

  if (cronJob && !cronJob.running) {
    cronJob.start();
  }
};

/**
 * Stop the auto-submit cron job
 */
export const stopAutoSubmitCron = () => {
  if (cronJob) {
    cronJob.stop();
  }
};

/**
 * Destroy the cron job completely
 */
export const destroyAutoSubmitCron = () => {
  if (cronJob) {
    cronJob.stop();
    cronJob = null;
  }
};