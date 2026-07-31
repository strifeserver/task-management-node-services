const { callLaravelApi } = require('./baseService');
const { write } = require('fast-csv');
const XLSX = require('xlsx');
const logger = require('../utils/logger');

async function exportTasks(res, teamId, exportFormat, filters, token) {
    logger.info(`[Export] Starting export for team ${teamId} format=${exportFormat}`);

    const params = { team_id: teamId, paginate: false, per_page: 5000, ...filters };
    const apiRes = await callLaravelApi('get', `/teams/${teamId}/tasks`, params, token);
    const tasks = apiRes?.result?.data || [];

    const rows = tasks.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description || '',
        status: t.status,
        priority: t.priority,
        due_date: t.due_date || '',
        assigned_to: t.assigned_to || '',
        team_id: t.team_id || '',
        created_at: t.created_at
    }));

    if (exportFormat === 'json') {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="tasks_export_${Date.now()}.json"`);
        return res.json(rows);
    }

    if (exportFormat === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="tasks_export_${Date.now()}.csv"`);
        write(rows, { headers: true }).pipe(res);
        return;
    }

    if (exportFormat === 'xlsx') {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(rows);
        XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
        const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="tasks_export_${Date.now()}.xlsx"`);
        return res.send(buf);
    }

    throw new Error(`Unsupported format: ${exportFormat}`);
}

module.exports = { exportTasks };
