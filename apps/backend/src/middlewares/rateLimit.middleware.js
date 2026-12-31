import rateLimit from "express-rate-limit";

export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many login attempts. Try again later.",
    },
});

export const forgotPasswordLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    message: {
        message: "Too many password reset requests. Try again later.",
    },
});

export const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: {
        message: "Too many OTP attempts. Try again later.",
    },
});

export const refreshTokenLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: {
        message: "Too many token refresh requests.",
    },
});

// Key authenticated exam limiters by userId so students on shared campus Wi-Fi aren't blocked together
const examKey = (req) => req.user?.userId || req.ip;

export const examActionLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: examKey,
    validate: { xForwardedForHeader: false, default: true, keyGeneratorIpFallback: false },
    message: {
        message: "Too many exam requests. Please wait a moment and try again.",
    },
});

export const examSaveLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 90,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: examKey,
    validate: { xForwardedForHeader: false, default: true, keyGeneratorIpFallback: false },
    message: {
        message: "Too many save requests. Please slow down.",
    },
});

export const examViolationLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: examKey,
    validate: { xForwardedForHeader: false, default: true, keyGeneratorIpFallback: false },
    message: {
        message: "Too many violation log requests.",
    },
});