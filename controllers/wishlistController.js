const db = require('../db');
const { formatProduct } = require('./productController');

exports.getWishlist = (req, res) => {
  const rows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug, w.created_at AS wishlisted_at
      FROM wishlist w
      JOIN products p ON p.id = w.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE w.user_id = ?
      ORDER BY w.created_at DESC
    `)
    .all(req.user.id);

  res.json({ items: rows.map(formatProduct) });
};

exports.toggleWishlist = (req, res) => {
  const productId = Number(req.body.productId || req.params.productId);
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const existing = db
    .prepare('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?')
    .get(req.user.id, productId);

  if (existing) {
    db.prepare('DELETE FROM wishlist WHERE id = ?').run(existing.id);
    return res.json({ wishlisted: false, message: 'Removed from wishlist.' });
  }

  db.prepare('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)').run(req.user.id, productId);
  res.status(201).json({ wishlisted: true, message: 'Added to wishlist.' });
};

exports.removeWishlist = (req, res) => {
  const productId = Number(req.params.productId);
  db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(req.user.id, productId);
  res.json({ message: 'Removed from wishlist.' });
};
