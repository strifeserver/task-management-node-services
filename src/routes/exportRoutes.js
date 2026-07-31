const router = require('express').Router();
const exportController = require('../controllers/exportController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/tasks', authMiddleware, exportController.exportTasks);

module.exports = router;
