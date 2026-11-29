const db = require('../db');
const { calculateOrderTotals } = require('../utils/pricing');

function buildCartResponse(userId, couponCode = null, deliveryOption = 'STANDARD') {
  const rows = db
    .prepare(`
      SELECT ci.id, ci.product_id, ci.quantity, ci.saved_for_later,
             p.name, p.brand, p.price, p.mrp, p.discount_percent, p.stock, p.images
      FROM cart_items ci
      JOIN products p ON p.id = ci.product_id
      WHERE ci.user_id = ?
      ORDER BY ci.created_at DESC
    `)
    .all(userId)
    .map((r) => {
      let imgs = [];
      try { imgs = JSON.parse(r.images || '[]'); } catch { imgs = []; }
      return { ...r, image: imgs[0] || '' };
    });

  const items = rows.filter((r) => r.saved_for_later === 0);
  const savedForLater = rows.filter((r) => r.saved_for_later === 1);
  const summary = calculateOrderTotals(items, couponCode, deliveryOption);

  return { items, savedForLater, summary };
}

exports.getCart = (req, res) => {
  const { coupon, delivery } = req.query;
  res.json(buildCartResponse(req.user.id, coupon, delivery));
};

exports.addToCart = (req, res) => {
  const productId = Number(req.body.productId);
  const quantity = Math.max(1, parseInt(req.body.quantity, 10) || 1);

  const product = db.prepare('SELECT id, stock, name FROM products WHERE id = ?').get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  if (product.stock < 1) return res.status(400).json({ error: 'This product is currently out of stock.' });

  const existing = db
    .prepare('SELECT id, quantity, saved_for_later FROM cart_items WHERE user_id = ? AND product_id = ?')
    .get(req.user.id, productId);

  if (existing) {
    const newQty = Math.min(product.stock, (existing.saved_for_later ? 0 : existing.quantity) + quantity);
    db.prepare('UPDATE cart_items SET quantity = ?, saved_for_later = 0 WHERE id = ?').run(newQty, existing.id);
  } else {
    db.prepare('INSERT INTO cart_items (user_id, product_id, quantity, saved_for_later) VALUES (?, ?, ?, 0)').run(
      req.user.id,
      productId,
      Math.min(product.stock, quantity)
    );
  }

  res.status(201).json(buildCartResponse(req.user.id));
};

exports.updateCartItem = (req, res) => {
  const productId = Number(req.params.productId);
  const { quantity, savedForLater } = req.body;

  const existing = db
    .prepare('SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?')
    .get(req.user.id, productId);
  if (!existing) return res.status(404).json({ error: 'Cart item not found.' });

  const product = db.prepare('SELECT stock FROM products WHERE id = ?').get(productId);
  const nextSaved = savedForLater !== undefined ? (savedForLater ? 1 : 0) : existing.saved_for_later;
  let nextQty = existing.quantity;

  if (quantity !== undefined) {
    const q = parseInt(quantity, 10);
    if (Number.isNaN(q) || q < 1) {
      db.prepare('DELETE FROM cart_items WHERE id = ?').run(existing.id);
      return res.json(buildCartResponse(req.user.id));
    }
    nextQty = Math.min(product ? product.stock : q, q);
  }

  db.prepare('UPDATE cart_items SET quantity = ?, saved_for_later = ? WHERE id = ?').run(
    Math.max(1, nextQty),
    nextSaved,
    existing.id
  );

  res.json(buildCartResponse(req.user.id));
};

exports.removeCartItem = (req, res) => {
  const productId = Number(req.params.productId);
  db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(req.user.id, productId);
  res.json(buildCartResponse(req.user.id));
};

exports.mergeGuestCart = (req, res) => {
  const guestItems = Array.isArray(req.body.items) ? req.body.items : [];

  const mergeTx = db.transaction(() => {
    for (const entry of guestItems) {
      const productId = Number(entry.productId || entry.id);
      const qty = Math.max(1, parseInt(entry.quantity, 10) || 1);
      const product = db.prepare('SELECT id, stock FROM products WHERE id = ?').get(productId);
      if (!product || product.stock < 1) continue;

      const existing = db
        .prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?')
        .get(req.user.id, productId);

      if (existing) {
        const mergedQty = Math.min(product.stock, existing.quantity + qty);
        db.prepare('UPDATE cart_items SET quantity = ?, saved_for_later = 0 WHERE id = ?').run(mergedQty, existing.id);
      } else {
        db.prepare('INSERT INTO cart_items (user_id, product_id, quantity, saved_for_later) VALUES (?, ?, ?, 0)').run(
          req.user.id,
          productId,
          Math.min(product.stock, qty)
        );
      }
    }
  });

  mergeTx();
  res.json(buildCartResponse(req.user.id));
};
