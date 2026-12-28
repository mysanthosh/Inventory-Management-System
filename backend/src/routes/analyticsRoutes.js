const express = require('express');
const router = express.Router();
const { getAnalyticsOverview } = require('../controllers/analyticsController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/overview', authorize(['Admin', 'Editor', 'Viewer']), getAnalyticsOverview);

module.exports = router;
