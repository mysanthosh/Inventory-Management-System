const express = require('express');
const router = express.Router();
const { getProducts, createProduct, updateProduct, deleteProduct } = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/', authorize(['Admin', 'Editor', 'Viewer']), getProducts);
router.post('/', authorize(['Admin', 'Editor']), createProduct);
router.put('/:id', authorize(['Admin', 'Editor']), updateProduct);
router.delete('/:id', authorize(['Admin', 'Editor']), deleteProduct);

module.exports = router;
