require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { defaultLimiter } = require('./src/middleware/rateLimitMiddleware');

const notificationRoutes = require('./src/routes/notificationRoutes');
const exportRoutes = require('./src/routes/exportRoutes');
const monitoringRoutes = require('./src/routes/monitoringRoutes');
const cronManagerRoutes = require('./src/routes/cronManagerRoutes');
const broadcastRoutes = require('./src/routes/broadcastRoutes');

const app = express();

// Security & request parsing
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined'));

// Global rate limiter
app.use(defaultLimiter);

// Routes
app.use('/api/notifications', notificationRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/system', monitoringRoutes);
app.use('/api/system/cron', cronManagerRoutes);
app.use('/api/broadcast', broadcastRoutes);

// Health check (no auth required)
app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'task-management-node-services', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ status: 'error', message: `Route not found: ${req.method} ${req.path}` });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('[ERROR]', err.message);
    res.status(500).json({ status: 'error', message: 'Internal server error.' });
});

module.exports = app;
