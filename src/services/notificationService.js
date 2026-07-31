const mailer = require('../utils/mailer');
const { callLaravelApi, callInternalApi } = require('./baseService');
const logger = require('../utils/logger');

/**
 * Send an email via nodemailer and log the result to the Laravel email_outbox.
 * @param {object} opts  - { to, subject, html, source }
 * source is a label stored in remarks (e.g. 'cron:deadline-reminders')
 */
async function sendAndLog({ to, subject, html, source = 'cron' }) {
    let status = 'sent';
    let rawResponse = '';
    let remarks = source;

    try {
        const info = await mailer.sendMail({
            from: process.env.MAIL_FROM || 'noreply@taskmanager.com',
            to,
            subject,
            html
        });
        rawResponse = info?.messageId || 'Email accepted by transport.';
        logger.info(`[Mail] Sent to ${to} | ${subject}`);
    } catch (err) {
        status = 'failed';
        rawResponse = err.message;
        logger.error(`[Mail] Failed to send to ${to}:`, err.message);
    }

    // Write outbox record to Laravel — fire-and-forget, don't block sending
    callInternalApi('post', '/outbox', {
        send_to: to,
        subject,
        content: html,
        raw_content: JSON.stringify({ source }),
        status,
        remarks,
        raw_response: rawResponse
    }).catch(err => {
        logger.error('[Mail] Failed to write outbox record:', err.message);
    });
}

/**
 * Queue a notification job — returns immediately, processes in background.
 */
function queueJob(payload) {
    // Process asynchronously without awaiting
    processNotification(payload).catch(err => {
        logger.error('[Notification] Background processing failed:', err.message);
    });
    return { queued: true };
}

async function processNotification(payload) {
    const { task_id, user_id, event_type, details } = payload;

    try {
        // Fetch user info from Laravel
        const userRes = await callLaravelApi('get', `/users/${user_id}`);
        const user = userRes?.result;

        if (!user || !user.email) {
            logger.warn(`[Notification] User ${user_id} not found or has no email.`);
            return;
        }

        let subject, html;

        if (event_type === 'assigned') {
            subject = `New Task Assigned: ${details.title || ''}`;
            html = `<p>Hello ${user.name},</p><p>You have been assigned a new task: <strong>${details.title}</strong>.</p>`;
        } else if (event_type === 'status_changed') {
            subject = `Task Status Changed: ${details.title || ''}`;
            html = `<p>Hello ${user.name},</p><p>Task <strong>${details.title}</strong> changed from <em>${details.old_status}</em> to <em>${details.new_status}</em>.</p>`;
        } else {
            subject = `Task Update Notification`;
            html = `<p>Hello ${user.name},</p><p>There has been an update on your task.</p>`;
        }

        await sendAndLog({ to: user.email, subject, html, source: `notification:${event_type}` });

        logger.info(`[Notification] Email sent to ${user.email} for event: ${event_type}`);
    } catch (err) {
        logger.error(`[Notification] Failed for user ${user_id}:`, err.message);
    }
}


function wrapInStyledShell(subject, content, identifier) {
    return `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
body{font-family:Arial,sans-serif;background:#f4f4f4;margin:0;padding:0}
.wrap{max-width:600px;margin:40px auto;background:#fff;border-radius:8px;padding:32px;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.badge{display:inline-block;background:#6366f1;color:#fff;font-size:11px;padding:3px 10px;border-radius:20px;margin-bottom:16px}
h2{color:#1e1e2e;margin-bottom:8px} .footer{font-size:11px;color:#999;margin-top:24px;border-top:1px solid #eee;padding-top:12px}
</style></head><body><div class="wrap">
<span class="badge">SYSTEM EMAIL — ${identifier}</span>
<h2>${subject}</h2>
${content}
<div class="footer">This is a system email sent from Task Management. Template: <strong>${identifier}</strong></div>
</div></body></html>`;
}

function renderTemplate(template, placeholders, defaultSubject, defaultContent) {
    let subject = template ? template.subject : defaultSubject;
    let content = template ? template.content : defaultContent;
    
    for (const [key, val] of Object.entries(placeholders)) {
        const regex = new RegExp(`{{${key}}}`, 'g');
        subject = subject.replace(regex, val);
        content = content.replace(regex, val);
    }
    return { subject, content };
}

async function sendDailyDigest() {
    logger.info('[CRON] Sending daily digest...');
    try {
        const templatesRes = await callInternalApi('get', '/email-templates');
        const templates = templatesRes?.result?.data || [];
        const template = templates.find(t => t.identifier === 'daily_digest');
        if (!template) {
            logger.warn('[CRON] Daily digest template not found.');
            return;
        }

        let page = 1;
        let lastPage = 1;
        let usersProcessed = 0;

        do {
            const res = await callInternalApi('get', '/users-with-pending-tasks', { page, per_page: 50 });
            const data = res?.result;
            if (!data || !data.data) break;

            lastPage = data.last_page || 1;
            const users = data.data;

            for (const user of users) {
                const tasks = user.tasks || [];
                if (tasks.length === 0) continue;

                const taskListHtml = `<ul>` + tasks.map(t => `<li>${t.title} — Due: ${t.due_date || 'N/A'} — Priority: ${t.priority}</li>`).join('') + `</ul>`;
                
                const rendered = renderTemplate(template, {
                    user_name: user.name,
                    tasks_list: taskListHtml
                }, '📋 Daily Digest: Your Pending Tasks for Today', `<p>Hello ${user.name},</p><p>Here is a summary of your pending tasks:</p>${taskListHtml}`);

                const html = wrapInStyledShell(rendered.subject, rendered.content, 'daily_digest');

                await sendAndLog({
                    to: user.email,
                    subject: rendered.subject,
                    html,
                    source: 'cron:daily-digest'
                });
                usersProcessed++;
            }
            
            // Allow garbage collection and prevent event loop blocking
            await new Promise(resolve => setImmediate(resolve));
            page++;
        } while (page <= lastPage);

        logger.info(`[CRON] Daily digest sent to ${usersProcessed} users.`);
    } catch (err) {
        logger.error('[CRON] Daily digest failed:', err.message);
    }
}

