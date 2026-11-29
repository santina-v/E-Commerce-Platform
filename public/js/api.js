/**
 * ShopSphere API Client, Auth Session & Hybrid Cart Helpers
 */
const AUTH_TOKEN_KEY = 'shopsphere_token';
const AUTH_USER_KEY = 'shopsphere_user';
const GUEST_CART_KEY = 'shopsphere_guest_cart';

function getToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_USER_KEY) || 'null');
  } catch {
    return null;
  }
}

function setAuth(token, user) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

function clearAuth() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

function isLoggedIn() {
  return Boolean(getToken());
}

function isAdmin() {
  const u = getUser();
  return Boolean(u && u.role === 'admin');
}

function formatCurrency(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN');
}

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && token) {
    clearAuth();
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ---------- Guest Cart Helpers ---------- */
function getGuestCart() {
  try {
    return JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveGuestCart(items) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

async function addToCart(product, quantity = 1) {
  if (isLoggedIn()) {
    const data = await apiFetch('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId: product.id, quantity }),
    });
    await updateCartBadge(data.items);
    return data;
  }

  const cart = getGuestCart();
  const existing = cart.find((i) => i.product_id === product.id);
  const img = Array.isArray(product.images) ? product.images[0] : product.image || '';
  if (existing) {
    existing.quantity = Math.min(product.stock || 99, existing.quantity + quantity);
  } else {
    cart.push({
      product_id: product.id,
      name: product.name,
      brand: product.brand,
      price: product.price,
      mrp: product.mrp,
      stock: product.stock,
      image: img,
      quantity,
    });
  }
  saveGuestCart(cart);
  await updateCartBadge(cart);
  return { items: cart };
}

async function mergeGuestCartOnLogin() {
  const guest = getGuestCart();
  if (guest.length === 0 || !isLoggedIn()) return;
  try {
    await apiFetch('/api/cart/merge', {
      method: 'POST',
      body: JSON.stringify({
        items: guest.map((g) => ({ productId: g.product_id, quantity: g.quantity })),
      }),
    });
    localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // Non-fatal: keep guest cart if merge fails
  }
}

async function updateCartBadge(knownItems = null) {
  const badge = document.getElementById('cartBadge');
  if (!badge) return;

  try {
    let items = knownItems;
    if (!items) {
      if (isLoggedIn()) {
        const data = await apiFetch('/api/cart');
        items = data.items || [];
      } else {
        items = getGuestCart();
      }
    }
    const count = items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    badge.textContent = count;
  } catch {
    badge.textContent = '0';
  }
}

window.ShopAPI = {
  getToken,
  getUser,
  setAuth,
  clearAuth,
  isLoggedIn,
  isAdmin,
  formatCurrency,
  apiFetch,
  getGuestCart,
  saveGuestCart,
  addToCart,
  mergeGuestCartOnLogin,
  updateCartBadge,
};
