const express = require('express');
const router = express.Router();
const { getSuppliers, createSupplier, updateSupplier, deleteSupplier } = require('../controllers/supplierController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/', authorize(['Admin', 'Editor', 'Viewer']), getSuppliers);
router.post('/', authorize(['Admin', 'Editor']), createSupplier);
router.put('/:id', authorize(['Admin', 'Editor']), updateSupplier);
router.delete('/:id', authorize(['Admin', 'Editor']), deleteSupplier);

module.exports = router;
