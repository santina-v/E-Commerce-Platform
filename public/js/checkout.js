document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  if (!ShopAPI.isLoggedIn()) {
    window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return;
  }

  const isBuyNow = new URLSearchParams(window.location.search).get('mode') === 'buynow';
  const buyNowItem = isBuyNow ? JSON.parse(sessionStorage.getItem('shopsphere_buynow') || 'null') : null;

  const host = document.getElementById('checkoutHost');
  const state = {
    step: 1,
    addresses: [],
    selectedAddressId: null,
    deliveryOption: 'STANDARD',
    paymentMethod: 'CARD',
    couponCode: sessionStorage.getItem('shopsphere_coupon') || '',
    cartData: null,
    placedOrder: null,
  };

  function updateStepper() {
    document.querySelectorAll('.step-pill').forEach((el) => {
      const s = Number(el.dataset.step);
      el.classList.toggle('active', s === state.step);
      el.classList.toggle('done', s < state.step);
    });
  }

  async function fetchContext() {
    const [{ addresses }, cartData] = await Promise.all([
      ShopAPI.apiFetch('/api/addresses'),
      isBuyNow
        ? Promise.resolve(null)
        : ShopAPI.apiFetch(
            `/api/cart?delivery=${state.deliveryOption}${state.couponCode ? `&coupon=${encodeURIComponent(state.couponCode)}` : ''}`
          ),
    ]);
    state.addresses = addresses;
    if (!state.selectedAddressId && addresses.length > 0) {
      const def = addresses.find((a) => a.is_default) || addresses[0];
      state.selectedAddressId = def.id;
    }
    state.cartData = cartData;
  }

  function renderStep() {
    updateStepper();

    if (state.step === 1) {
      host.innerHTML = `
        <div class="card">
          <h2 style="margin-top:0;">Select Delivery Address</h2>
          ${
            state.addresses.length === 0
              ? '<p style="color:var(--muted);">No saved addresses yet. Add one below.</p>'
              : state.addresses
                  .map(
                    (a) => `
                  <label class="card" style="display:flex;gap:12px;align-items:flex-start;margin-bottom:10px;cursor:pointer;border-color:${state.selectedAddressId === a.id ? 'var(--primary)' : 'var(--border)'};">
                    <input type="radio" name="addrRadio" value="${a.id}" ${state.selectedAddressId === a.id ? 'checked' : ''} style="margin-top:4px;" />
                    <div>
                      <strong>${ShopUI.escapeHtml(a.full_name)}</strong> · ${ShopUI.escapeHtml(a.phone)}
                      ${a.is_default ? '<span class="badge badge-DELIVERED" style="margin-left:6px;">Default</span>' : ''}
                      <div style="font-size:0.88rem;color:var(--text-secondary);margin-top:2px;">
                        ${ShopUI.escapeHtml(a.line1)}${a.line2 ? ', ' + ShopUI.escapeHtml(a.line2) : ''}, ${ShopUI.escapeHtml(a.city)}, ${ShopUI.escapeHtml(a.state)} - ${ShopUI.escapeHtml(a.postal_code)}
                      </div>
                    </div>
                  </label>
                `
                  )
                  .join('')
          }

          <details style="margin-top:16px;" ${state.addresses.length === 0 ? 'open' : ''}>
            <summary style="cursor:pointer;font-weight:700;color:var(--primary);">+ Add a New Address</summary>
            <form id="newAddrForm" style="margin-top:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
              <div class="form-group"><label>Full Name</label><input id="naName" class="form-control" required /></div>
              <div class="form-group"><label>Phone</label><input id="naPhone" class="form-control" required /></div>
              <div class="form-group" style="grid-column:1/-1;"><label>Address Line 1</label><input id="naLine1" class="form-control" required /></div>
              <div class="form-group"><label>City</label><input id="naCity" class="form-control" required /></div>
              <div class="form-group"><label>State</label><input id="naState" class="form-control" required /></div>
              <div class="form-group"><label>Postal Code</label><input id="naPin" class="form-control" required /></div>
              <div style="grid-column:1/-1;"><button type="submit" class="btn btn-outline">Save Address</button></div>
            </form>
          </details>

          <div style="margin-top:20px;display:flex;justify-content:flex-end;">
            <button type="button" id="toStep2Btn" class="btn btn-primary" ${!state.selectedAddressId ? 'disabled' : ''}>Continue to Delivery &amp; Payment →</button>
          </div>
        </div>
      `;

      document.querySelectorAll('input[name="addrRadio"]').forEach((r) => {
        r.addEventListener('change', () => {
          state.selectedAddressId = Number(r.value);
          renderStep();
        });
      });

      document.getElementById('newAddrForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await ShopAPI.apiFetch('/api/addresses', {
            method: 'POST',
            body: JSON.stringify({
              full_name: document.getElementById('naName').value,
              phone: document.getElementById('naPhone').value,
              line1: document.getElementById('naLine1').value,
              city: document.getElementById('naCity').value,
              state: document.getElementById('naState').value,
              postal_code: document.getElementById('naPin').value,
            }),
          });
          state.addresses.unshift(res.address);
          state.selectedAddressId = res.address.id;
          ShopUI.showToast('Address saved.', 'success');
          renderStep();
        } catch (err) {
          ShopUI.showToast(err.message, 'error');
        }
      });

      document.getElementById('toStep2Btn').addEventListener('click', () => {
        state.step = 2;
        renderStep();
      });
    } else if (state.step === 2) {
      host.innerHTML = `
        <div class="card">
          <h2 style="margin-top:0;">Delivery Speed</h2>
          <label class="card" style="display:flex;justify-content:space-between;margin-bottom:10px;cursor:pointer;">
            <span><input type="radio" name="delivOpt" value="STANDARD" ${state.deliveryOption === 'STANDARD' ? 'checked' : ''} /> <strong>Standard Delivery</strong> (3-5 days)</span>
            <strong>FREE above ₹499 (else ₹49)</strong>
          </label>
          <label class="card" style="display:flex;justify-content:space-between;margin-bottom:20px;cursor:pointer;">
            <span><input type="radio" name="delivOpt" value="EXPRESS" ${state.deliveryOption === 'EXPRESS' ? 'checked' : ''} /> <strong>Express Delivery</strong> (1-2 days)</span>
            <strong>₹129</strong>
          </label>

          <h2>Payment Method</h2>
          <label class="filter-option"><input type="radio" name="payOpt" value="CARD" ${state.paymentMethod === 'CARD' ? 'checked' : ''} /> Credit / Debit Card (Demo)</label>
          <label class="filter-option"><input type="radio" name="payOpt" value="UPI" ${state.paymentMethod === 'UPI' ? 'checked' : ''} /> UPI Instant Pay (Demo)</label>
          <label class="filter-option"><input type="radio" name="payOpt" value="COD" ${state.paymentMethod === 'COD' ? 'checked' : ''} /> Cash on Delivery</label>

          <div style="margin-top:24px;display:flex;justify-content:space-between;">
            <button type="button" id="back1Btn" class="btn btn-outline">← Back</button>
            <button type="button" id="toStep3Btn" class="btn btn-primary">Review Order →</button>
          </div>
        </div>
      `;

      document.getElementById('back1Btn').addEventListener('click', () => { state.step = 1; renderStep(); });
      document.getElementById('toStep3Btn').addEventListener('click', async () => {
        state.deliveryOption = document.querySelector('input[name="delivOpt"]:checked').value;
        state.paymentMethod = document.querySelector('input[name="payOpt"]:checked').value;
        await fetchContext();
        state.step = 3;
        renderStep();
      });
    } else if (state.step === 3) {
      const addr = state.addresses.find((a) => a.id === state.selectedAddressId);
      const items = isBuyNow ? [buyNowItem] : (state.cartData?.items || []);
      const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const summary = isBuyNow
        ? {
            subtotal,
            discountAmount: 0,
            shippingFee: state.deliveryOption === 'EXPRESS' ? 129 : subtotal >= 499 ? 0 : 49,
            total: subtotal + (state.deliveryOption === 'EXPRESS' ? 129 : subtotal >= 499 ? 0 : 49),
          }
        : state.cartData.summary;

      host.innerHTML = `
        <div class="two-col-layout">
          <div class="card">
            <h2 style="margin-top:0;">Review Items &amp; Shipping</h2>
            <div style="background:var(--surface-alt);padding:12px;border-radius:var(--radius-sm);margin-bottom:16px;font-size:0.9rem;">
              <strong>Deliver to:</strong> ${ShopUI.escapeHtml(addr.full_name)} (${ShopUI.escapeHtml(addr.phone)})<br/>
              ${ShopUI.escapeHtml(addr.line1)}, ${ShopUI.escapeHtml(addr.city)}, ${ShopUI.escapeHtml(addr.state)} - ${ShopUI.escapeHtml(addr.postal_code)}<br/>
              <strong>Method:</strong> ${state.deliveryOption} · <strong>Payment:</strong> ${state.paymentMethod}
            </div>

            ${items
              .map(
                (i) => `
                <div class="cart-item-row">
                  <img src="${ShopUI.escapeHtml(i.image)}" alt="${ShopUI.escapeHtml(i.name)}" />
                  <div>
                    <strong>${ShopUI.escapeHtml(i.name)}</strong>
                    <div style="color:var(--muted);font-size:0.86rem;">Qty: ${i.quantity} × ${ShopAPI.formatCurrency(i.price)}</div>
                  </div>
                  <strong>${ShopAPI.formatCurrency(i.price * i.quantity)}</strong>
                </div>
              `
              )
              .join('')}

            <div style="margin-top:16px;">
              <button type="button" id="back2Btn" class="btn btn-outline">← Change Delivery/Payment</button>
            </div>
          </div>

          <aside class="card">
            <h3 style="margin-top:0;">Final Summary</h3>
            <div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span>Subtotal</span><span>${ShopAPI.formatCurrency(summary.subtotal)}</span></div>
            ${summary.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:8px;color:var(--success);"><span>Discount</span><span>-${ShopAPI.formatCurrency(summary.discountAmount)}</span></div>` : ''}
            <div style="display:flex;justify-content:space-between;margin-bottom:12px;"><span>Shipping</span><span>${summary.shippingFee === 0 ? 'FREE' : ShopAPI.formatCurrency(summary.shippingFee)}</span></div>
            <div style="display:flex;justify-content:space-between;font-size:1.2rem;font-weight:800;border-top:1px solid var(--border);padding-top:12px;margin-bottom:16px;">
              <span>Order Total</span><span>${ShopAPI.formatCurrency(summary.total)}</span>
            </div>
            <button type="button" id="placeOrderBtn" class="btn btn-primary btn-lg btn-block">Place Order</button>
          </aside>
        </div>
      `;

      document.getElementById('back2Btn').addEventListener('click', () => { state.step = 2; renderStep(); });
      document.getElementById('placeOrderBtn').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = 'Placing Order...';
        try {
          const payload = {
            addressId: state.selectedAddressId,
            deliveryOption: state.deliveryOption,
            paymentMethod: state.paymentMethod,
            couponCode: state.couponCode || null,
            buyNowItem: isBuyNow ? buyNowItem : null,
          };
          const res = await ShopAPI.apiFetch('/api/orders', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.placedOrder = res.order;
          sessionStorage.removeItem('shopsphere_coupon');
          sessionStorage.removeItem('shopsphere_buynow');
          ShopAPI.updateCartBadge();
          state.step = 4;
          renderStep();
        } catch (err) {
          ShopUI.showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Place Order';
        }
      });
    } else if (state.step === 4) {
      const o = state.placedOrder;
      host.innerHTML = `
        <div class="card" style="text-align:center;padding:40px 24px;">
          <div style="font-size:2.6rem;">🎉</div>
          <h2 style="margin:8px 0;">Order Confirmed!</h2>
          <p style="color:var(--text-secondary);">Thank you for shopping with ShopSphere. Your order <strong>#${o.id}</strong> has been placed.</p>
          <p style="font-size:1.15rem;font-weight:700;">Total Paid: ${ShopAPI.formatCurrency(o.total)}</p>
          <div style="display:flex;justify-content:center;gap:12px;margin-top:20px;flex-wrap:wrap;">
            <a href="/orders.html" class="btn btn-primary">Track My Orders</a>
            <a href="/products.html" class="btn btn-outline">Continue Shopping</a>
          </div>
        </div>
      `;
    }
  }

  await fetchContext();
  if (!isBuyNow && (!state.cartData || state.cartData.items.length === 0)) {
    host.innerHTML = '<div class="empty-state"><h3>Your cart is empty</h3><a href="/products.html" class="btn btn-primary">Browse Products</a></div>';
    return;
  }
  renderStep();
});
