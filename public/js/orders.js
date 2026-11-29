document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  if (!ShopAPI.isLoggedIn()) {
    window.location.href = `/login.html?redirect=${encodeURIComponent('/orders.html')}`;
    return;
  }

  const host = document.getElementById('ordersHost');
  const STEPS = ['PLACED', 'PACKED', 'SHIPPED', 'DELIVERED'];

  function renderTimeline(status) {
    if (status === 'CANCELLED') {
      return `
        <div class="order-timeline">
          <div class="timeline-step cancelled"><div class="timeline-dot"></div>CANCELLED</div>
        </div>
      `;
    }
    const idx = STEPS.indexOf(status);
    return `
      <div class="order-timeline">
        ${STEPS.map(
          (s, i) => `
          <div class="timeline-step ${i <= idx ? 'reached' : ''}">
            <div class="timeline-dot"></div>
            ${s}
          </div>
        `
        ).join('')}
      </div>
    `;
  }

  async function loadOrders() {
    try {
      const { orders } = await ShopAPI.apiFetch('/api/orders');
      if (!orders.length) {
        host.innerHTML = `
          <div class="empty-state">
            <h3>No orders yet</h3>
            <p>Once you place an order, you can track its delivery status here.</p>
            <a href="/products.html" class="btn btn-primary">Start Shopping</a>
          </div>
        `;
        return;
      }

      host.innerHTML = orders
        .map(
          (o) => `
          <article class="card" style="margin-bottom:20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-bottom:1px solid var(--border);padding-bottom:12px;">
              <div>
                <strong>Order #${o.id}</strong> ·
                <span style="color:var(--muted);font-size:0.86rem;">${new Date(o.created_at).toLocaleString()}</span>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="badge badge-${o.status}">${o.status}</span>
                <strong>${ShopAPI.formatCurrency(o.total)}</strong>
                ${
                  ['PLACED', 'PACKED'].includes(o.status)
                    ? `<button type="button" class="btn btn-outline btn-sm" style="color:var(--danger);" data-cancel-id="${o.id}">Cancel Order</button>`
                    : ''
                }
              </div>
            </div>

            ${renderTimeline(o.status)}

            <div style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:12px;">
              <strong>Ship to:</strong> ${ShopUI.escapeHtml(o.address.full_name || '')}, ${ShopUI.escapeHtml(o.address.line1 || '')}, ${ShopUI.escapeHtml(o.address.city || '')} (${o.payment_method} · ${o.delivery_option})
            </div>

            ${(o.items || [])
              .map(
                (i) => `
                <div style="display:flex;align-items:center;gap:14px;padding:8px 0;border-top:1px solid var(--surface-alt);">
                  <img src="${ShopUI.escapeHtml(i.product_image || ShopUI.makeCategoryPlaceholderSvg(i.product_name, 'electronics'))}" alt="${ShopUI.escapeHtml(i.product_name)}" width="54" height="54" loading="lazy" style="width:54px;height:54px;object-fit:contain;background:#fff;border:1px solid var(--border);border-radius:6px;" onerror="ShopUI.handleImgError(this, '${ShopUI.escapeHtml(i.product_name).replace(/'/g, '&#39;')}', 'electronics')" />
                  <div style="flex:1;">
                    <a href="/product.html?id=${i.product_id}" style="font-weight:600;">${ShopUI.escapeHtml(i.product_name)}</a>
                    <div style="font-size:0.82rem;color:var(--muted);">Qty: ${i.quantity} × ${ShopAPI.formatCurrency(i.price)}</div>
                  </div>
                  <strong>${ShopAPI.formatCurrency(i.price * i.quantity)}</strong>
                </div>
              `
              )
              .join('')}
          </article>
        `
        )
        .join('');

      document.querySelectorAll('[data-cancel-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.dataset.cancelId);
          try {
            const res = await ShopAPI.apiFetch(`/api/orders/${id}/cancel`, { method: 'PUT' });
            ShopUI.showToast(res.message, 'success');
            loadOrders();
          } catch (err) {
            ShopUI.showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  }

  loadOrders();
});
