const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const requireAuth = require('../middleware/auth');
const requireAdmin = require('../middleware/admin');
const { requireFields } = require('../middleware/validate');

router.use(requireAuth, requireAdmin);

router.get('/stats', adminController.getStats);
router.post('/products', requireFields(['name', 'brand', 'category_id', 'price']), adminController.createProduct);
router.put('/products/:id', adminController.updateProduct);
router.delete('/products/:id', adminController.deleteProduct);
router.get('/orders', adminController.listAllOrders);
router.put('/orders/:id/status', requireFields(['status']), adminController.updateOrderStatus);

module.exports = router;
