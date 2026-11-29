const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const requireAuth = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

router.post('/register', requireFields(['name', 'email', 'password']), authController.register);
router.post('/login', requireFields(['email', 'password']), authController.login);
router.get('/me', requireAuth, authController.getProfile);
router.put('/profile', requireAuth, requireFields(['name']), authController.updateProfile);
router.put('/password', requireAuth, requireFields(['currentPassword', 'newPassword']), authController.changePassword);

module.exports = router;
