const express = require('express');
const router = express.Router();
const { exportExcel, exportPdf, getS3Archives } = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/excel', authorize(['Admin', 'Editor', 'Viewer']), exportExcel);
router.get('/pdf', authorize(['Admin', 'Editor', 'Viewer']), exportPdf);
router.get('/s3-archives', authorize(['Admin', 'Editor', 'Viewer']), getS3Archives);

module.exports = router;
