const db = require('../db');
const { getPagination, buildPaginationMeta } = require('../utils/pagination');

function formatProduct(row) {
  if (!row) return null;
  let images = [];
  let specs = {};
  try { images = JSON.parse(row.images || '[]'); } catch { images = []; }
  try { specs = JSON.parse(row.specs || '{}'); } catch { specs = {}; }
  return { ...row, images, specs };
}

exports.listProducts = (req, res) => {
  const { q, category, brand, minPrice, maxPrice, minRating, inStock, deals, sort } = req.query;
  const { page, limit, offset } = getPagination(req.query, 12, 48);

  const conditions = [];
  const params = [];

  if (q && String(q).trim()) {
    const term = `%${String(q).trim()}%`;
    conditions.push('(p.name LIKE ? OR p.brand LIKE ? OR p.description LIKE ? OR c.name LIKE ?)');
    params.push(term, term, term, term);
  }

  if (category && String(category).trim()) {
    const catParam = String(category).trim();
    const cat = db
      .prepare('SELECT id FROM categories WHERE slug = ? OR id = ?')
      .get(catParam, Number(catParam) || -1);

    if (cat) {
      // Include both the category itself and any direct subcategories
      conditions.push('(p.category_id = ? OR c.parent_id = ?)');
      params.push(cat.id, cat.id);
    } else {
      conditions.push('1 = 0');
    }
  }

  if (brand && String(brand).trim()) {
    const brands = String(brand)
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean);
    if (brands.length > 0) {
      conditions.push(`p.brand IN (${brands.map(() => '?').join(',')})`);
      params.push(...brands);
    }
  }

  if (minPrice !== undefined && minPrice !== '') {
    const min = Number(minPrice);
    if (!Number.isNaN(min)) {
      conditions.push('p.price >= ?');
      params.push(min);
    }
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const max = Number(maxPrice);
    if (!Number.isNaN(max)) {
      conditions.push('p.price <= ?');
      params.push(max);
    }
  }

  if (minRating !== undefined && minRating !== '') {
    const r = Number(minRating);
    if (!Number.isNaN(r)) {
      conditions.push('p.rating_avg >= ?');
      params.push(r);
    }
  }

  if (inStock === 'true' || inStock === '1') {
    conditions.push('p.stock > 0');
  }

  if (deals === 'true' || deals === '1') {
    conditions.push('p.is_deal = 1');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sortMap = {
    popularity: 'p.sold_count DESC, p.rating_count DESC',
    price_asc: 'p.price ASC',
    price_desc: 'p.price DESC',
    rating: 'p.rating_avg DESC, p.rating_count DESC',
    newest: 'p.created_at DESC, p.id DESC',
    discount: 'p.discount_percent DESC',
  };
  const orderBy = sortMap[sort] || sortMap.popularity;

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS total FROM products p LEFT JOIN categories c ON p.category_id = c.id ${whereClause}`)
    .get(...params);

  const rows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `)
    .all(...params, limit, offset);

  const brandRows = db
    .prepare(`
      SELECT DISTINCT p.brand
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY p.brand ASC
    `)
    .all(...params);

  res.json({
    products: rows.map(formatProduct),
    pagination: buildPaginationMeta(totalRow.total, page, limit),
    facets: {
      brands: brandRows.map((b) => b.brand),
    },
  });
};

exports.autocomplete = (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ suggestions: [] });

  const term = `%${q}%`;
  const products = db
    .prepare(`
      SELECT id, name, brand, price, images
      FROM products
      WHERE name LIKE ? OR brand LIKE ?
      ORDER BY sold_count DESC
      LIMIT 6
    `)
    .all(term, term)
    .map((p) => {
      let imgs = [];
      try { imgs = JSON.parse(p.images || '[]'); } catch { imgs = []; }
      return {
        type: 'product',
        id: p.id,
        label: p.name,
        sublabel: p.brand,
        price: p.price,
        image: imgs[0] || '',
      };
    });

  const categories = db
    .prepare('SELECT id, name, slug FROM categories WHERE name LIKE ? LIMIT 3')
    .all(term)
    .map((c) => ({
      type: 'category',
      id: c.id,
      slug: c.slug,
      label: c.name,
      sublabel: 'Category',
    }));

  res.json({ suggestions: [...categories, ...products] });
};

exports.getProduct = (req, res) => {
  const param = req.params.id;
  const row = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.parent_id AS category_parent_id
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ? OR p.slug = ?
    `)
    .get(Number(param) || -1, param);

  if (!row) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const similarRows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id != ? AND (p.category_id = ? OR c.parent_id = ?)
      ORDER BY p.sold_count DESC
      LIMIT 6
    `)
    .all(row.id, row.category_id, row.category_parent_id || row.category_id);

  res.json({
    product: formatProduct(row),
    similar: similarRows.map(formatProduct),
  });
};

module.exports.formatProduct = formatProduct;
