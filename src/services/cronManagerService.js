const logger = require('../utils/logger');

// Job execution log (in-memory ring buffer, last 200 entries)
const executionLog = [];
const MAX_LOG_ENTRIES = 200;

// Registry: all registered cron jobs with metadata
const jobRegistry = new Map();

function registerJob(name, schedule, description, handler) {
    jobRegistry.set(name, {
        name,
        schedule,
        description,
        handler,
        lastRun: null,
        lastStatus: 'never',
        runCount: 0
    });
}

function getJobs() {
    return Array.from(jobRegistry.values()).map(j => ({
        name: j.name,
        schedule: j.schedule,
        description: j.description,
        lastRun: j.lastRun,
        lastStatus: j.lastStatus,
        runCount: j.runCount
    }));
}

async function runJob(name) {
    const job = jobRegistry.get(name);
    if (!job) {
        throw new Error(`Job '${name}' not found.`);
    }

    logger.info(`[CronManager] Manually triggering job: ${name}`);
    const start = new Date().toISOString();

    try {
        await job.handler();
        job.lastRun = start;
        job.lastStatus = 'success';
        job.runCount++;
        _logExecution(name, start, 'success');
        logger.info(`[CronManager] Job '${name}' completed successfully.`);
    } catch (err) {
        job.lastRun = start;
        job.lastStatus = 'failed';
        job.runCount++;
        _logExecution(name, start, 'failed', err.message);
        logger.error(`[CronManager] Job '${name}' failed:`, err.message);
        throw err;
    }
}

function _logExecution(name, timestamp, status, error = null) {
    executionLog.push({ name, timestamp, status, error });
    if (executionLog.length > MAX_LOG_ENTRIES) {
        executionLog.shift();
    }
}

function getExecutionLog(name = null) {
    if (name) return executionLog.filter(e => e.name === name);
    return [...executionLog].reverse();
}

// ---- CUSTOM SCHEDULED RUNS ----
let customSchedules = []; // { id, jobName, scheduledAt, createdAt }

function addCustomSchedule(jobName, scheduledAt) {
    if (!jobRegistry.has(jobName)) {
        throw new Error(`Job '${jobName}' not found.`);
    }
    const scheduleDate = new Date(scheduledAt);
    if (isNaN(scheduleDate.getTime()) || scheduleDate <= new Date()) {
        throw new Error('scheduledAt must be a valid future date.');
    }

    const id = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    const newSchedule = {
        id,
        jobName,
        scheduledAt: scheduleDate.toISOString(),
        createdAt: new Date().toISOString(),
    };
    customSchedules.push(newSchedule);
    return newSchedule;
}

function removeCustomSchedule(id) {
    const idx = customSchedules.findIndex(s => s.id === id);
    if (idx === -1) return false;
    customSchedules.splice(idx, 1);
    return true;
}

function getCustomSchedules(jobName) {
    return customSchedules
        .filter(s => s.jobName === jobName)
        .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
}

// Background Ticker to process custom schedules
setInterval(() => {
    if (customSchedules.length === 0) return;
    
    const now = new Date();
    // find schedules that are due (scheduledAt <= now)
    const dueSchedules = customSchedules.filter(s => new Date(s.scheduledAt) <= now);
    
    // remove them from the list immediately to avoid double firing
    customSchedules = customSchedules.filter(s => new Date(s.scheduledAt) > now);

    dueSchedules.forEach(schedule => {
        logger.info(`[CronManager] Triggering scheduled run for '${schedule.jobName}'`);
        runJob(schedule.jobName).catch(err => {
            logger.error(`[CronManager] Scheduled run '${schedule.jobName}' failed:`, err.message);
        });
    });
}, 10000); // Check every 10 seconds

module.exports = { 
    registerJob, getJobs, runJob, getExecutionLog,
    addCustomSchedule, removeCustomSchedule, getCustomSchedules 
};
