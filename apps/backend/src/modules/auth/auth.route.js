import express from 'express';
import {
    signup,
    login,
    logout,
    verifyEmail,
    resendVerificationEmail,
    forgotPassword,
    resetPassword,
    changePassword,
} from './auth.controller.js';

import {
    requireAuth,
    requireEmailVerified,
} from '../../middlewares/auth.middleware.js';
import {
    loginLimiter,
    loginIpLimiter,
    emailIpLimiter,
    forgotPasswordLimiter,
    resetPasswordLimiter,
} from '../../middlewares/rateLimit.middleware.js';

const router = express.Router();

router.post('/signup', signup);
router.post('/login', loginIpLimiter, loginLimiter, login);
router.post('/logout', logout);

router.post('/verify-email/:token', verifyEmail);
router.post('/resend-verification', emailIpLimiter, forgotPasswordLimiter, resendVerificationEmail);

router.post('/forgot-password', emailIpLimiter, forgotPasswordLimiter, forgotPassword);
router.post('/reset-password', resetPasswordLimiter, resetPassword);

router.post(
    '/change-password',
    requireAuth,
    requireEmailVerified,
    changePassword
);

export default router;