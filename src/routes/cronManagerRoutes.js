const router = require('express').Router();
const cronManagerController = require('../controllers/cronManagerController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/jobs', authMiddleware, cronManagerController.listJobs);
router.get('/preview/:jobName', authMiddleware, cronManagerController.previewJob);
router.post('/run', authMiddleware, cronManagerController.runJob);
router.get('/log', authMiddleware, cronManagerController.getLog);

// Scheduled Runs Routes
router.get('/schedules/:jobName', authMiddleware, cronManagerController.getSchedules);
router.post('/schedules', authMiddleware, cronManagerController.addSchedule);
router.delete('/schedules/:id', authMiddleware, cronManagerController.removeSchedule);

module.exports = router;

