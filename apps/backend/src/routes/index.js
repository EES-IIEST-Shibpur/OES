import { readFileSync } from 'node:fs';
import express from 'express';
import authRoutes from '../modules/auth/auth.route.js';
import profileRoutes from '../modules/profile/profile.route.js';
import questionRoutes from '../modules/question/question.route.js';
import questionDraftRoutes from '../modules/questionDraft/questionDraft.route.js';
import examRoutes from '../modules/exam/exam.route.js';
import examAttemptRoutes from '../modules/examAttempt/examAttempt.route.js';
import resultRoutes from '../modules/result/result.router.js';
import leaderboardRoutes from '../modules/leaderboard/leaderboard.route.js'
import uploadRoutes from './upload.route.js';
import { sendEmail } from '../services/email.service.js';
import { contactLimiter } from '../middlewares/rateLimit.middleware.js';

const router = express.Router();
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

router.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        version,
        timestamp: new Date().toISOString(),
        req_IPaddress: req.ip
    });
});

router.use("/auth", authRoutes);
router.use("/profile", profileRoutes);
router.use("/question", questionRoutes);
router.use("/question-drafts", questionDraftRoutes);
router.use("/exam", examRoutes);
router.use("/exam-attempt", examAttemptRoutes);
router.use("/result", resultRoutes);
router.use("/leaderboard", leaderboardRoutes)
router.use("/upload", uploadRoutes);

const escapeHtml = (str = "") =>
    String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

router.post("/contact", contactLimiter, async (req, res) => {
    try {
        const { name, email, subject, message } = req.body || {};

        if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
            return res.status(400).json({
                success: false,
                message: "All fields are required.",
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address.",
            });
        }

        const recipient = process.env.CONTACT_EMAIL || process.env.SMTP_USER;
        if (!recipient) {
            return res.status(503).json({
                success: false,
                message: "Contact email service is not configured.",
            });
        }

        await sendEmail({
            to: recipient,
            subject: `[AptiCrack Contact] ${subject.trim()}`,
            html: `
                <h3>New Contact Form Message</h3>
                <p><strong>Name:</strong> ${escapeHtml(name.trim())}</p>
                <p><strong>Email:</strong> ${escapeHtml(email.trim())}</p>
                <p><strong>Subject:</strong> ${escapeHtml(subject.trim())}</p>
                <p><strong>Message:</strong></p>
                <p style="white-space: pre-wrap;">${escapeHtml(message.trim())}</p>
            `,
        });

        return res.status(200).json({
            success: true,
            message: "Your message has been sent successfully.",
        });
    } catch (error) {
        console.error("Contact form error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to send message. Please try again later.",
        });
    }
});

export default router;