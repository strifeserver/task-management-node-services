const cronManagerService = require('../services/cronManagerService');
const notificationService = require('../services/notificationService');
const logger = require('../utils/logger');

const listJobs = (req, res) => {
    const jobs = cronManagerService.getJobs();
    return res.json({ status: 'success', result: jobs });
};

const runJob = async (req, res) => {
    const { name, mode } = req.body; // mode: 'sync' | 'async'
    if (!name) return res.status(400).json({ status: 'error', message: 'Job name is required.' });

    if (req.user.role !== 'admin') {
        return res.status(403).json({ status: 'error', message: 'Only admins can manually trigger cron jobs.' });
    }

    const dispatchMode = (mode || 'sync').toLowerCase();

    if (dispatchMode === 'async') {
        // Fire-and-forget — return immediately, run in background
        res.json({ status: 'success', message: `Job '${name}' queued for background execution.`, mode: 'async' });
        cronManagerService.runJob(name).catch(err => {
            logger.error(`[CronManager] Async job '${name}' failed:`, err.message);
        });
        return;
    }

    // Sync — wait for completion
    try {
        await cronManagerService.runJob(name);
        return res.json({ status: 'success', message: `Job '${name}' executed successfully.`, mode: 'sync' });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: err.message });
    }
};

const getLog = (req, res) => {
    const { name } = req.query;
    const log = cronManagerService.getExecutionLog(name || null);
    return res.json({ status: 'success', result: log });
};

/**
 * Dry-run preview: returns the list of recipients that would receive an email
 * for the given job, without actually sending anything.
 */
const previewJob = async (req, res) => {
    const { jobName } = req.params;

    if (req.user.role !== 'admin') {
        return res.status(403).json({ status: 'error', message: 'Only admins can preview cron jobs.' });
    }

    const previewMap = {
        'daily-digest': notificationService.previewDailyDigest,
        'deadline-reminders': notificationService.previewDeadlineReminders,
    };

    const previewFn = previewMap[jobName];
    if (!previewFn) {
        return res.status(404).json({ status: 'error', message: `No preview available for job '${jobName}'.` });
    }

    try {
        const recipients = await previewFn();
        return res.json({ status: 'success', result: { jobName, recipients } });
    } catch (err) {
        logger.error(`[CronManager] Preview failed for '${jobName}':`, err.message);
        return res.status(500).json({ status: 'error', message: err.message });
    }
};

const getSchedules = (req, res) => {
    const { jobName } = req.params;
    const schedules = cronManagerService.getCustomSchedules(jobName);
    return res.json({ status: 'success', result: schedules });
};

const addSchedule = (req, res) => {
    const { jobName, scheduledAt } = req.body;
    if (req.user.role !== 'admin') {
        return res.status(403).json({ status: 'error', message: 'Only admins can schedule cron jobs.' });
    }
    
    try {
        const schedule = cronManagerService.addCustomSchedule(jobName, scheduledAt);
        return res.json({ status: 'success', message: 'Scheduled successfully.', result: schedule });
    } catch (err) {
        return res.status(400).json({ status: 'error', message: err.message });
    }
};

const removeSchedule = (req, res) => {
    const { id } = req.params;
    if (req.user.role !== 'admin') {
        return res.status(403).json({ status: 'error', message: 'Only admins can remove scheduled cron jobs.' });
    }

    const success = cronManagerService.removeCustomSchedule(id);
    if (!success) {
        return res.status(404).json({ status: 'error', message: 'Schedule not found.' });
    }
    return res.json({ status: 'success', message: 'Schedule removed.' });
};

module.exports = { 
    listJobs, runJob, getLog, previewJob,
    getSchedules, addSchedule, removeSchedule
};

