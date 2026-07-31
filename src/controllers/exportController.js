const exportService = require('../services/exportService');
const { handleError } = require('../services/baseService');
const logger = require('../utils/logger');

const exportTasks = async (req, res) => {
    const { team_id, format = 'csv', filters = {} } = req.body;

    if (!team_id) return res.status(400).json({ status: 'error', message: 'team_id is required.' });
    if (!['csv', 'json', 'xlsx'].includes(format)) {
        return res.status(400).json({ status: 'error', message: 'Format must be csv, json, or xlsx.' });
    }

    const token = req.headers.authorization?.split(' ')[1];
    logger.info(`[Export] Request by user ${req.user.id} for team ${team_id} in ${format} format.`);

    try {
        await exportService.exportTasks(res, team_id, format, filters, token);
    } catch (err) {
        return handleError(res, err, 'Export failed.');
    }
};

module.exports = { exportTasks };
