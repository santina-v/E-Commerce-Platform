const db = require('../db');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../middleware/auth');

function hasPurchasedProduct(userId, productId) {
  const row = db
    .prepare(`
      SELECT 1
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'CANCELLED'
      LIMIT 1
    `)
    .get(userId, productId);
  return Boolean(row);
}

exports.getProductReviews = (req, res) => {
  const productId = Number(req.params.productId);
  const reviews = db
    .prepare(`
      SELECT r.*, u.name AS user_name
      FROM reviews r
      JOIN users u ON u.id = r.user_id
      WHERE r.product_id = ?
      ORDER BY r.created_at DESC
    `)
    .all(productId);

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews) {
    if (breakdown[r.rating] !== undefined) breakdown[r.rating] += 1;
  }

  let canReview = false;
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(header.slice(7).trim(), getJwtSecret());
      canReview = hasPurchasedProduct(decoded.id, productId);
    } catch {
      canReview = false;
    }
  }

  res.json({ reviews, breakdown, canReview });
};

exports.createReview = (req, res) => {
  const productId = Number(req.params.productId);
  const { rating, title, comment } = req.body;
  const numericRating = Number(rating);

  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
  }

  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  // Only verified buyers (non-cancelled order) may post a review
  if (!hasPurchasedProduct(req.user.id, productId)) {
    return res.status(403).json({
      error: 'Only customers who have purchased this product can leave a review.',
    });
  }

  const writeReview = db.transaction(() => {
    db.prepare(`
      INSERT INTO reviews (product_id, user_id, rating, title, comment)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(product_id, user_id) DO UPDATE SET
        rating = excluded.rating,
        title = excluded.title,
        comment = excluded.comment,
        created_at = CURRENT_TIMESTAMP
    `).run(
      productId,
      req.user.id,
      numericRating,
      title ? String(title).trim() : null,
      comment ? String(comment).trim() : null
    );

    const stats = db
      .prepare('SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE product_id = ?')
      .get(productId);

    db.prepare('UPDATE products SET rating_avg = ?, rating_count = ? WHERE id = ?').run(
      Number((stats.avg_rating || 0).toFixed(1)),
      stats.cnt || 0,
      productId
    );
  });

  writeReview();
  res.status(201).json({ message: 'Thank you! Your review has been published.' });
};
