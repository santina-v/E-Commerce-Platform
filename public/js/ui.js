/**
 * Shared UI Shell: Sticky Header, Category Strip, Autocomplete, Footer, Toasts & Product Cards
 */
(function () {
  function ensureToastContainer() {
    let box = document.getElementById('toastContainer');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toastContainer';
      box.className = 'toast-container';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    return box;
  }

  function showToast(message, type = 'info') {
    const box = ensureToastContainer();
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', 'status');
    el.textContent = message;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function renderStars(rating) {
    const full = Math.round(Number(rating) || 0);
    return '★'.repeat(Math.min(5, Math.max(0, full))) + '☆'.repeat(Math.max(0, 5 - full));
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const CATEGORY_THEMES = {
    electronics: { bg: '#e0f2fe', fg: '#0369a1', icon: '💻' },
    'laptops-monitors': { bg: '#e0f2fe', fg: '#0369a1', icon: '🖥️' },
    'audio-headphones': { bg: '#ede9fe', fg: '#6d28d9', icon: '🎧' },
    mobiles: { bg: '#dbeafe', fg: '#1d4ed8', icon: '📱' },
    smartphones: { bg: '#dbeafe', fg: '#1d4ed8', icon: '📱' },
    'mobile-accessories': { bg: '#e0e7ff', fg: '#4338ca', icon: '🔌' },
    fashion: { bg: '#fce7f3', fg: '#be185d', icon: '👕' },
    apparel: { bg: '#fce7f3', fg: '#be185d', icon: '👕' },
    'footwear-bags': { bg: '#fae8ff', fg: '#a21caf', icon: '👟' },
    'home-kitchen': { bg: '#fef3c7', fg: '#b45309', icon: '🍳' },
    books: { bg: '#dcfce7', fg: '#15803d', icon: '📚' },
    beauty: { bg: '#ffe4e6', fg: '#be123c', icon: '✨' },
    sports: { bg: '#ccfbf1', fg: '#0f766e', icon: '🏋️' },
    toys: { bg: '#fef9c3', fg: '#a16207', icon: '🧩' },
    grocery: { bg: '#ecfccb', fg: '#4d7c0f', icon: '🛒' },
    appliances: { bg: '#f1f5f9', fg: '#334155', icon: '🏠' },
  };

  function getInitials(title) {
    const words = String(title || 'SP').trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return (words[0] || 'SP').slice(0, 2).toUpperCase();
  }

  function makeCategoryPlaceholderSvg(title, categorySlug = 'electronics') {
    const theme = CATEGORY_THEMES[categorySlug] || { bg: '#f1f5f9', fg: '#0f766e', icon: 'SP' };
    const initials = getInitials(title);
    const label = String(categorySlug || 'product').replace(/-/g, ' ').toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
      <rect width="300" height="300" rx="16" fill="${theme.bg}"/>
      <circle cx="150" cy="128" r="54" fill="#ffffff" stroke="${theme.fg}" stroke-width="3" opacity="0.95"/>
      <text x="150" y="142" text-anchor="middle" font-size="38" font-weight="800" fill="${theme.fg}" font-family="Arial, sans-serif">${escapeHtml(initials)}</text>
      <text x="150" y="218" text-anchor="middle" font-size="13" font-weight="700" letter-spacing="1.5" fill="${theme.fg}" font-family="Arial, sans-serif">${escapeHtml(label)}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function handleImgError(imgEl, title, categorySlug) {
    imgEl.onerror = null;
    imgEl.src = makeCategoryPlaceholderSvg(title, categorySlug);
  }

  function renderProductCard(p) {
    const slug = p.slug || '';
    const catSlug = p.category_slug || 'electronics';
    const img = (p.images && p.images[0]) || (slug ? `/images/products/${slug}.jpg` : makeCategoryPlaceholderSvg(p.name, catSlug));
    const safeTitleAttr = escapeHtml(p.name).replace(/'/g, '&#39;');
    const safeCatAttr = escapeHtml(catSlug).replace(/'/g, '&#39;');
    const stockHtml =
      p.stock === 0
        ? '<span class="stock-note stock-out">Out of Stock</span>'
        : p.stock <= 5
        ? `<span class="stock-note stock-low">Only ${p.stock} left</span>`
        : '<span class="stock-note stock-in">In Stock</span>';

    return `
      <article class="product-card">
        <div class="product-card-media">
          <a href="/product.html?id=${p.id}" aria-label="${escapeHtml(p.name)}">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" width="300" height="300" loading="lazy" onerror="ShopUI.handleImgError(this, '${safeTitleAttr}', '${safeCatAttr}')" />
          </a>
          ${p.discount_percent > 0 ? `<span class="discount-badge">${p.discount_percent}% OFF</span>` : ''}
          <button class="wishlist-btn" type="button" data-wishlist-id="${p.id}" aria-label="Save ${escapeHtml(p.name)} to wishlist" title="Add to Wishlist">♥</button>
        </div>
        <div class="product-card-body">
          <div class="product-brand">${escapeHtml(p.brand)}</div>
          <a class="product-title" href="/product.html?id=${p.id}">${escapeHtml(p.name)}</a>
          <div class="rating-row" aria-label="Rated ${p.rating_avg} out of 5">
            <span class="stars">${renderStars(p.rating_avg)}</span>
            <span>${p.rating_avg}</span>
            <span class="rating-count">(${p.rating_count})</span>
          </div>
          ${stockHtml}
          <div class="price-row">
            <span class="price-current">${ShopAPI.formatCurrency(p.price)}</span>
            ${p.mrp > p.price ? `<span class="price-mrp">${ShopAPI.formatCurrency(p.mrp)}</span>` : ''}
          </div>
          <button class="btn btn-primary btn-sm btn-block" type="button" data-add-cart="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>
            ${p.stock === 0 ? 'Unavailable' : 'Add to Cart'}
          </button>
        </div>
      </article>
    `;
  }

  function renderSkeletons(container, count = 8) {
    container.innerHTML = Array.from({ length: count })
      .map(
        () => `
        <div class="product-card" aria-hidden="true">
          <div class="skeleton" style="aspect-ratio:1/1;"></div>
          <div class="product-card-body">
            <div class="skeleton" style="height:12px;width:40%;"></div>
            <div class="skeleton" style="height:18px;width:90%;"></div>
            <div class="skeleton" style="height:14px;width:60%;"></div>
            <div class="skeleton" style="height:32px;width:100%;margin-top:8px;"></div>
          </div>
        </div>
      `
      )
      .join('');
  }

  async function initShell() {
    const user = ShopAPI.getUser();
    const headerHost = document.getElementById('siteHeader');
    const footerHost = document.getElementById('siteFooter');

    if (headerHost) {
      headerHost.innerHTML = `
        <header class="site-header">
          <div class="header-main">
            <a href="/" class="brand-logo" aria-label="ShopSphere Home">
              <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <circle cx="16" cy="16" r="14" stroke="#2dd4bf" stroke-width="2.5"/>
                <ellipse cx="16" cy="16" rx="6" ry="14" stroke="#2dd4bf" stroke-width="1.8"/>
                <path d="M2 16h28" stroke="#2dd4bf" stroke-width="1.8"/>
              </svg>
              <span>Shop<em>Sphere</em></span>
            </a>

            <form class="search-wrapper" id="globalSearchForm" role="search">
              <label for="headerCatSelect" class="sr-only">Category</label>
              <select id="headerCatSelect" class="search-cat-select" aria-label="Filter search by category">
                <option value="">All</option>
              </select>
              <label for="globalSearchInput" class="sr-only">Search products</label>
              <input id="globalSearchInput" class="search-input" type="search" placeholder="Search electronics, fashion, home & more..." autocomplete="off" />
              <button class="search-submit-btn" type="submit">Search</button>
              <div id="autocompleteDropdown" class="autocomplete-dropdown" role="listbox"></div>
            </form>

            <nav class="header-actions" aria-label="Account and Cart">
              <a href="/wishlist.html" class="header-link">♥ <span class="hide-sm">Wishlist</span></a>
              <div class="account-menu-wrap">
                <button type="button" class="header-link" id="accountMenuBtn" aria-expanded="false">
                  👤 <span>${user ? escapeHtml(user.name.split(' ')[0]) : 'Sign In'} ▾</span>
                </button>
                <div class="account-dropdown" id="accountDropdown">
                  ${
                    user
                      ? `
                      <div style="padding:8px 14px;font-size:0.8rem;color:var(--muted);">Signed in as <strong>${escapeHtml(user.name)}</strong></div>
                      <div class="divider"></div>
                      <a href="/profile.html">My Profile & Addresses</a>
                      <a href="/orders.html">My Orders</a>
                      <a href="/wishlist.html">My Wishlist</a>
                      ${user.role === 'admin' ? '<a href="/admin.html">Admin Dashboard</a>' : ''}
                      <div class="divider"></div>
                      <button type="button" id="logoutBtn">Sign Out</button>
                    `
                      : `
                      <a href="/login.html">Sign In</a>
                      <a href="/register.html">Create Account</a>
                    `
                  }
                </div>
              </div>
              <a href="/cart.html" class="header-link" aria-label="Shopping Cart">
                🛒 <span>Cart</span> <span class="cart-badge" id="cartBadge">0</span>
              </a>
            </nav>
          </div>
          <nav class="header-subnav" aria-label="Popular Categories">
            <div class="subnav-inner" id="subnavCategories">
              <a href="/products.html?deals=true" class="subnav-link">🔥 Today's Deals</a>
              <a href="/products.html?sort=popularity" class="subnav-link">⭐ Best Sellers</a>
            </div>
          </nav>
        </header>
      `;

      // Load categories into dropdown & subnav
      try {
        const { tree } = await ShopAPI.apiFetch('/api/categories');
        const select = document.getElementById('headerCatSelect');
        const subnav = document.getElementById('subnavCategories');
        const currentCat = new URLSearchParams(window.location.search).get('category') || '';

        tree.forEach((cat) => {
          const opt = document.createElement('option');
          opt.value = cat.slug;
          opt.textContent = cat.name;
          if (currentCat === cat.slug) opt.selected = true;
          select.appendChild(opt);

          const link = document.createElement('a');
          link.href = `/products.html?category=${cat.slug}`;
          link.className = `subnav-link ${currentCat === cat.slug ? 'active' : ''}`;
          link.textContent = cat.name;
          subnav.appendChild(link);
        });
      } catch {
        // Ignore if offline
      }

      // Account menu toggle
      const accBtn = document.getElementById('accountMenuBtn');
      const accDrop = document.getElementById('accountDropdown');
      accBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = accDrop.classList.toggle('open');
        accBtn.setAttribute('aria-expanded', String(open));
      });
      document.addEventListener('click', () => accDrop.classList.remove('open'));

      const logoutBtn = document.getElementById('logoutBtn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
          ShopAPI.clearAuth();
          showToast('Signed out successfully.', 'success');
          setTimeout(() => { window.location.href = '/'; }, 500);
        });
      }

      // Search submit
      const searchForm = document.getElementById('globalSearchForm');
      const searchInput = document.getElementById('globalSearchInput');
      const acDrop = document.getElementById('autocompleteDropdown');

      const existingQ = new URLSearchParams(window.location.search).get('q');
      if (existingQ) searchInput.value = existingQ;

      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (searchInput.value.trim()) params.set('q', searchInput.value.trim());
        const cat = document.getElementById('headerCatSelect').value;
        if (cat) params.set('category', cat);
        window.location.href = `/products.html?${params.toString()}`;
      });

      // Debounced autocomplete
      let acTimer = null;
      searchInput.addEventListener('input', () => {
        clearTimeout(acTimer);
        const q = searchInput.value.trim();
        if (!q) {
          acDrop.classList.remove('open');
          acDrop.innerHTML = '';
          return;
        }
        acTimer = setTimeout(async () => {
          try {
            const { suggestions } = await ShopAPI.apiFetch(`/api/products/autocomplete?q=${encodeURIComponent(q)}`);
            if (!suggestions.length) {
              acDrop.classList.remove('open');
              return;
            }
            acDrop.innerHTML = suggestions
              .map((s) =>
                s.type === 'category'
                  ? `<a class="ac-item" href="/products.html?category=${s.slug}">
                      <div class="ac-meta"><div class="ac-title">${escapeHtml(s.label)}</div><div class="ac-sub">Category</div></div>
                    </a>`
                  : `<a class="ac-item" href="/product.html?id=${s.id}">
                      <img src="${escapeHtml(s.image)}" alt="" width="36" height="36" onerror="ShopUI.handleImgError(this, '${escapeHtml(s.label).replace(/'/g, '&#39;')}', 'electronics')" />
                      <div class="ac-meta"><div class="ac-title">${escapeHtml(s.label)}</div><div class="ac-sub">${escapeHtml(s.sublabel)}</div></div>
                      <div class="ac-price">${ShopAPI.formatCurrency(s.price)}</div>
                    </a>`
              )
              .join('');
            acDrop.classList.add('open');
          } catch {
            acDrop.classList.remove('open');
          }
        }, 220);
      });

      document.addEventListener('click', (e) => {
        if (!searchForm.contains(e.target)) acDrop.classList.remove('open');
      });

      ShopAPI.updateCartBadge();
    }

    if (footerHost) {
      footerHost.innerHTML = `
        <footer class="site-footer">
          <div class="container">
            <div class="footer-grid">
              <div>
                <h4>ShopSphere</h4>
                <p style="font-size:0.85rem;color:#94a3b8;margin:0;">Your modern marketplace for electronics, fashion, home essentials, and everyday staples.</p>
              </div>
              <div>
                <h4>Shop</h4>
                <a href="/products.html?deals=true">Today's Deals</a>
                <a href="/products.html?sort=popularity">Best Sellers</a>
                <a href="/products.html?category=electronics">Electronics</a>
                <a href="/products.html?category=fashion">Fashion</a>
              </div>
              <div>
                <h4>Your Account</h4>
                <a href="/profile.html">Profile & Addresses</a>
                <a href="/orders.html">Track Orders</a>
                <a href="/wishlist.html">Wishlist</a>
                <a href="/cart.html">Shopping Cart</a>
              </div>
              <div>
                <h4>Policies & Perks</h4>
                <a href="/products.html">Free Delivery on ₹499+</a>
                <a href="/orders.html">Easy Order Cancellation</a>
                <a href="/login.html">Verified Buyer Reviews</a>
              </div>
            </div>
            <div class="footer-bottom">
              <span>© ${new Date().getFullYear()} ShopSphere Marketplace. Original demo store.</span>
              <span>Coupons: WELCOME10 · FESTIVE15 · SPHERE20 · FLAT250</span>
            </div>
          </div>
        </footer>
      `;
    }

    // Global delegated handler for Add to Cart & Wishlist buttons inside product cards
    document.body.addEventListener('click', async (e) => {
      const addBtn = e.target.closest('[data-add-cart]');
      if (addBtn) {
        const id = Number(addBtn.dataset.addCart);
        addBtn.disabled = true;
        try {
          const { product } = await ShopAPI.apiFetch(`/api/products/${id}`);
          await ShopAPI.addToCart(product, 1);
          showToast(`Added "${product.name}" to cart!`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          addBtn.disabled = false;
        }
      }

      const wishBtn = e.target.closest('[data-wishlist-id]');
      if (wishBtn) {
        if (!ShopAPI.isLoggedIn()) {
          showToast('Please sign in to save items to your wishlist.', 'error');
          return;
        }
        const productId = Number(wishBtn.dataset.wishlistId);
        try {
          const res = await ShopAPI.apiFetch('/api/wishlist/toggle', {
            method: 'POST',
            body: JSON.stringify({ productId }),
          });
          wishBtn.classList.toggle('active', res.wishlisted);
          showToast(res.message, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  }

  window.ShopUI = {
    initShell,
    showToast,
    renderStars,
    renderProductCard,
    renderSkeletons,
    escapeHtml,
    makeCategoryPlaceholderSvg,
    handleImgError,
  };
})();
