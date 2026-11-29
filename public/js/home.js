document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  // Hero Carousel
  const slidesEl = document.getElementById('heroSlides');
  const dotsEl = document.getElementById('heroDots');
  const totalSlides = slidesEl.children.length;
  let activeSlide = 0;

  function goToSlide(idx) {
    activeSlide = (idx + totalSlides) % totalSlides;
    slidesEl.style.transform = `translateX(-${activeSlide * 100}%)`;
    Array.from(dotsEl.children).forEach((d, i) => d.classList.toggle('active', i === activeSlide));
  }

  for (let i = 0; i < totalSlides; i++) {
    const dot = document.createElement('button');
    dot.className = `hero-dot ${i === 0 ? 'active' : ''}`;
    dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
    dot.addEventListener('click', () => goToSlide(i));
    dotsEl.appendChild(dot);
  }
  setInterval(() => goToSlide(activeSlide + 1), 5500);

  // Render skeletons while fetching
  const dealsGrid = document.getElementById('dealsGrid');
  const bestGrid = document.getElementById('bestSellersGrid');
  const recGrid = document.getElementById('recommendedGrid');
  ShopUI.renderSkeletons(dealsGrid, 4);
  ShopUI.renderSkeletons(bestGrid, 4);
  ShopUI.renderSkeletons(recGrid, 4);

  try {
    const [{ tree }, dealsData, bestData, recData] = await Promise.all([
      ShopAPI.apiFetch('/api/categories'),
      ShopAPI.apiFetch('/api/products?deals=true&limit=8'),
      ShopAPI.apiFetch('/api/products?sort=popularity&limit=8'),
      ShopAPI.apiFetch('/api/products?sort=rating&limit=8'),
    ]);

    document.getElementById('categoryGrid').innerHTML = tree
      .map((c) => {
        const imgSrc = c.image || ShopUI.makeCategoryPlaceholderSvg(c.name, c.slug);
        return `
        <a href="/products.html?category=${c.slug}" class="category-tile">
          <img src="${imgSrc}" alt="${ShopUI.escapeHtml(c.name)}" width="160" height="105" loading="lazy" />
          <div class="category-tile-body">
            <div class="category-tile-name">${ShopUI.escapeHtml(c.name)}</div>
            <div class="category-tile-count">${c.product_count} items</div>
          </div>
        </a>
      `;
      })
      .join('');

    dealsGrid.innerHTML = dealsData.products.map(ShopUI.renderProductCard).join('');
    bestGrid.innerHTML = bestData.products.map(ShopUI.renderProductCard).join('');
    recGrid.innerHTML = recData.products.map(ShopUI.renderProductCard).join('');
  } catch (err) {
    ShopUI.showToast(err.message, 'error');
  }
});
