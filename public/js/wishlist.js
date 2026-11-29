document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  const grid = document.getElementById('wishlistGrid');
  if (!ShopAPI.isLoggedIn()) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;">
        <h3>Sign in to view your Wishlist</h3>
        <p>Save your favorite products across devices.</p>
        <a href="/login.html?redirect=/wishlist.html" class="btn btn-primary">Sign In</a>
      </div>
    `;
    return;
  }

  async function loadWishlist() {
    ShopUI.renderSkeletons(grid, 4);
    try {
      const { items } = await ShopAPI.apiFetch('/api/wishlist');
      if (!items.length) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h3>Your wishlist is empty</h3>
            <p>Tap the heart icon on any product to save it for later.</p>
            <a href="/products.html" class="btn btn-primary">Discover Products</a>
          </div>
        `;
        return;
      }

      grid.innerHTML = items.map(ShopUI.renderProductCard).join('');
      grid.querySelectorAll('[data-wishlist-id]').forEach((btn) => {
        btn.classList.add('active');
        btn.addEventListener('click', () => setTimeout(loadWishlist, 250));
      });
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  }

  loadWishlist();
});
