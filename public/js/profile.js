document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  if (!ShopAPI.isLoggedIn()) {
    window.location.href = `/login.html?redirect=${encodeURIComponent('/profile.html')}`;
    return;
  }

  async function loadProfile() {
    const { user } = await ShopAPI.apiFetch('/api/auth/me');
    document.getElementById('profName').value = user.name;
    document.getElementById('profEmail').value = user.email;
    document.getElementById('profPhone').value = user.phone || '';
  }

  async function loadAddresses() {
    const { addresses } = await ShopAPI.apiFetch('/api/addresses');
    const list = document.getElementById('addressesList');
    if (!addresses.length) {
      list.innerHTML = '<p style="color:var(--muted);font-size:0.88rem;">No addresses saved yet.</p>';
      return;
    }

    list.innerHTML = addresses
      .map(
        (a) => `
        <div class="card" style="margin-bottom:10px;padding:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${ShopUI.escapeHtml(a.full_name)}</strong>
            ${a.is_default ? '<span class="badge badge-DELIVERED">Default</span>' : ''}
          </div>
          <div style="font-size:0.86rem;color:var(--text-secondary);margin:4px 0;">
            ${ShopUI.escapeHtml(a.line1)}${a.line2 ? ', ' + ShopUI.escapeHtml(a.line2) : ''}<br/>
            ${ShopUI.escapeHtml(a.city)}, ${ShopUI.escapeHtml(a.state)} - ${ShopUI.escapeHtml(a.postal_code)}<br/>
            Phone: ${ShopUI.escapeHtml(a.phone)}
          </div>
          <div style="display:flex;gap:8px;margin-top:8px;">
            ${!a.is_default ? `<button type="button" class="btn btn-outline btn-sm" data-def-id="${a.id}">Set Default</button>` : ''}
            <button type="button" class="btn btn-outline btn-sm" style="color:var(--danger);" data-del-addr="${a.id}">Delete</button>
          </div>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('[data-def-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await ShopAPI.apiFetch(`/api/addresses/${btn.dataset.defId}`, {
          method: 'PUT',
          body: JSON.stringify({ is_default: true }),
        });
        ShopUI.showToast('Default address updated.', 'success');
        loadAddresses();
      });
    });

    list.querySelectorAll('[data-del-addr]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await ShopAPI.apiFetch(`/api/addresses/${btn.dataset.delAddr}`, { method: 'DELETE' });
        ShopUI.showToast('Address removed.', 'info');
        loadAddresses();
      });
    });
  }

  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await ShopAPI.apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: document.getElementById('profName').value,
          phone: document.getElementById('profPhone').value,
        }),
      });
      ShopAPI.setAuth(res.token, res.user);
      ShopUI.showToast(res.message, 'success');
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  });

  document.getElementById('passwordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await ShopAPI.apiFetch('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: document.getElementById('currPass').value,
          newPassword: document.getElementById('newPass').value,
        }),
      });
      e.target.reset();
      ShopUI.showToast(res.message, 'success');
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  });

  document.getElementById('addAddressForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await ShopAPI.apiFetch('/api/addresses', {
        method: 'POST',
        body: JSON.stringify({
          full_name: document.getElementById('addrName').value,
          phone: document.getElementById('addrPhone').value,
          line1: document.getElementById('addrLine1').value,
          line2: document.getElementById('addrLine2').value,
          city: document.getElementById('addrCity').value,
          state: document.getElementById('addrState').value,
          postal_code: document.getElementById('addrPin').value,
          is_default: document.getElementById('addrDefault').checked,
        }),
      });
      e.target.reset();
      ShopUI.showToast('Address added.', 'success');
      loadAddresses();
    } catch (err) {
      ShopUI.showToast(err.message, 'error');
    }
  });

  await Promise.all([loadProfile(), loadAddresses()]);
});
