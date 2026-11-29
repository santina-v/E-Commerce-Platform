const db = require('../db');
const { formatProduct } = require('./productController');

const slugify = (str) =>
  String(str).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

exports.getStats = (req, res) => {
  const revenueRow = db
    .prepare("SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS active_orders FROM orders WHERE status != 'CANCELLED'")
    .get();
  const totalOrders = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
  const totalProducts = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
  const lowStock = db.prepare('SELECT COUNT(*) AS c FROM products WHERE stock <= 5').get().c;
  const totalCustomers = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'").get().c;

  res.json({
    stats: {
      revenue: revenueRow.revenue,
      activeOrders: revenueRow.active_orders,
      totalOrders,
      totalProducts,
      lowStock,
      totalCustomers,
    },
  });
};

exports.createProduct = (req, res) => {
  const { name, brand, category_id, description, price, mrp, stock, is_deal, images, specs } = req.body;
  const numPrice = Number(price);
  const numMrp = Number(mrp || price);
  const numStock = Math.max(0, parseInt(stock, 10) || 0);

  if (Number.isNaN(numPrice) || numPrice < 0 || Number.isNaN(numMrp) || numMrp < numPrice) {
    return res.status(400).json({ error: 'Valid price and MRP (MRP >= price) are required.' });
  }

  const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(Number(category_id));
  if (!cat) return res.status(400).json({ error: 'Invalid category_id.' });

  const slug = `${slugify(name)}-${Date.now().toString().slice(-4)}`;
  const discount = numMrp > 0 ? Math.round(((numMrp - numPrice) / numMrp) * 100) : 0;
  const imgArray = Array.isArray(images)
    ? images
    : images
    ? String(images).split(',').map((s) => s.trim()).filter(Boolean)
    : [`/images/products/${slug}.jpg`];
  const specsObj = typeof specs === 'object' && specs !== null ? specs : {};

  const info = db
    .prepare(`
      INSERT INTO products (name, slug, brand, category_id, description, price, mrp, discount_percent, stock, is_deal, images, specs)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      String(name).trim(),
      slug,
      String(brand).trim(),
      cat.id,
      description ? String(description).trim() : '',
      numPrice,
      numMrp,
      discount,
      numStock,
      is_deal ? 1 : 0,
      JSON.stringify(imgArray),
      JSON.stringify(specsObj)
    );

  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ product: formatProduct(created) });
};

exports.updateProduct = (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  const { name, brand, category_id, description, price, mrp, stock, is_deal, images, specs } = req.body;
  const nextPrice = price !== undefined ? Number(price) : existing.price;
  const nextMrp = mrp !== undefined ? Number(mrp) : Math.max(existing.mrp, nextPrice);
  const nextStock = stock !== undefined ? Math.max(0, parseInt(stock, 10) || 0) : existing.stock;

  if (nextPrice < 0 || nextMrp < nextPrice) {
    return res.status(400).json({ error: 'MRP must be greater than or equal to price.' });
  }

  const discount = nextMrp > 0 ? Math.round(((nextMrp - nextPrice) / nextMrp) * 100) : 0;
  const nextImages =
    images !== undefined
      ? JSON.stringify(
          Array.isArray(images)
            ? images
            : String(images).split(',').map((s) => s.trim()).filter(Boolean)
        )
      : existing.images;
  const nextSpecs = specs !== undefined ? JSON.stringify(specs) : existing.specs;

  db.prepare(`
    UPDATE products
    SET name = ?, brand = ?, category_id = ?, description = ?, price = ?, mrp = ?,
        discount_percent = ?, stock = ?, is_deal = ?, images = ?, specs = ?
    WHERE id = ?
  `).run(
    name ? String(name).trim() : existing.name,
    brand ? String(brand).trim() : existing.brand,
    category_id ? Number(category_id) : existing.category_id,
    description !== undefined ? String(description).trim() : existing.description,
    nextPrice,
    nextMrp,
    discount,
    nextStock,
    is_deal !== undefined ? (is_deal ? 1 : 0) : existing.is_deal,
    nextImages,
    nextSpecs,
    id
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ product: formatProduct(updated) });
};

exports.deleteProduct = (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  try {
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ message: 'Product deleted.' });
  } catch {
    res.status(400).json({
      error: 'Cannot delete a product that is part of existing orders. Set its stock to 0 instead.',
    });
  }
};

exports.listAllOrders = (req, res) => {
  const orders = db
    .prepare(`
      SELECT o.*, u.name AS customer_name, u.email AS customer_email,
             (SELECT SUM(quantity) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC, o.id DESC
    `)
    .all();

  res.json({ orders });
};

exports.updateOrderStatus = (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '').toUpperCase();
  const validStatuses = ['PLACED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${validStatuses.join(', ')}` });
  }

  const order = db.prepare('SELECT id FROM orders WHERE id = ?').get(id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json({ order: updated });
};
