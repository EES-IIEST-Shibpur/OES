import rateLimit, { ipKeyGenerator } from "express-rate-limit";

// On Render, req.ip is an internal proxy address shared by every visitor. Cloudflare, which sits in
// front of Render, puts the visitor's real address in CF-Connecting-IP and overwrites any fake value.
const clientIp = (req) => ipKeyGenerator(req.headers["cf-connecting-ip"] || req.ip || "unknown");

// Limit each account separately, so students on the same campus Wi-Fi don't block each other
const accountKey = (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${clientIp(req)}|${email.slice(0, 254)}`;
};

export const loginLimiter = rateLimit({
    keyGenerator: accountKey,
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many login attempts. Try again later.",
    },
});

// Overall cap per address, against one machine trying many accounts. High enough for a full campus network.
export const loginIpLimiter = rateLimit({
    keyGenerator: clientIp,
    windowMs: 15 * 60 * 1000,
    max: 500,
    skipSuccessfulRequests: true,
    standardHeaders: false,
    legacyHeaders: false,
    message: {
        message: "Too many login attempts from this network. Try again later.",
    },
});

// Overall cap per address on requests that send an email to an account
export const emailIpLimiter = rateLimit({
    keyGenerator: clientIp,
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 100,
    legacyHeaders: false,
    message: {
        message: "Too many email requests from this network. Try again later.",
    },
});

export const contactLimiter = rateLimit({
    keyGenerator: clientIp,
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many messages. Try again later.",
    },
});

export const forgotPasswordLimiter = rateLimit({
    keyGenerator: accountKey,
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    message: {
        message: "Too many password reset requests. Try again later.",
    },
});

export const resetPasswordLimiter = rateLimit({
    keyGenerator: accountKey,
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: {
        message: "Too many OTP attempts. Try again later.",
    },
});

export const refreshTokenLimiter = rateLimit({
    keyGenerator: clientIp,
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: {
        message: "Too many token refresh requests.",
    },
});

// Key authenticated exam limiters by userId so students on shared campus Wi-Fi aren't blocked together
const examKey = (req) => req.user?.userId || clientIp(req);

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