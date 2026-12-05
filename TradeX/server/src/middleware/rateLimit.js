import rateLimit from 'express-rate-limit';

const message = { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests, please slow down.' } };

export const apiLimiter = rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: true, legacyHeaders: false, message });
// Stricter limit for login / OTP / password reset to slow down brute force.
export const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, message });
