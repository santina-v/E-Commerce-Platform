document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  if (!ShopAPI.isLoggedIn() || !ShopAPI.isAdmin()) {
    ShopUI.showToast('Admin access required.', 'error');
    setTimeout(() => { window.location.href = '/'; }, 600);
    return;
  }

  const tabProductsBtn = document.getElementById('tabProductsBtn');
  const tabOrdersBtn = document.getElementById('tabOrdersBtn');
  const productsPanel = document.getElementById('adminProductsPanel');
  const ordersPanel = document.getElementById('adminOrdersPanel');

  tabProductsBtn.addEventListener('click', () => {
    productsPanel.style.display = 'block';
    ordersPanel.style.display = 'none';
    tabProductsBtn.className = 'btn btn-primary';
    tabOrdersBtn.className = 'btn btn-outline';
  });

  tabOrdersBtn.addEventListener('click', () => {
    productsPanel.style.display = 'none';
    ordersPanel.style.display = 'block';
    tabOrdersBtn.className = 'btn btn-primary';
    tabProductsBtn.className = 'btn btn-outline';
    loadOrders();
  });

  async function loadStats() {
    const { stats } = await ShopAPI.apiFetch('/api/admin/stats');
    document.getElementById('adminStatsGrid').innerHTML = `
      <div class="stat-card"><div class="stat-label">Total Revenue</div><div class="stat-value">${ShopAPI.formatCurrency(stats.revenue)}</div></div>
      <div class="stat-card"><div class="stat-label">Total Orders</div><div class="stat-value">${stats.totalOrders}</div></div>
      <div class="stat-card"><div class="stat-label">Total Products</div><div class="stat-value">${stats.totalProducts}</div></div>
      <div class="stat-card"><div class="stat-label">Low Stock (&le; 5)</div><div class="stat-value">${stats.lowStock}</div></div>
      <div class="stat-card"><div class="stat-label">Customers</div><div class="stat-value">${stats.totalCustomers}</div></div>
    `;
  }

  async function loadCategories() {
    const { categories } = await ShopAPI.apiFetch('/api/categories');
    const select = document.getElementById('prodCategory');
    select.innerHTML = categories
      .map((c) => `<option value="${c.id}">${ShopUI.escapeHtml(c.name)}</option>`)
      .join('');
  }

  let loadedProducts = [];
  async function loadProducts() {
    const { products } = await ShopAPI.apiFetch('/api/products?limit=48&sort=newest');
    loadedProducts = products;
    document.getElementById('adminProductsBody').innerHTML = products
      .map(
        (p) => `
        <tr>
          <td>#${p.id}</td>
          <td><strong>${ShopUI.escapeHtml(p.name)}</strong></td>
          <td>${ShopUI.escapeHtml(p.brand)}</td>
          <td>${ShopAPI.formatCurrency(p.price)} <span style="color:var(--muted);text-decoration:line-through;">${ShopAPI.formatCurrency(p.mrp)}</span></td>
          <td>${p.stock}</td>
          <td style="display:flex;gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${p.id}">Edit</button>
            <button type="button" class="btn btn-outline btn-sm" style="color:var(--danger);" data-del-prod="${p.id}">Delete</button>
          </td>
        </tr>
      `
      )
      .join('');
  }

  async function loadOrders() {
    const { orders } = await ShopAPI.apiFetch('/api/admin/orders');
    const statuses = ['PLACED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
    document.getElementById('adminOrdersBody').innerHTML = orders
      .map(
        (o) => `
        <tr>
          <td><strong>#${o.id}</strong></td>
          <td>${ShopUI.escapeHtml(o.customer_name)}<br/><span style="font-size:0.78rem;color:var(--muted);">${ShopUI.escapeHtml(o.customer_email)}</span></td>
          <td>${o.item_count || 0}</td>
          <td><strong>${ShopAPI.formatCurrency(o.total)}</strong></td>
          <td>${new Date(o.created_at).toLocaleDateString()}</td>
          <td>
            <select class="form-control" style="width:auto;" data-order-status="${o.id}">
              ${statuses.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </td>
        </tr>
      `
      )
      .join('');
  }

  // Product Form Submit (Create or Update)
  document.getElementById('adminProductForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('prodEditId').value;
    const payload = {
      name: document.getElementById('prodName').value,
      brand: document.getElementById('prodBrand').value,
      category_id: Number(document.getElementById('prodCategory').value),
      price: Number(document.getElementById('prodPrice').value),
      mrp: Number(document.getElementById('prodMrp').value),
      stock: Number(document.getElementById('prodStock').value),
      images: document.getElementById('prodImages').value,
      description: document.getElementById('prodDesc').value,
      is_deal: document.getElementById('prodDeal').checked,
    };

    try {
      if (editId) {
        await ShopAPI.apiFetch(`/api/admin/products/${editId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        ShopUI.showToast('Product updated.', 'success');
      } else {
        await ShopAPI.apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        ShopUI.showToast('Product created.', 'success');
      }
      resetProductForm();
      await Promise.all([loadStats(), loadProducts()]);
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  });

  function resetProductForm() {
    document.getElementById('adminProductForm').reset();
    document.getElementById('prodEditId').value = '';
    document.getElementById('productFormTitle').textContent = 'Add New Product';
    document.getElementById('cancelEditBtn').style.display = 'none';
  }
  document.getElementById('cancelEditBtn').addEventListener('click', resetProductForm);

  document.getElementById('adminProductsBody').addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-prod]');
    if (editBtn) {
      const p = loadedProducts.find((x) => x.id === Number(editBtn.dataset.editProd));
      if (!p) return;
      document.getElementById('prodEditId').value = p.id;
      document.getElementById('prodName').value = p.name;
      document.getElementById('prodBrand').value = p.brand;
      document.getElementById('prodCategory').value = p.category_id;
      document.getElementById('prodPrice').value = p.price;
      document.getElementById('prodMrp').value = p.mrp;
      document.getElementById('prodStock').value = p.stock;
      document.getElementById('prodImages').value = (p.images || []).join(', ');
      document.getElementById('prodDesc').value = p.description || '';
      document.getElementById('prodDeal').checked = Boolean(p.is_deal);
      document.getElementById('productFormTitle').textContent = `Edit Product #${p.id}`;
      document.getElementById('cancelEditBtn').style.display = 'inline-flex';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const delBtn = e.target.closest('[data-del-prod]');
    if (delBtn) {
      try {
        await ShopAPI.apiFetch(`/api/admin/products/${delBtn.dataset.delProd}`, { method: 'DELETE' });
        ShopUI.showToast('Product deleted.', 'info');
        await Promise.all([loadStats(), loadProducts()]);
      } catch (err) {
        ShopUI.showToast(err.message, 'error');
      }
    }
  });

  document.getElementById('adminOrdersBody').addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-order-status]');
    if (!sel) return;
    try {
      await ShopAPI.apiFetch(`/api/admin/orders/${sel.dataset.orderStatus}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: sel.value }),
      });
      ShopUI.showToast(`Order #${sel.dataset.orderStatus} marked ${sel.value}.`, 'success');
      loadStats();
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  });

  await Promise.all([loadStats(), loadCategories(), loadProducts()]);
});