async function sendDeadlineReminders() {
    logger.info('[CRON] Sending deadline reminders...');
    try {
        const [tasksRes, templatesRes] = await Promise.all([
            callInternalApi('get', '/tasks'),
            callInternalApi('get', '/email-templates')
        ]);
        const templates = templatesRes?.result?.data || [];
        const template = templates.find(t => t.identifier === 'deadline_reminder');

        const tasks = (tasksRes?.result?.data || []).filter(t => {
            if (!t.due_date || t.status === 'completed' || t.status === 'cancelled') return false;
            const dueDate = new Date(t.due_date);
            const now = new Date();
            const diffHours = (dueDate - now) / (1000 * 60 * 60);
            return diffHours > 0 && diffHours <= 24;
        });

        for (const task of tasks) {
            const user = task.assignee;
            if (!user || !user.email) continue;

            const rendered = renderTemplate(template, {
                user_name: user.name,
                title: task.title,
                due_date: task.due_date,
                priority: task.priority
            }, `⚠️ Deadline Reminder: ${task.title} is due soon`, `<p>Hello ${user.name},</p><p>This is a reminder that the task <strong>${task.title}</strong> is due soon.</p>`);

            const html = wrapInStyledShell(rendered.subject, rendered.content, 'deadline_reminder');

            await sendAndLog({
                to: user.email,
                subject: rendered.subject,
                html,
                source: 'cron:deadline-reminders'
            });
        }
        logger.info(`[CRON] Deadline reminders sent for ${tasks.length} tasks.`);
    } catch (err) {
        logger.error('[CRON] Deadline reminders failed:', err.message);
    }
}

/**
 * DRY-RUN: Returns the list of recipients + email previews for daily-digest
 * without sending any actual emails.
 */
async function previewDailyDigest() {
    const templatesRes = await callInternalApi('get', '/email-templates');
    const templates = templatesRes?.result?.data || [];
    const template = templates.find(t => t.identifier === 'daily_digest');

    const recipients = [];
    let page = 1;
    let lastPage = 1;

    do {
        const res = await callInternalApi('get', '/users-with-pending-tasks', { page, per_page: 50 });
        const data = res?.result;
        if (!data || !data.data) break;

        lastPage = data.last_page || 1;
        const users = data.data;

        for (const user of users) {
            const tasks = user.tasks || [];
            if (tasks.length === 0) continue;

            const taskListHtml = `<ul>` + tasks.map(t => `<li>${t.title} — Due: ${t.due_date || 'N/A'} — Priority: ${t.priority}</li>`).join('') + `</ul>`;
            
            const rendered = renderTemplate(template, {
                user_name: user.name,
                tasks_list: taskListHtml
            }, '📋 Daily Digest: Your Pending Tasks for Today', `<p>Hello ${user.name},</p><p>Here is a summary of your pending tasks:</p>${taskListHtml}`);

            const html = wrapInStyledShell(rendered.subject, rendered.content, 'daily_digest');

            recipients.push({
                name: user.name,
                email: user.email,
                subject: rendered.subject,
                bodyPreview: `${tasks.length} pending task(s) in digest`,
                html
            });
        }
        page++;
    } while (page <= lastPage);

    return recipients;
}

/**
 * DRY-RUN: Returns the list of recipients + email previews for deadline-reminders
 * without sending any actual emails.
 */
async function previewDeadlineReminders() {
    const [tasksRes, templatesRes] = await Promise.all([
        callInternalApi('get', '/tasks'),
        callInternalApi('get', '/email-templates')
    ]);
    const templates = templatesRes?.result?.data || [];
    const template = templates.find(t => t.identifier === 'deadline_reminder');

    const tasks = (tasksRes?.result?.data || []).filter(t => {
        if (!t.due_date || t.status === 'completed' || t.status === 'cancelled') return false;
        const dueDate = new Date(t.due_date);
        const now = new Date();
        const diffHours = (dueDate - now) / (1000 * 60 * 60);
        return diffHours > 0 && diffHours <= 24;
    });

    const recipients = [];

    for (const task of tasks) {
        const user = task.assignee;
        if (!user || !user.email) continue;

        const hoursLeft = ((new Date(task.due_date) - new Date()) / (1000 * 60 * 60)).toFixed(1);

        const rendered = renderTemplate(template, {
            user_name: user.name,
            title: task.title,
            due_date: task.due_date,
            priority: task.priority
        }, `⚠️ Deadline Reminder: ${task.title} is due soon`, `<p>Hello ${user.name},</p><p>This is a reminder that the task <strong>${task.title}</strong> is due soon.</p>`);

        const html = wrapInStyledShell(rendered.subject, rendered.content, 'deadline_reminder');

        recipients.push({
            name: user.name,
            email: user.email,
            subject: rendered.subject,
            bodyPreview: `Task "${task.title}" due in ~${hoursLeft}h`,
            html
        });
    }

    return recipients;
}

module.exports = { queueJob, sendDailyDigest, sendDeadlineReminders, previewDailyDigest, previewDeadlineReminders };
