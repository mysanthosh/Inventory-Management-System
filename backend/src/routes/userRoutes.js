const express = require('express');
const router = express.Router();
const { getUsers, getRoles, createUser, updateUser, toggleUserStatus } = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize(['Admin']));

router.get('/', getUsers);
router.get('/roles', getRoles);
router.post('/', createUser);
router.put('/:id', updateUser);
router.put('/:id/status', toggleUserStatus);

module.exports = router;
