const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const requireAuth = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

router.get('/:productId', reviewController.getProductReviews);
router.post('/:productId', requireAuth, requireFields(['rating']), reviewController.createReview);

module.exports = router;
