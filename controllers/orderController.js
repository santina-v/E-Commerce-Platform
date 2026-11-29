const db = require('../db');
const { calculateOrderTotals } = require('../utils/pricing');

function parseOrder(order) {
  if (!order) return null;
  let address = {};
  try { address = JSON.parse(order.address_snapshot || '{}'); } catch { address = {}; }
  return { ...order, address };
}

exports.placeOrder = (req, res) => {
  const { addressId, couponCode, deliveryOption, paymentMethod, buyNowItem } = req.body;

  const address = db
    .prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?')
    .get(Number(addressId), req.user.id);

  if (!address) {
    return res.status(400).json({ error: 'Please select a valid delivery address.' });
  }

  const placeTx = db.transaction(() => {
    let rawItems = [];
    let fromCart = false;

    if (buyNowItem && buyNowItem.productId) {
      rawItems = [{ product_id: Number(buyNowItem.productId), quantity: Math.max(1, parseInt(buyNowItem.quantity, 10) || 1) }];
    } else {
      rawItems = db
        .prepare('SELECT product_id, quantity FROM cart_items WHERE user_id = ? AND saved_for_later = 0')
        .all(req.user.id);
      fromCart = true;
    }

    if (rawItems.length === 0) {
      const err = new Error('Your cart is empty.');
      err.status = 400;
      throw err;
    }

    // Fetch authoritative product prices & verify stock
    const verifiedItems = [];
    for (const entry of rawItems) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(entry.product_id);
      if (!product) {
        const err = new Error(`Product #${entry.product_id} no longer exists.`);
        err.status = 404;
        throw err;
      }
      if (product.stock < entry.quantity) {
        const err = new Error(`Insufficient stock for "${product.name}". Available: ${product.stock}.`);
        err.status = 400;
        throw err;
      }
      let imgs = [];
      try { imgs = JSON.parse(product.images || '[]'); } catch { imgs = []; }

      verifiedItems.push({
        product_id: product.id,
        name: product.name,
        image: imgs[0] || '',
        price: product.price,
        quantity: entry.quantity,
      });
    }

    const pricing = calculateOrderTotals(verifiedItems, couponCode, deliveryOption);
    if (couponCode && pricing.couponError) {
      const err = new Error(pricing.couponError);
      err.status = 400;
      throw err;
    }

    const addressSnapshot = JSON.stringify({
      full_name: address.full_name,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      postal_code: address.postal_code,
      country: address.country,
    });

    const allowedMethods = ['CARD', 'UPI', 'COD'];
    const method = allowedMethods.includes(String(paymentMethod || '').toUpperCase())
      ? String(paymentMethod).toUpperCase()
      : 'CARD';

    const orderInfo = db
      .prepare(`
        INSERT INTO orders (
          user_id, address_snapshot, subtotal, discount_amount, shipping_fee,
          total, coupon_code, payment_method, delivery_option, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLACED')
      `)
      .run(
        req.user.id,
        addressSnapshot,
        pricing.subtotal,
        pricing.discountAmount,
        pricing.shippingFee,
        pricing.total,
        pricing.appliedCoupon,
        method,
        pricing.deliveryOption
      );

    const orderId = orderInfo.lastInsertRowid;
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, product_image, quantity, price)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const updateStock = db.prepare(`
      UPDATE products SET stock = stock - ?, sold_count = sold_count + ? WHERE id = ?
    `);

    for (const item of verifiedItems) {
      insertItem.run(orderId, item.product_id, item.name, item.image, item.quantity, item.price);
      updateStock.run(item.quantity, item.quantity, item.product_id);
    }

    if (fromCart) {
      db.prepare('DELETE FROM cart_items WHERE user_id = ? AND saved_for_later = 0').run(req.user.id);
    }

    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
    return { ...parseOrder(created), items };
  });

  const order = placeTx();
  res.status(201).json({ order });
};

exports.listMyOrders = (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(req.user.id);

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const enriched = orders.map((o) => ({
    ...parseOrder(o),
    items: getItems.all(o.id),
  }));

  res.json({ orders: enriched });
};

exports.getOrderDetail = (req, res) => {
  const orderId = Number(req.params.id);
  const order = db
    .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(orderId, req.user.id);

  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
  res.json({ order: { ...parseOrder(order), items } });
};

exports.cancelOrder = (req, res) => {
  const orderId = Number(req.params.id);

  const cancelTx = db.transaction(() => {
    const order = db
      .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(orderId, req.user.id);

    if (!order) {
      const err = new Error('Order not found.');
      err.status = 404;
      throw err;
    }
    if (!['PLACED', 'PACKED'].includes(order.status)) {
      const err = new Error(`Orders with status "${order.status}" cannot be cancelled.`);
      err.status = 400;
      throw err;
    }

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
    const restore = db.prepare('UPDATE products SET stock = stock + ?, sold_count = MAX(0, sold_count - ?) WHERE id = ?');
    for (const item of items) {
      restore.run(item.quantity, item.quantity, item.product_id);
    }

    db.prepare("UPDATE orders SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(orderId);
    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  });

  const updated = cancelTx();
  res.json({ order: parseOrder(updated), message: 'Order cancelled and stock restored.' });
};
