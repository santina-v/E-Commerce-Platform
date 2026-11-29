const fs = require('fs');
const path = require('path');
const db = require('../db');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MAX_BYTES = 150 * 1024;

function main() {
  const products = db.prepare('SELECT id, name, slug, images FROM products ORDER BY id ASC').all();
  if (products.length === 0) {
    console.error('No products found in store.db.');
    process.exit(1);
  }

  const missingFiles = [];
  const oversizedFiles = [];
  const dbMismatches = [];
  let validCount = 0;

  for (const p of products) {
    const expectedDbPath = `/images/products/${p.slug}.jpg`;
    const absExpected = path.join(PUBLIC_DIR, expectedDbPath.replace(/^\//, ''));

    let imgs = [];
    try {
      imgs = JSON.parse(p.images || '[]');
    } catch {
      imgs = [];
    }

    const dbPath = imgs[0] || '';
    const absDbPath = dbPath ? path.join(PUBLIC_DIR, dbPath.replace(/^\//, '')) : '';

    if (!fs.existsSync(absExpected) || fs.statSync(absExpected).size === 0) {
      missingFiles.push({ id: p.id, slug: p.slug, expectedPath: expectedDbPath });
    } else {
      const size = fs.statSync(absExpected).size;
      if (size > MAX_BYTES) {
        oversizedFiles.push({ id: p.id, slug: p.slug, sizeKB: Math.round(size / 1024) });
      } else if (!absDbPath || !fs.existsSync(absDbPath)) {
        dbMismatches.push({ id: p.id, slug: p.slug, dbPath: dbPath || '(empty)' });
      } else {
        validCount += 1;
      }
    }
  }

  console.log('ShopSphere Image Verification Report');
  console.log('====================================');
  console.log(`Total products   : ${products.length}`);
  console.log(`Valid (<150 KB)  : ${validCount}`);
  console.log(`Missing files    : ${missingFiles.length}`);
  console.log(`Oversized (>150K): ${oversizedFiles.length}`);
  console.log(`DB path mismatch : ${dbMismatches.length}`);

  if (missingFiles.length > 0) {
    console.log('\nMissing files:');
    console.table(missingFiles);
  }
  if (oversizedFiles.length > 0) {
    console.log('\nOversized files (> 150 KB):');
    console.table(oversizedFiles);
  }
  if (dbMismatches.length > 0) {
    console.log('\nDB path mismatches:');
    console.table(dbMismatches);
  }

  if (missingFiles.length > 0 || oversizedFiles.length > 0 || dbMismatches.length > 0) {
    process.exit(1);
  }
}

main();
