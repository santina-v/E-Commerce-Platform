document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  const productId = new URLSearchParams(window.location.search).get('id');
  const host = document.getElementById('productDetailHost');
  if (!productId) {
    host.innerHTML = '<div class="empty-state"><h3>Product not specified</h3><a href="/products.html" class="btn btn-primary">Browse Catalog</a></div>';
    return;
  }

  try {
    const { product, similar } = await ShopAPI.apiFetch(`/api/products/${encodeURIComponent(productId)}`);
    document.title = `${product.name} — ShopSphere`;

    document.getElementById('breadcrumb').innerHTML = `
      <a href="/">Home</a> ›
      <a href="/products.html?category=${product.category_slug}">${ShopUI.escapeHtml(product.category_name || 'Catalog')}</a> ›
      <span>${ShopUI.escapeHtml(product.name)}</span>
    `;

    const catSlug = product.category_slug || 'electronics';
    const images = product.images && product.images.length
      ? product.images
      : [`/images/products/${product.slug}.jpg`];
    const specsEntries = Object.entries(product.specs || {});
    const savings = Math.max(0, (product.mrp || 0) - product.price);
    const safeTitleAttr = ShopUI.escapeHtml(product.name).replace(/'/g, '&#39;');
    const safeCatAttr = ShopUI.escapeHtml(catSlug).replace(/'/g, '&#39;');

    host.innerHTML = `
      <div class="product-detail-grid">
        <div>
          <div class="gallery-main" id="galleryMain" title="Click to toggle zoom">
            <img id="mainProductImg" src="${ShopUI.escapeHtml(images[0])}" alt="${ShopUI.escapeHtml(product.name)}" width="500" height="500" onerror="ShopUI.handleImgError(this, '${safeTitleAttr}', '${safeCatAttr}')" />
          </div>
          <div class="gallery-thumbs">
            ${images
              .map(
                (src, idx) => `
                <button type="button" class="gallery-thumb ${idx === 0 ? 'active' : ''}" data-thumb-src="${ShopUI.escapeHtml(src)}">
                  <img src="${ShopUI.escapeHtml(src)}" alt="View ${idx + 1}" width="72" height="72" loading="lazy" onerror="ShopUI.handleImgError(this, '${safeTitleAttr}', '${safeCatAttr}')" />
                </button>
              `
              )
              .join('')}
          </div>
        </div>

        <div>
          <div class="product-brand">${ShopUI.escapeHtml(product.brand)}</div>
          <h1 style="margin:4px 0 10px;font-size:1.7rem;">${ShopUI.escapeHtml(product.name)}</h1>

          <div class="rating-row" style="margin-bottom:14px;">
            <span class="stars" style="font-size:1.1rem;">${ShopUI.renderStars(product.rating_avg)}</span>
            <strong>${product.rating_avg}</strong>
            <span class="rating-count">(${product.rating_count} ratings) · ${product.sold_count} sold</span>
          </div>

          <div style="background:var(--surface-alt);padding:16px;border-radius:var(--radius-sm);margin-bottom:16px;">
            <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;">
              <span style="font-size:1.9rem;font-weight:800;">${ShopAPI.formatCurrency(product.price)}</span>
              ${product.mrp > product.price ? `<span class="price-mrp" style="font-size:1rem;">${ShopAPI.formatCurrency(product.mrp)}</span>` : ''}
              ${product.discount_percent > 0 ? `<span class="badge badge-DELIVERED">Save ${product.discount_percent}% (${ShopAPI.formatCurrency(savings)})</span>` : ''}
            </div>
            <div style="font-size:0.82rem;color:var(--muted);margin-top:4px;">Inclusive of all taxes · Free delivery on orders ₹499+</div>
          </div>

          <p style="color:var(--text-secondary);margin-bottom:16px;">${ShopUI.escapeHtml(product.description)}</p>

          <div style="margin-bottom:16px;">
            ${
              product.stock > 0
                ? `<span class="badge badge-DELIVERED">In Stock (${product.stock} available)</span>`
                : `<span class="badge badge-CANCELLED">Currently Out of Stock</span>`
            }
          </div>

          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:20px;">
            <div class="qty-stepper" aria-label="Quantity selector">
              <button type="button" id="qtyMinus" aria-label="Decrease quantity">-</button>
              <span id="qtyValue">1</span>
              <button type="button" id="qtyPlus" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" id="addToCartBtn" class="btn btn-primary btn-lg" ${product.stock === 0 ? 'disabled' : ''}>Add to Cart</button>
            <button type="button" id="buyNowBtn" class="btn btn-secondary btn-lg" ${product.stock === 0 ? 'disabled' : ''}>Buy Now</button>
            <button type="button" id="wishDetailBtn" class="btn btn-outline" data-wishlist-id="${product.id}">♥ Wishlist</button>
          </div>

          ${
            specsEntries.length
              ? `
              <h3 style="margin:20px 0 8px;">Specifications</h3>
              <table class="specs-table">
                <tbody>
                  ${specsEntries.map(([k, v]) => `<tr><th>${ShopUI.escapeHtml(k)}</th><td>${ShopUI.escapeHtml(v)}</td></tr>`).join('')}
                </tbody>
              </table>
            `
              : ''
          }
        </div>
      </div>
    `;

    // Gallery interactions (thumbnail switch + zoom)
    const galleryMain = document.getElementById('galleryMain');
    const mainImg = document.getElementById('mainProductImg');
    galleryMain.addEventListener('click', () => galleryMain.classList.toggle('zoomed'));
    galleryMain.addEventListener('mousemove', (e) => {
      if (!galleryMain.classList.contains('zoomed')) return;
      const rect = galleryMain.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      mainImg.style.transformOrigin = `${x}% ${y}%`;
    });

    document.querySelectorAll('.gallery-thumb').forEach((btn) => {
      btn.addEventListener('click', () => {
        mainImg.src = btn.dataset.thumbSrc;
        document.querySelectorAll('.gallery-thumb').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // Quantity Stepper & Actions
    let qty = 1;
    const qtyEl = document.getElementById('qtyValue');
    document.getElementById('qtyMinus').addEventListener('click', () => {
      if (qty > 1) { qty -= 1; qtyEl.textContent = qty; }
    });
    document.getElementById('qtyPlus').addEventListener('click', () => {
      if (qty < product.stock) { qty += 1; qtyEl.textContent = qty; }
    });

    document.getElementById('addToCartBtn').addEventListener('click', async () => {
      try {
        await ShopAPI.addToCart(product, qty);
        ShopUI.showToast(`Added ${qty} × "${product.name}" to cart.`, 'success');
      } catch (err) {
        ShopUI.showToast(err.message, 'error');
      }
    });

    document.getElementById('buyNowBtn').addEventListener('click', () => {
      sessionStorage.setItem('shopsphere_buynow', JSON.stringify({
        productId: product.id,
        name: product.name,
        price: product.price,
        image: images[0],
        quantity: qty,
      }));
      if (!ShopAPI.isLoggedIn()) {
        window.location.href = `/login.html?redirect=${encodeURIComponent('/checkout.html?mode=buynow')}`;
      } else {
        window.location.href = '/checkout.html?mode=buynow';
      }
    });

    // Similar Products
    document.getElementById('similarGrid').innerHTML = (similar || []).map(ShopUI.renderProductCard).join('');

    // Reviews
    await loadReviews(product.id, product.rating_avg, product.rating_count);
  } catch (err) {
    host.innerHTML = `<div class="empty-state"><h3>${ShopUI.escapeHtml(err.message)}</h3><a href="/products.html" class="btn btn-primary">Back to Store</a></div>`;
  }

  async function loadReviews(pid, avg, count) {
    const section = document.getElementById('reviewsSection');
    section.style.display = 'grid';

    const { reviews, breakdown, canReview } = await ShopAPI.apiFetch(`/api/reviews/${pid}`);
    const totalReviews = reviews.length || 1;

    document.getElementById('ratingSummaryBox').innerHTML = `
      <div style="font-size:2.2rem;font-weight:800;">${avg} <span class="stars" style="font-size:1.3rem;">${ShopUI.renderStars(avg)}</span></div>
      <div style="color:var(--muted);font-size:0.88rem;">Based on ${count} ratings (${reviews.length} written reviews)</div>
    `;

    document.getElementById('ratingBarsBox').innerHTML = [5, 4, 3, 2, 1]
      .map((star) => {
        const c = breakdown[star] || 0;
        const pct = reviews.length ? Math.round((c / totalReviews) * 100) : 0;
        return `
          <div class="rating-bar-row">
            <span style="width:36px;">${star} ★</span>
            <div class="rating-bar-track"><div class="rating-bar-fill" style="width:${pct}%"></div></div>
            <span style="width:32px;text-align:right;color:var(--muted);">${c}</span>
          </div>
        `;
      })
      .join('');

    const formBox = document.getElementById('reviewFormBox');
    if (canReview) {
      formBox.innerHTML = `
        <form id="reviewForm" class="card" style="background:var(--surface-alt);">
          <h3 style="margin-top:0;">Write a Review (Verified Buyer)</h3>
          <div class="form-group">
            <label for="revRating">Rating</label>
            <select id="revRating" class="form-control">
              <option value="5">5 ★ — Excellent</option>
              <option value="4">4 ★ — Good</option>
              <option value="3">3 ★ — Average</option>
              <option value="2">2 ★ — Fair</option>
              <option value="1">1 ★ — Poor</option>
            </select>
          </div>
          <div class="form-group">
            <label for="revTitle">Headline</label>
            <input id="revTitle" class="form-control" placeholder="Summarize your experience" required />
          </div>
          <div class="form-group">
            <label for="revComment">Review</label>
            <textarea id="revComment" class="form-control" rows="3" placeholder="What did you like or dislike?" required></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Submit Review</button>
        </form>
      `;

      document.getElementById('reviewForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await ShopAPI.apiFetch(`/api/reviews/${pid}`, {
            method: 'POST',
            body: JSON.stringify({
              rating: Number(document.getElementById('revRating').value),
              title: document.getElementById('revTitle').value,
              comment: document.getElementById('revComment').value,
            }),
          });
          ShopUI.showToast(res.message, 'success');
          loadReviews(pid, avg, count);
        } catch (err) {
          ShopUI.showToast(err.message, 'error');
        }
      });
    } else {
      formBox.innerHTML = `
        <div class="card" style="background:var(--surface-alt);font-size:0.88rem;color:var(--text-secondary);">
          Only verified buyers who have purchased this product can submit a review.
        </div>
      `;
    }

    document.getElementById('reviewsList').innerHTML = reviews.length
      ? reviews
          .map(
            (r) => `
            <div style="padding:14px 0;border-bottom:1px solid var(--border);">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${ShopUI.escapeHtml(r.user_name)}</strong>
                <span style="font-size:0.78rem;color:var(--muted);">${new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <div class="stars" style="margin:4px 0;">${ShopUI.renderStars(r.rating)}</div>
              ${r.title ? `<div style="font-weight:700;margin-bottom:4px;">${ShopUI.escapeHtml(r.title)}</div>` : ''}
              <p style="margin:0;color:var(--text-secondary);font-size:0.92rem;">${ShopUI.escapeHtml(r.comment)}</p>
            </div>
          `
          )
          .join('')
      : '<p style="color:var(--muted);">No written reviews yet.</p>';
  }
});
