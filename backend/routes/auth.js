const express = require('express');
const router = express.Router();
const { login, refresh, me, logout } = require('../controllers/authController');
const { requireAuth } = require('../utils/currentUser');

router.post('/login', login);
router.post('/refresh', refresh);
router.get('/me', requireAuth, me);
router.post('/logout', logout);

module.exports = router;
