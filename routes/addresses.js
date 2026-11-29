const express = require('express');
const router = express.Router();
const addressController = require('../controllers/addressController');
const requireAuth = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

router.use(requireAuth);

router.get('/', addressController.listAddresses);
router.post('/', requireFields(['full_name', 'phone', 'line1', 'city', 'state', 'postal_code']), addressController.createAddress);
router.put('/:id', addressController.updateAddress);
router.delete('/:id', addressController.deleteAddress);

module.exports = router;
