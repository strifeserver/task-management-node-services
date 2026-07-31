require('dotenv').config();
const app = require('./app');
const logger = require('./src/utils/logger');

const PORT = process.env.PORT || 3000;

// Start cron jobs
require('./src/jobs/cronJobs');

const http = require('http');
const { Server } = require('socket.io');

const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: '*' }
});

app.set('io', io); // make io available to routes

io.on('connection', (socket) => {
    logger.info(`[Socket] Client connected: ${socket.id}`);
    
    socket.on('join_team', (teamId) => {
        const room = `team_${teamId}`;
        socket.join(room);
        logger.info(`[Socket] ${socket.id} joined ${room}`);
    });

    // Join a task-specific room for real-time comment updates
    socket.on('join_task', (taskId) => {
        const room = `task_${taskId}`;
        socket.join(room);
        logger.info(`[Socket] ${socket.id} joined ${room}`);
    });

    socket.on('disconnect', () => {
        logger.info(`[Socket] Client disconnected: ${socket.id}`);
    });
});

server.listen(PORT, () => {
    logger.info(`[Server] task-management-node-services running on port ${PORT}`);
});

// Graceful shutdown
const shutdown = () => {
    logger.info('[Server] Gracefully shutting down...');
    server.close(() => {
        logger.info('[Server] Closed. Goodbye.');
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
