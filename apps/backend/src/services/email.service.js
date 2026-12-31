import nodemailer from "nodemailer";
import { addEmailJob, isEmailQueueInitialized } from "./emailQueue.service.js";

const RESEND_API_URL = "https://api.resend.com/emails";
const EMAIL_TIMEOUT_MS = 10000;

let transporter = null;

/**
 * Resend sends over HTTPS, so it works on hosts that block SMTP ports (e.g. Render free).
 * It is used whenever RESEND_API_KEY is set; otherwise emails go through SMTP.
 */
const isResendEnabled = () => Boolean(process.env.RESEND_API_KEY);

const sendWithResend = async (message) => {
    const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(`Resend ${response.status}: ${body.message || response.statusText}`);
    }

    return { messageId: body.id };
};

/**
 * Initialize email transporter
 */
export const initializeEmailTransporter = () => {
    if (transporter) {
        return transporter;
    }

    const SMTP_PORT = Number(process.env.SMTP_PORT);
    const SMTP_SECURE = SMTP_PORT === 465;

    transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: SMTP_PORT,
        secure: SMTP_SECURE,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
        // Fail fast when the host blocks SMTP ports (nodemailer waits 2 minutes by default)
        connectionTimeout: EMAIL_TIMEOUT_MS,
        greetingTimeout: EMAIL_TIMEOUT_MS,
    });

    return transporter;
};

/**
 * Verify email transporter configuration.
 * Never throws: a mail outage must not take the whole API down.
 */
export const verifyEmailTransporter = async () => {
    if (isResendEnabled()) {
        if (!process.env.SMTP_FROM) {
            console.error("RESEND_API_KEY is set but SMTP_FROM is missing. Set it to an address on your verified Resend domain.");
            return false;
        }
        console.log("Email provider: Resend");
        return true;
    }

    try {
        const emailTransporter = initializeEmailTransporter();
        await emailTransporter.verify();
        return true;
    } catch (error) {
        console.error(
            `SMTP check failed (${process.env.SMTP_HOST}:${process.env.SMTP_PORT}): ${error.message}. Emails will not be sent until this is fixed.`
        );
        return false;
    }
};

/**
 * Send email directly (used by BullMQ worker)
 * Internal function - use sendEmailQueued for API endpoints
 */
export const sendEmail = async ({ to, subject, html }) => {
    try {
        const fromName = process.env.SMTP_FROM_NAME || "Electrical Engineers' Society";
        const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
        const message = { from: `"${fromName}" <${fromAddress}>`, to, subject, html };

        if (isResendEnabled()) {
            return await sendWithResend(message);
        }

        return await initializeEmailTransporter().sendMail(message);
    } catch (error) {
        console.error("Email sending failed:", {
            to,
            subject,
            error: error.message,
        });

        throw new Error("Failed to send email");
    }
};

/**
 * Queue email for sending (recommended for API endpoints)
 * Email will be processed asynchronously with automatic retries
 * Falls back to direct send if queue is not available
 */
export const sendEmailQueued = async ({ to, subject, html }, options = {}) => {
    // If email queue is not initialized, send directly
    if (!isEmailQueueInitialized()) {
        return await sendEmail({ to, subject, html });
    }

    try {
        const job = await addEmailJob(to, subject, html, options);
        return {
            queued: true,
            jobId: job.id,
            message: "Email queued for sending",
        };
    } catch (error) {
        console.error("Failed to queue email:", {
            to,
            subject,
            error: error.message,
        });

        // Fallback: Try to send directly if queue fails
        try {
            return await sendEmail({ to, subject, html });
        } catch (fallbackError) {
            throw new Error("Failed to send email (queued and direct send failed)");
        }
    }
};