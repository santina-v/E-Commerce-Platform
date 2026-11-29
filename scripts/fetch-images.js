require('dotenv').config();
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const db = require('../db');

const API_KEY = process.env.PEXELS_API_KEY;
const IMAGE_MAP_PATH = path.join(__dirname, 'image-map.json');
const CREDITS_PATH = path.join(__dirname, 'image-credits.json');
const OUT_DIR = path.join(__dirname, '..', 'public', 'images', 'products');
const MAX_BYTES = 150 * 1024;

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const SLUG_FILTER = new Set(args.filter((a) => !a.startsWith('--')));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function processWithSharp(inputBuffer) {
  let quality = 80;
  let output = await sharp(inputBuffer)
    .resize(800, 800, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .jpeg({ quality })
    .toBuffer();

  while (output.length > MAX_BYTES && quality > 30) {
    quality -= 10;
    output = await sharp(inputBuffer)
      .resize(800, 800, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .jpeg({ quality })
      .toBuffer();
  }

  return output;
}

async function fetchWithRetry(url, options = {}, retries = 1) {
  try {
    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } catch (err) {
    if (retries > 0) {
      await sleep(500);
      return fetchWithRetry(url, options, retries - 1);
    }
    throw err;
  }
}

async function searchPexels(query) {
  const searchUrl = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=15`;
  const searchRes = await fetchWithRetry(searchUrl, { headers: { Authorization: API_KEY } }, 1);
  const data = await searchRes.json();
  const photos = data.photos || [];
  if (photos.length === 0) return null;
  const best = photos.find((p) => p.width >= p.height) || photos[0];
  return {
    imageUrl: best.src.large,
    photographer: best.photographer,
    photoUrl: best.url,
    source: 'Pexels',
  };
}

async function searchWikimedia(query) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=' +
    encodeURIComponent(`${query} filetype:bitmap`) +
    '&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=800&format=json';

  const res = await fetchWithRetry(
    url,
    { headers: { 'User-Agent': 'ShopSphereStore/1.0 (https://github.com/shopsphere)' } },
    1
  );
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});

  const candidates = pages
    .map((p) => ({
      title: p.title,
      info: p.imageinfo && p.imageinfo[0],
    }))
    .filter(
      (c) =>
        c.info &&
        ['image/jpeg', 'image/png', 'image/webp'].includes(c.info.mime) &&
        (c.info.thumburl || c.info.url)
    );

  if (candidates.length === 0) return null;
  const best = candidates.find((c) => c.info.width >= c.info.height) || candidates[0];
  const rawArtist = best.info.extmetadata?.Artist?.value || 'Wikimedia Commons Contributor';
  const cleanArtist = rawArtist.replace(/<[^>]*>/g, '').trim().slice(0, 80) || 'Wikimedia Commons Contributor';

  return {
    imageUrl: best.info.thumburl || best.info.url,
    photographer: cleanArtist,
    photoUrl: best.info.descriptionurl || best.info.url,
    source: 'Wikimedia Commons',
  };
}

async function main() {
  if (!fs.existsSync(IMAGE_MAP_PATH)) {
    console.error('Missing scripts/image-map.json. Run Step 1 audit first.');
    process.exit(1);
  }

  const usePexels = Boolean(API_KEY && API_KEY !== 'your_pexels_api_key_here');
  console.log(`Image source: ${usePexels ? 'Pexels API' : 'Wikimedia Commons API (no key required)'}`);

  const imageMap = JSON.parse(fs.readFileSync(IMAGE_MAP_PATH, 'utf8'));
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let credits = [];
  if (fs.existsSync(CREDITS_PATH)) {
    try {
      credits = JSON.parse(fs.readFileSync(CREDITS_PATH, 'utf8'));
    } catch {
      credits = [];
    }
  }
  const creditMap = new Map(credits.map((c) => [c.slug, c]));

  const products = db.prepare('SELECT id, name, slug FROM products ORDER BY id ASC').all();
  let downloaded = 0;
  let skipped = 0;
  const failures = [];

  for (const product of products) {
    if (SLUG_FILTER.size > 0 && !SLUG_FILTER.has(product.slug)) {
      continue;
    }

    const outFile = path.join(OUT_DIR, `${product.slug}.jpg`);
    if (!FORCE && fs.existsSync(outFile) && fs.statSync(outFile).size > 0) {
      skipped += 1;
      continue;
    }

    const entry = imageMap[product.slug] || { query: product.name, override: null };

    try {
      let rawBuffer;
      let photographer = 'Local Override';
      let photoUrl = '';

      if (entry.override) {
        if (/^https?:\/\//i.test(entry.override)) {
          const imgRes = await fetchWithRetry(entry.override, {}, 1);
          rawBuffer = Buffer.from(await imgRes.arrayBuffer());
          photoUrl = entry.override;
          photographer = 'Custom URL Override';
        } else {
          const localPath = path.resolve(__dirname, '..', entry.override);
          rawBuffer = fs.readFileSync(localPath);
          photoUrl = entry.override;
        }
      } else {
        const hit = usePexels ? await searchPexels(entry.query) : await searchWikimedia(entry.query);

        if (!hit) {
          console.warn(`[NO RESULT] ${product.slug} (query: "${entry.query}")`);
          failures.push({ slug: product.slug, query: entry.query, reason: 'No search results' });
          await sleep(300);
          continue;
        }

        const imgRes = await fetchWithRetry(
          hit.imageUrl,
          { headers: { 'User-Agent': 'ShopSphereStore/1.0 (https://github.com/shopsphere)' } },
          1
        );
        rawBuffer = Buffer.from(await imgRes.arrayBuffer());
        photographer = `${hit.photographer} (${hit.source})`;
        photoUrl = hit.photoUrl;
      }

      const finalBuffer = await processWithSharp(rawBuffer);
      fs.writeFileSync(outFile, finalBuffer);

      creditMap.set(product.slug, {
        slug: product.slug,
        photographer,
        photoUrl,
      });

      downloaded += 1;
      console.log(`[OK] ${product.slug}.jpg (${Math.round(finalBuffer.length / 1024)} KB)`);
    } catch (err) {
      console.warn(`[FAILED] ${product.slug}: ${err.message}`);
      failures.push({ slug: product.slug, query: entry.query, reason: err.message });
    }

    await sleep(300);
  }

  fs.writeFileSync(CREDITS_PATH, JSON.stringify(Array.from(creditMap.values()), null, 2));

  console.log('\n--- Fetch Summary ---');
  console.log(`Downloaded: ${downloaded}`);
  console.log(`Skipped   : ${skipped}`);
  console.log(`Failed    : ${failures.length}`);
  if (failures.length > 0) console.table(failures);
}

main();
