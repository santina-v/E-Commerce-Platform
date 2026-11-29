const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const requireAuth = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

router.use(requireAuth);

router.post('/', requireFields(['addressId']), orderController.placeOrder);
router.get('/', orderController.listMyOrders);
router.get('/:id', orderController.getOrderDetail);
router.put('/:id/cancel', orderController.cancelOrder);

module.exports = router;
