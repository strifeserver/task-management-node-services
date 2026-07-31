const router = require('express').Router();
const notificationController = require('../controllers/notificationController');
const authMiddleware = require('../middleware/authMiddleware');
const { notificationLimiter } = require('../middleware/rateLimitMiddleware');

router.post('/send', notificationLimiter, authMiddleware, notificationController.send);

module.exports = router;
