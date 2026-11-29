const fs = require('fs');
const path = require('path');
const db = require('../db');

const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

function main() {
  const products = db.prepare('SELECT id, slug, images FROM products ORDER BY id ASC').all();
  const updateStmt = db.prepare('UPDATE products SET images = ? WHERE id = ?');

  let updated = 0;
  let missing = 0;

  const applyTx = db.transaction(() => {
    for (const p of products) {
      const filePath = path.join(IMAGES_DIR, `${p.slug}.jpg`);
      if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) {
        const expectedJson = JSON.stringify([`/images/products/${p.slug}.jpg`]);
        if (p.images !== expectedJson) {
          updateStmt.run(expectedJson, p.id);
        }
        updated += 1;
      } else {
        missing += 1;
      }
    }
  });

  applyTx();
  console.log(`Updated/verified ${updated} product rows. (${missing} missing local files skipped.)`);
}

main();
