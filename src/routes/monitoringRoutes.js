const router = require('express').Router();
const monitoringController = require('../controllers/monitoringController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/health', monitoringController.health);
router.get('/monitoring', authMiddleware, monitoringController.health);

module.exports = router;
