const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');

// POST /api/broadcast/task-event
router.post('/task-event', (req, res) => {
    const { event, team_id, task } = req.body;
    
    if (!event || !team_id || !task) {
        return res.status(400).json({ status: 'error', message: 'Missing event, team_id, or task data' });
    }

    const io = req.app.get('io');
    if (!io) {
        return res.status(500).json({ status: 'error', message: 'Socket.io not initialized' });
    }

    const room = `team_${team_id}`;
    io.to(room).emit(event, task);
    
    logger.info(`[Broadcast] Emitted ${event} to ${room} for task ID ${task.id}`);
    
    res.json({ status: 'success', message: 'Event broadcasted' });
});

// POST /api/broadcast/comment-event
// Emits a comment event to all clients watching a specific task room (task_{id})
router.post('/comment-event', (req, res) => {
    const { event, task_id, data } = req.body;

    if (!event || !task_id || !data) {
        return res.status(400).json({ status: 'error', message: 'Missing event, task_id, or data' });
    }

    const io = req.app.get('io');
    if (!io) {
        return res.status(500).json({ status: 'error', message: 'Socket.io not initialized' });
    }

    const room = `task_${task_id}`;
    io.to(room).emit(event, data);

    logger.info(`[Broadcast] Emitted ${event} to ${room}`);

    res.json({ status: 'success', message: 'Comment event broadcasted' });
});

module.exports = router;

