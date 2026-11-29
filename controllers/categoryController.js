const db = require('../db');

exports.getCategoryTree = (req, res) => {
  const rows = db
    .prepare(`
      SELECT c.*,
        (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS direct_count
      FROM categories c
      ORDER BY c.parent_id IS NOT NULL, c.id ASC
    `)
    .all();

  const map = new Map();
  const tree = [];

  for (const row of rows) {
    map.set(row.id, { ...row, children: [], product_count: row.direct_count });
  }

  for (const row of rows) {
    const node = map.get(row.id);
    if (row.parent_id && map.has(row.parent_id)) {
      const parent = map.get(row.parent_id);
      parent.children.push(node);
      parent.product_count += row.direct_count;
    } else {
      tree.push(node);
    }
  }

  res.json({ tree, categories: Array.from(map.values()) });
};
