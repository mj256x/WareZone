const express = require('express');
const router = express.Router();
const { roles } = require('../controllers/userController');
const { requirePermission } = require('../utils/currentUser');
router.get('/', requirePermission('users:read'), roles);
module.exports = router;
