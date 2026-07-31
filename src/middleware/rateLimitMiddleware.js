const rateLimit = require('express-rate-limit');

const defaultLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 'error', message: 'Too many requests, please try again later.' }
});

const notificationLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 20,
    message: { status: 'error', message: 'Notification rate limit exceeded.' }
});

module.exports = { defaultLimiter, notificationLimiter };
