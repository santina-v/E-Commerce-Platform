document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  const params = new URLSearchParams(window.location.search);
  const state = {
    q: params.get('q') || '',
    category: params.get('category') || '',
    brand: params.get('brand') ? params.get('brand').split(',') : [],
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
    minRating: params.get('minRating') || '',
    inStock: params.get('inStock') === 'true',
    deals: params.get('deals') === 'true',
    sort: params.get('sort') || 'popularity',
    page: parseInt(params.get('page'), 10) || 1,
  };

  const catSelect = document.getElementById('filterCategory');
  const minPriceInput = document.getElementById('filterMinPrice');
  const maxPriceInput = document.getElementById('filterMaxPrice');
  const inStockCheck = document.getElementById('filterInStock');
  const dealsCheck = document.getElementById('filterDeals');
  const sortSelect = document.getElementById('sortSelect');
  const grid = document.getElementById('listingGrid');
  const summaryEl = document.getElementById('resultsSummary');
  const paginationEl = document.getElementById('paginationControls');
  const brandListEl = document.getElementById('brandFilterList');

  // Populate category select
  try {
    const { tree } = await ShopAPI.apiFetch('/api/categories');
    tree.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.slug;
      opt.textContent = `${c.name} (${c.product_count})`;
      catSelect.appendChild(opt);
      (c.children || []).forEach((sc) => {
        const subOpt = document.createElement('option');
        subOpt.value = sc.slug;
        subOpt.textContent = `  └ ${sc.name} (${sc.product_count})`;
        catSelect.appendChild(subOpt);
      });
    });
  } catch {
    // Non-fatal
  }

  // Sync initial UI state
  catSelect.value = state.category;
  minPriceInput.value = state.minPrice;
  maxPriceInput.value = state.maxPrice;
  inStockCheck.checked = state.inStock;
  dealsCheck.checked = state.deals;
  sortSelect.value = state.sort;
  if (state.minRating) {
    const radio = document.querySelector(`input[name="ratingFilter"][value="${state.minRating}"]`);
    if (radio) radio.checked = true;
  }

  async function loadProducts() {
    ShopUI.renderSkeletons(grid, 8);

    const qs = new URLSearchParams();
    if (state.q) qs.set('q', state.q);
    if (state.category) qs.set('category', state.category);
    if (state.brand.length) qs.set('brand', state.brand.join(','));
    if (state.minPrice) qs.set('minPrice', state.minPrice);
    if (state.maxPrice) qs.set('maxPrice', state.maxPrice);
    if (state.minRating) qs.set('minRating', state.minRating);
    if (state.inStock) qs.set('inStock', 'true');
    if (state.deals) qs.set('deals', 'true');
    if (state.sort) qs.set('sort', state.sort);
    qs.set('page', String(state.page));
    qs.set('limit', '12');

    window.history.replaceState({}, '', `/products.html?${qs.toString()}`);

    try {
      const data = await ShopAPI.apiFetch(`/api/products?${qs.toString()}`);
      const { products, pagination, facets } = data;

      summaryEl.textContent = `Showing ${products.length} of ${pagination.total} products${state.q ? ` for "${state.q}"` : ''}`;

      // Render brand checkboxes
      brandListEl.innerHTML = (facets.brands || [])
        .map(
          (b) => `
          <label class="filter-option">
            <input type="checkbox" class="brand-cb" value="${ShopUI.escapeHtml(b)}" ${state.brand.includes(b) ? 'checked' : ''} />
            ${ShopUI.escapeHtml(b)}
          </label>
        `
        )
        .join('');

      if (products.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h3>No products match your filters</h3>
            <p>Try clearing some filters or searching with a broader keyword.</p>
            <button type="button" class="btn btn-primary" onclick="document.getElementById('clearFiltersBtn').click()">Reset Filters</button>
          </div>
        `;
      } else {
        grid.innerHTML = products.map(ShopUI.renderProductCard).join('');
      }

      // Render Pagination
      const pagesHtml = [];
      pagesHtml.push(`<button class="page-btn" ${!pagination.hasPrev ? 'disabled' : ''} data-page="${pagination.page - 1}">‹</button>`);
      for (let i = 1; i <= pagination.totalPages; i++) {
        pagesHtml.push(`<button class="page-btn ${i === pagination.page ? 'active' : ''}" data-page="${i}">${i}</button>`);
      }
      pagesHtml.push(`<button class="page-btn" ${!pagination.hasNext ? 'disabled' : ''} data-page="${pagination.page + 1}">›</button>`);
      paginationEl.innerHTML = pagination.totalPages > 1 ? pagesHtml.join('') : '';
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  }

  // Filter Event Listeners
  catSelect.addEventListener('change', () => { state.category = catSelect.value; state.page = 1; loadProducts(); });
  document.getElementById('applyPriceBtn').addEventListener('click', () => {
    state.minPrice = minPriceInput.value;
    state.maxPrice = maxPriceInput.value;
    state.page = 1;
    loadProducts();
  });
  document.querySelectorAll('input[name="ratingFilter"]').forEach((r) => {
    r.addEventListener('change', () => { state.minRating = r.value; state.page = 1; loadProducts(); });
  });
  inStockCheck.addEventListener('change', () => { state.inStock = inStockCheck.checked; state.page = 1; loadProducts(); });
  dealsCheck.addEventListener('change', () => { state.deals = dealsCheck.checked; state.page = 1; loadProducts(); });
  sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; state.page = 1; loadProducts(); });

  brandListEl.addEventListener('change', () => {
    state.brand = Array.from(document.querySelectorAll('.brand-cb:checked')).map((c) => c.value);
    state.page = 1;
    loadProducts();
  });

  paginationEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-page]');
    if (!btn || btn.disabled) return;
    state.page = Number(btn.dataset.page);
    loadProducts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('clearFiltersBtn').addEventListener('click', () => {
    window.location.href = '/products.html';
  });

  loadProducts();
});
