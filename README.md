# ShopSphere — Full-Stack E-Commerce Marketplace

**ShopSphere** is a production-style, multi-page e-commerce marketplace built with **Node.js + Express**, **SQLite (`better-sqlite3`)**, **JWT + bcryptjs**, and **vanilla HTML/CSS/JavaScript**.

---

## Features

- **Database & Seeding**: 10 normalized SQLite tables with foreign keys, indexes, and a standalone seed script (`npm run seed`) with 10 top-level categories, 6 subcategories, 85 realistic products, coupons, and demo accounts.
- **Discovery & Search**: Sticky header with category-scoped search, debounced autocomplete, left filter sidebar (category, brand, price range, rating, availability, deals), sorting, and pagination.
- **Product Experience**: Interactive image gallery with click-to-zoom, specifications table, verified-buyer-only reviews with 5★–1★ rating breakdown bars, and similar products.
- **Hybrid Cart & Multi-Step Checkout**: Guest `localStorage` cart that merges into the server-side SQLite cart on login, Save for Later, coupon validation (`WELCOME10`, `SPHERE20`, `FLAT250`, `FESTIVE15`), free-shipping threshold (`₹499+`), and a 4-step checkout (Address → Delivery & Payment → Review → Confirmation).
- **Orders, Wishlist & Profile**: Order history with visual status timeline (`PLACED → PACKED → SHIPPED → DELIVERED`), self-service cancellation (restores stock), wishlist, profile/password management, and saved addresses CRUD.
- **Admin Dashboard**: Role-protected sales KPIs, product CRUD, and order status management.
- **Security**: `helmet` headers, `express-rate-limit` on `/api/auth`, `.env`-backed JWT secret, parameterized SQL queries, and authoritative server-side price/discount/shipping calculation.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env

# 3. Initialize and seed the SQLite database
npm run reseed

# 4. Download & compress product photos (requires PEXELS_API_KEY in .env)
npm run fetch-images

# 5. Validate all product images exist and are < 150 KB
npm run check-images

# 6. Start the server
npm start
# (or npm run dev for auto-reload)
```

Open **http://localhost:3000** in your browser.

### Demo Credentials

| Role     | Email                   | Password       |
| -------- | ----------------------- | -------------- |
| Customer | `alex@shopsphere.com`   | `Customer@123` |
| Admin    | `admin@shopsphere.com`  | `Admin@123`    |

---

## API Reference

| Method | Endpoint                        | Auth     | Description                                      |
| ------ | ------------------------------- | -------- | ------------------------------------------------ |
| GET    | `/api/health`                   | Public   | Health check                                     |
| POST   | `/api/auth/register`            | Public   | Register a customer account                      |
| POST   | `/api/auth/login`               | Public   | Authenticate and receive JWT                     |
| GET    | `/api/auth/me`                  | User     | Get current user profile                         |
| PUT    | `/api/auth/profile`             | User     | Update name and phone                            |
| PUT    | `/api/auth/password`            | User     | Change password                                  |
| GET    | `/api/categories`               | Public   | Get nested category tree & counts                |
| GET    | `/api/products`                 | Public   | Search, filter, sort, and paginate products      |
| GET    | `/api/products/autocomplete`    | Public   | Live search suggestions                          |
| GET    | `/api/products/:id`             | Public   | Product details + similar products               |
| GET    | `/api/reviews/:productId`       | Public   | Product reviews + rating breakdown               |
| POST   | `/api/reviews/:productId`       | Buyer    | Submit review (verified buyers only)             |
| GET    | `/api/cart`                     | User     | Get cart, saved items & server-calculated totals |
| POST   | `/api/cart/items`               | User     | Add item to cart                                 |
| PUT    | `/api/cart/items/:productId`    | User     | Update quantity or toggle save-for-later         |
| DELETE | `/api/cart/items/:productId`    | User     | Remove item from cart                            |
| POST   | `/api/cart/merge`               | User     | Merge guest `localStorage` cart on login         |
| GET    | `/api/wishlist`                 | User     | List wishlisted products                         |
| POST   | `/api/wishlist/toggle`          | User     | Add/remove product from wishlist                 |
| GET    | `/api/addresses`                | User     | List saved addresses                             |
| POST   | `/api/addresses`                | User     | Add new address                                  |
| PUT    | `/api/addresses/:id`            | User     | Update address / set default                     |
| DELETE | `/api/addresses/:id`            | User     | Delete address                                   |
| POST   | `/api/orders`                   | User     | Place order (transactional + server pricing)     |
| GET    | `/api/orders`                   | User     | List customer orders                             |
| GET    | `/api/orders/:id`               | User     | Get order detail                                 |
| PUT    | `/api/orders/:id/cancel`        | User     | Cancel `PLACED`/`PACKED` order & restore stock   |
| GET    | `/api/admin/stats`              | Admin    | Revenue, orders, products, low-stock & customers |
| POST   | `/api/admin/products`           | Admin    | Create product                                   |
| PUT    | `/api/admin/products/:id`       | Admin    | Update product                                   |
| DELETE | `/api/admin/products/:id`       | Admin    | Delete product                                   |
| GET    | `/api/admin/orders`             | Admin    | List all customer orders                         |
| PUT    | `/api/admin/orders/:id/status`  | Admin    | Update order status                              |

---

## Attribution & Image Licensing

Image credits: Pexels / Wikimedia Commons. Product photos are sourced via the [Pexels API](https://www.pexels.com/api/) (when `PEXELS_API_KEY` is configured) or the [Wikimedia Commons API](https://commons.wikimedia.org/) (no API key required) and stored locally under `public/images/products/`. Photographer attributions are recorded in `scripts/image-credits.json`. Missing images gracefully fall back to category-colored inline SVG placeholders.

---

## Screenshots

> Add screenshots of your running ShopSphere instance here:
> - `docs/home.png` — Home page with hero carousel & category tiles
> - `docs/listing.png` — Search & filter sidebar
> - `docs/product.png` — Product detail gallery & reviews
> - `docs/admin.png` — Admin dashboard
