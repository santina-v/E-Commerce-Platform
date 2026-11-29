const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const requireAuth = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

router.use(requireAuth);

router.get('/', cartController.getCart);
router.post('/items', requireFields(['productId']), cartController.addToCart);
router.put('/items/:productId', cartController.updateCartItem);
router.delete('/items/:productId', cartController.removeCartItem);
router.post('/merge', cartController.mergeGuestCart);

module.exports = router;
