const os = require('os');

const health = (req, res) => {
    const uptime = process.uptime();
    const memUsage = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();

    return res.json({
        status: 'success',
        result: {
            service: 'task-management-node-services',
            status: 'healthy',
            uptime_seconds: Math.floor(uptime),
            uptime_human: formatUptime(uptime),
            memory: {
                heap_used_mb: (memUsage.heapUsed / 1024 / 1024).toFixed(2),
                heap_total_mb: (memUsage.heapTotal / 1024 / 1024).toFixed(2),
                rss_mb: (memUsage.rss / 1024 / 1024).toFixed(2),
                system_free_mb: (freeMem / 1024 / 1024).toFixed(2),
                system_total_mb: (totalMem / 1024 / 1024).toFixed(2)
            },
            cpu_count: os.cpus().length,
            node_version: process.version,
            timestamp: new Date().toISOString()
        }
    });
};

function formatUptime(seconds) {
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${d}d ${h}h ${m}m ${s}s`;
}

module.exports = { health };
