const notificationService = require('../services/notificationService');
const logger = require('../utils/logger');

const send = (req, res) => {
    const { task_id, user_id, event_type, details } = req.body;

    if (!task_id || !user_id || !event_type) {
        return res.status(400).json({ status: 'error', message: 'task_id, user_id, and event_type are required.' });
    }

    // Queue and return 200 immediately — fire-and-forget
    const result = notificationService.queueJob({ task_id, user_id, event_type, details: details || {} });
    logger.info(`[Notification] Queued: user=${user_id} task=${task_id} event=${event_type}`);

    return res.status(200).json({ status: 'success', ...result });
};

module.exports = { send };
