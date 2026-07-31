const cron = require('node-cron');
const logger = require('../utils/logger');
const notificationService = require('../services/notificationService');
const cronManagerService = require('../services/cronManagerService');
const { callInternalApi } = require('../services/baseService');

async function getCronDispatchMode() {
    try {
        const res = await callInternalApi('get', '/settings');
        return res?.result?.cron_dispatch_mailer || 'sync';
    } catch (err) {
        logger.warn('[CRON] Could not read cron_dispatch_mailer setting, defaulting to sync:', err.message);
        return 'sync';
    }
}

async function runWithMode(name, handler) {
    const mode = await getCronDispatchMode();
    logger.info(`[CRON] Running '${name}' in ${mode} mode`);
    if (mode === 'async') {
        // Fire-and-forget
        handler().catch(err => logger.error(`[CRON] Async '${name}' failed:`, err.message));
    } else {
        await handler();
    }
}

// Register jobs in the manager
cronManagerService.registerJob(
    'daily-digest',
    '0 8 * * *',
    'Sends daily task digest emails to all users at 8:00 AM',
    notificationService.sendDailyDigest
);

cronManagerService.registerJob(
    'deadline-reminders',
    '0 */2 * * *',
    'Sends task deadline reminders every 2 hours for tasks due within 24 hours',
    notificationService.sendDeadlineReminders
);

// Schedule: Daily Digest — 8:00 AM every day
cron.schedule('0 8 * * *', async () => {
    logger.info('[CRON] Daily Digest started');
    try {
        await runWithMode('daily-digest', notificationService.sendDailyDigest);
        logger.info('[CRON] Daily Digest completed');
    } catch (err) {
        logger.error('[CRON] Daily Digest failed:', err.message);
    }
});

// Schedule: Deadline Reminders — every 2 hours
cron.schedule('0 */2 * * *', async () => {
    logger.info('[CRON] Deadline Reminders started');
    try {
        await runWithMode('deadline-reminders', notificationService.sendDeadlineReminders);
        logger.info('[CRON] Deadline Reminders completed');
    } catch (err) {
        logger.error('[CRON] Deadline Reminders failed:', err.message);
    }
});

logger.info('[CRON] All scheduled jobs initialized.');
