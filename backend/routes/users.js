const express = require('express');
const router = express.Router();
const users = require('../controllers/userController');
const { requirePermission } = require('../utils/currentUser');

router.get('/', requirePermission('users:read'), users.list);
router.post('/', requirePermission('users:manage'), users.create);
router.get('/:id', requirePermission('users:read'), users.get);
router.patch('/:id', requirePermission('users:manage'), users.update);
router.patch('/:id/status', requirePermission('users:manage'), users.setStatus);

module.exports = router;
