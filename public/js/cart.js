document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  const host = document.getElementById('cartHost');
  let activeCoupon = sessionStorage.getItem('shopsphere_coupon') || '';

  async function loadCart() {
    try {
      let items = [];
      let savedForLater = [];
      let summary = null;

      if (ShopAPI.isLoggedIn()) {
        const qs = activeCoupon ? `?coupon=${encodeURIComponent(activeCoupon)}` : '';
        const data = await ShopAPI.apiFetch(`/api/cart${qs}`);
        items = data.items || [];
        savedForLater = data.savedForLater || [];
        summary = data.summary;
      } else {
        items = ShopAPI.getGuestCart();
        const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
        const shippingFee = subtotal >= 499 || subtotal === 0 ? 0 : 49;
        summary = {
          subtotal,
          discountAmount: 0,
          shippingFee,
          total: subtotal + shippingFee,
          appliedCoupon: null,
          couponError: null,
          freeShippingThreshold: 499,
        };
      }

      ShopAPI.updateCartBadge(items);

      if (items.length === 0 && savedForLater.length === 0) {
        host.innerHTML = `
          <div class="empty-state">
            <h3>Your ShopSphere cart is empty</h3>
            <p>Explore today's deals and add items to get started.</p>
            <a href="/products.html" class="btn btn-primary">Shop Now</a>
          </div>
        `;
        return;
      }

      const remainingForFree = Math.max(0, (summary.freeShippingThreshold || 499) - (summary.subtotal - summary.discountAmount));

      host.innerHTML = `
        <div class="two-col-layout">
          <div>
            <div class="card">
              <h2 style="margin-top:0;font-size:1.15rem;">Cart Items (${items.reduce((s, i) => s + i.quantity, 0)})</h2>
              ${
                items.length === 0
                  ? '<p style="color:var(--muted);">No active items in cart. Move saved items below or browse products.</p>'
                  : items
                      .map(
                        (item) => `
                    <div class="cart-item-row">
                      <a href="/product.html?id=${item.product_id}">
                        <img src="${ShopUI.escapeHtml(item.image || ShopUI.makeCategoryPlaceholderSvg(item.name, 'electronics'))}" alt="${ShopUI.escapeHtml(item.name)}" width="90" height="90" loading="lazy" onerror="ShopUI.handleImgError(this, '${ShopUI.escapeHtml(item.name).replace(/'/g, '&#39;')}', 'electronics')" />
                      </a>
                      <div>
                        <div class="product-brand">${ShopUI.escapeHtml(item.brand || '')}</div>
                        <a href="/product.html?id=${item.product_id}" style="font-weight:700;">${ShopUI.escapeHtml(item.name)}</a>
                        <div style="margin:6px 0;">
                          <strong>${ShopAPI.formatCurrency(item.price)}</strong>
                          ${item.mrp > item.price ? `<span class="price-mrp">${ShopAPI.formatCurrency(item.mrp)}</span>` : ''}
                        </div>
                        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:8px;">
                          <div class="qty-stepper">
                            <button type="button" data-qty-delta="-1" data-pid="${item.product_id}">-</button>
                            <span>${item.quantity}</span>
                            <button type="button" data-qty-delta="1" data-pid="${item.product_id}">+</button>
                          </div>
                          ${
                            ShopAPI.isLoggedIn()
                              ? `<button type="button" class="btn btn-outline btn-sm" data-save-later="${item.product_id}">Save for Later</button>`
                              : ''
                          }
                          <button type="button" class="btn btn-outline btn-sm" style="color:var(--danger);" data-remove-pid="${item.product_id}">Remove</button>
                        </div>
                      </div>
                      <div style="font-weight:800;font-size:1.05rem;">
                        ${ShopAPI.formatCurrency(item.price * item.quantity)}
                      </div>
                    </div>
                  `
                      )
                      .join('')
              }
            </div>

            ${
              savedForLater.length > 0
                ? `
                <div class="card" style="margin-top:20px;">
                  <h3 style="margin-top:0;">Saved for Later (${savedForLater.length})</h3>
                  ${savedForLater
                    .map(
                      (item) => `
                      <div class="cart-item-row">
                        <img src="${ShopUI.escapeHtml(item.image)}" alt="${ShopUI.escapeHtml(item.name)}" />
                        <div>
                          <a href="/product.html?id=${item.product_id}" style="font-weight:700;">${ShopUI.escapeHtml(item.name)}</a>
                          <div style="margin:4px 0;"><strong>${ShopAPI.formatCurrency(item.price)}</strong></div>
                          <div style="display:flex;gap:10px;margin-top:8px;">
                            <button type="button" class="btn btn-primary btn-sm" data-move-cart="${item.product_id}">Move to Cart</button>
                            <button type="button" class="btn btn-outline btn-sm" data-remove-pid="${item.product_id}">Remove</button>
                          </div>
                        </div>
                        <div></div>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              `
                : ''
            }
          </div>

          <!-- Price Summary -->
          <aside class="card">
            <h2 style="margin-top:0;font-size:1.15rem;">Order Summary</h2>
            <div style="background:var(--surface-alt);padding:10px 12px;border-radius:var(--radius-sm);font-size:0.84rem;margin-bottom:16px;">
              ${
                remainingForFree === 0 && items.length > 0
                  ? '✅ Your order qualifies for <strong>FREE Standard Delivery</strong>!'
                  : `Add <strong>${ShopAPI.formatCurrency(remainingForFree)}</strong> more for FREE Standard Delivery.`
              }
            </div>

            ${
              ShopAPI.isLoggedIn()
                ? `
                <form id="couponForm" style="display:flex;gap:8px;margin-bottom:10px;">
                  <input id="couponInput" class="form-control" placeholder="Coupon (e.g. WELCOME10)" value="${ShopUI.escapeHtml(activeCoupon)}" />
                  <button type="submit" class="btn btn-outline">Apply</button>
                </form>
                ${summary.couponError ? `<div class="form-error" style="margin-bottom:10px;">${ShopUI.escapeHtml(summary.couponError)}</div>` : ''}
                ${summary.appliedCoupon ? `<div style="color:var(--success);font-size:0.84rem;margin-bottom:10px;">Applied <strong>${summary.appliedCoupon}</strong> (-${ShopAPI.formatCurrency(summary.discountAmount)})</div>` : ''}
              `
                : `<p style="font-size:0.82rem;color:var(--muted);">Sign in at checkout to apply coupon codes.</p>`
            }

            <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
              <span>Subtotal</span><span>${ShopAPI.formatCurrency(summary.subtotal)}</span>
            </div>
            ${
              summary.discountAmount > 0
                ? `<div style="display:flex;justify-content:space-between;margin-bottom:8px;color:var(--success);">
                    <span>Coupon Discount</span><span>-${ShopAPI.formatCurrency(summary.discountAmount)}</span>
                  </div>`
                : ''
            }
            <div style="display:flex;justify-content:space-between;margin-bottom:12px;">
              <span>Shipping</span><span>${summary.shippingFee === 0 ? 'FREE' : ShopAPI.formatCurrency(summary.shippingFee)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:1.2rem;font-weight:800;border-top:1px solid var(--border);padding-top:12px;margin-bottom:16px;">
              <span>Total</span><span>${ShopAPI.formatCurrency(summary.total)}</span>
            </div>

            <button type="button" id="checkoutBtn" class="btn btn-primary btn-lg btn-block" ${items.length === 0 ? 'disabled' : ''}>
              Proceed to Checkout
            </button>
          </aside>
        </div>
      `;

      attachHandlers(items);
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  }

  function attachHandlers(items) {
    const couponForm = document.getElementById('couponForm');
    if (couponForm) {
      couponForm.addEventListener('submit', (e) => {
        e.preventDefault();
        activeCoupon = document.getElementById('couponInput').value.trim().toUpperCase();
        sessionStorage.setItem('shopsphere_coupon', activeCoupon);
        loadCart();
      });
    }

    document.querySelectorAll('[data-qty-delta]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = Number(btn.dataset.pid);
        const delta = Number(btn.dataset.qtyDelta);
        const item = items.find((i) => i.product_id === pid);
        if (!item) return;
        const nextQty = item.quantity + delta;

        if (ShopAPI.isLoggedIn()) {
          await ShopAPI.apiFetch(`/api/cart/items/${pid}`, {
            method: 'PUT',
            body: JSON.stringify({ quantity: nextQty }),
          });
        } else {
          const guest = ShopAPI.getGuestCart();
          const target = guest.find((g) => g.product_id === pid);
          if (target) {
            if (nextQty <= 0) {
              ShopAPI.saveGuestCart(guest.filter((g) => g.product_id !== pid));
            } else {
              target.quantity = Math.min(target.stock || 99, nextQty);
              ShopAPI.saveGuestCart(guest);
            }
          }
        }
        loadCart();
      });
    });

    document.querySelectorAll('[data-remove-pid]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = Number(btn.dataset.removePid);
        if (ShopAPI.isLoggedIn()) {
          await ShopAPI.apiFetch(`/api/cart/items/${pid}`, { method: 'DELETE' });
        } else {
          ShopAPI.saveGuestCart(ShopAPI.getGuestCart().filter((g) => g.product_id !== pid));
        }
        ShopUI.showToast('Item removed.', 'info');
        loadCart();
      });
    });

    document.querySelectorAll('[data-save-later]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = Number(btn.dataset.saveLater);
        await ShopAPI.apiFetch(`/api/cart/items/${pid}`, {
          method: 'PUT',
          body: JSON.stringify({ savedForLater: true }),
        });
        ShopUI.showToast('Saved for later.', 'info');
        loadCart();
      });
    });

    document.querySelectorAll('[data-move-cart]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = Number(btn.dataset.moveCart);
        await ShopAPI.apiFetch(`/api/cart/items/${pid}`, {
          method: 'PUT',
          body: JSON.stringify({ savedForLater: false }),
        });
        ShopUI.showToast('Moved to cart.', 'success');
        loadCart();
      });
    });

    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', () => {
        if (!ShopAPI.isLoggedIn()) {
          window.location.href = `/login.html?redirect=${encodeURIComponent('/checkout.html')}`;
        } else {
          window.location.href = '/checkout.html';
        }
      });
    }
  }

  loadCart();
});
