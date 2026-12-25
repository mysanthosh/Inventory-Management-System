const express = require('express');
const router = express.Router();
const {
  getInventoryList,
  receiveStock,
  deductStock,
  getTransactions,
  getWasteAnalytics,
  getDashboardStats,
} = require('../controllers/stockController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/dashboard-stats', authorize(['Admin', 'Editor', 'Viewer']), getDashboardStats);
router.get('/inventory', authorize(['Admin', 'Editor', 'Viewer']), getInventoryList);
router.get('/transactions', authorize(['Admin', 'Editor', 'Viewer']), getTransactions);
router.get('/waste-analytics', authorize(['Admin', 'Editor', 'Viewer']), getWasteAnalytics);
router.post('/receive', authorize(['Admin', 'Editor']), receiveStock);
router.post('/deduct', authorize(['Admin', 'Editor']), deductStock);

module.exports = router;
