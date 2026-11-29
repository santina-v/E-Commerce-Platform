const fs = require('fs');
const path = require('path');
const db = require('../db');

const OUT_HTML = path.join(__dirname, 'preview.html');

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function main() {
  const products = db
    .prepare(`
      SELECT p.id, p.slug, p.name, c.name AS category
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      ORDER BY p.id ASC
    `)
    .all();

  const cards = products
    .map(
      (p) => `
      <div class="card">
        <img src="../public/images/products/${esc(p.slug)}.jpg" alt="${esc(p.name)}" onerror="this.style.border='2px solid #dc2626';this.alt='MISSING FILE';" />
        <div class="meta">
          <div class="cat">${esc(p.category)}</div>
          <div class="name">${esc(p.name)}</div>
          <div class="slug">${esc(p.slug)}</div>
        </div>
      </div>
    `
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ShopSphere Visual Image Review</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #f8fafc; margin: 24px; color: #0f172a; }
    .note { background: #fef3c7; border: 1px solid #f59e0b; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 16px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
    .card img { width: 100%; height: 200px; object-fit: contain; background: #fff; display: block; border-bottom: 1px solid #f1f5f9; }
    .meta { padding: 10px 12px; }
    .cat { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .name { font-size: 14px; font-weight: 700; margin: 4px 0; }
    .slug { font-size: 11px; color: #0f766e; font-family: monospace; word-break: break-all; }
  </style>
</head>
<body>
  <h1>ShopSphere Product Image Visual Review (${products.length} Products)</h1>
  <div class="note">
    <strong>Mismatch Review Note:</strong> Inspect each card below. If any image looks wrong, note its <code>slug</code>, update its query or <code>override</code> in <code>scripts/image-map.json</code>, and re-run:
    <code>node scripts/fetch-images.js --force &lt;slug1&gt; &lt;slug2&gt;</code>
  </div>
  <div class="grid">
    ${cards}
  </div>
</body>
</html>`;

  fs.writeFileSync(OUT_HTML, html, 'utf8');
  console.log(`Generated ${OUT_HTML} with ${products.length} products.`);
}

main();
