document.addEventListener('DOMContentLoaded', async () => {
  await ShopUI.initShell();

  const redirect = new URLSearchParams(window.location.search).get('redirect') || '/';
  const errEl = document.getElementById('authError');

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;

      if (!email || !password) {
        errEl.textContent = 'Please enter both email and password.';
        return;
      }

      try {
        const res = await ShopAPI.apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        ShopAPI.setAuth(res.token, res.user);
        await ShopAPI.mergeGuestCartOnLogin();
        ShopUI.showToast(`Welcome back, ${res.user.name}!`, 'success');
        setTimeout(() => { window.location.href = redirect; }, 400);
      } catch (err) {
        errEl.textContent = err.message;
      }
    });
  }

  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const phone = document.getElementById('regPhone').value.trim();
      const password = document.getElementById('regPassword').value;

      if (!name || !email || password.length < 6) {
        errEl.textContent = 'Please provide a valid name, email, and a password of at least 6 characters.';
        return;
      }

      try {
        const res = await ShopAPI.apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, phone, password }),
        });
        ShopAPI.setAuth(res.token, res.user);
        await ShopAPI.mergeGuestCartOnLogin();
        ShopUI.showToast('Account created! Welcome to ShopSphere.', 'success');
        setTimeout(() => { window.location.href = redirect; }, 400);
      } catch (err) {
        errEl.textContent = err.message;
      }
    });
  }
});
