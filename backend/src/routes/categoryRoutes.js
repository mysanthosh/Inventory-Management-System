const express = require('express');
const router = express.Router();
const { getCategories, createCategory, updateCategory, deleteCategory } = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/', authorize(['Admin', 'Editor', 'Viewer']), getCategories);
router.post('/', authorize(['Admin', 'Editor']), createCategory);
router.put('/:id', authorize(['Admin', 'Editor']), updateCategory);
router.delete('/:id', authorize(['Admin', 'Editor']), deleteCategory);

module.exports = router;
