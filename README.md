# 🧸 Play House: Full-Stack Toy Store E-Commerce Platform

> A playful yet classy online toy store with a customer storefront, an AI shopping assistant, order tracking, and a role-based admin dashboard.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)

**Live Demo:** [https://play-house-phi.vercel.app](https://play-house-phi.vercel.app)  
**Backend API:** https://play-house-backend.vercel.app/api

---

## 🔑 Demo Admin Access

Log in with the demo account below. Staff roles are redirected straight to the **Admin Dashboard** (`/admin`); regular users go to the storefront.

| | |
|---|---|
| **Email** | `sifatikram96@gmail.com` |
| **Password** | `sifatikram123456` |
| **Role** | `viewer`: explore every admin page, but all changes are disabled |

> The demo account is read-only by design, so you can freely explore orders, carts, products and analytics without affecting the data.

---

## ✨ Features

### Customer Storefront
- **Dynamic product browsing** by brand, category, interest, occasion, age range, wholesale and free-text search
- **Advanced filtering & sorting**: category, brand, interest, occasion, age, price range slider, price sort, with active filter chips
- **Smart pagination**: "Load More" that switches to numbered pagination for large result sets
- **Search autocomplete** with debounced suggestions
- **Product details** with colour variants, image gallery (thumbnails, hover zoom, lightbox), stock status, specifications and delivery info
- **Reviews & replies**: star rating summary, review submission (login required), open replies, "Load More Reviews"
- **Wishlist and product comparison**: a heart on every product card, a `/wishlist` page, and a side-by-side `/compare` table for up to four products. For logged-in customers both are saved on the server and follow them to any device; guests keep them in the browser.
- **English / Bangla toggle** in the navbar. The choice is saved in the browser and switches the interface font to a Bengali face.
- **Wholesale pricing module**: bulk deals surfaced through the product listing
- **Welcome modal** for first-time guests explaining the project, tech stack and GitHub links
- **Playful micro-interactions**: Framer Motion animations, confetti on add-to-cart, floating cart bar, custom cursor

### Cart, Checkout & Orders
- **Persistent cart for guests and logged-in users** (cookie/localStorage token + user-based cart, auto-merge on login)
- **Checkout for guests and authenticated users**, auto-filled from the user's **default saved address**
- **Saved addresses**: up to 5 per user, choose a default, one-tap selection at checkout
- **Transactional order placement**: real-time stock validation, server-side shipping cost from admin delivery zones, VAT from `VAT_RATE`, price snapshot, automatic stock deduction and cart clearing
- **Order tracking timeline** (Placed → Confirmed → Shipped → Delivered, plus Cancelled / Return states) driven by a database trigger that logs every status change
- **Track Order page** for everyone: guests track with order number + phone, plus an optional one-time code by email or SMS (`TRACK_OTP_REQUIRED`); recent orders are remembered in the browser, and logged-in users see all their orders
- **Return requests**: logged-in users can request a return within **7 days of delivery**, with a reason and note; admins approve from the dashboard
- **Printable invoice** page (Print / Save as PDF) with no paid service needed
- **My Orders & Order Detail** pages
- **Customer self-cancel**: a signed-in customer can cancel their own order while it is still pending and unpaid. The stock goes back at once; a paid or confirmed order must go through the shop.
- Payment: Cash on Delivery, bKash/Nagad manual transfer with admin verification, card via SSLCommerz (real sandbox when keys are set, local mock gateway otherwise)
- **Order-first payment lifecycle**: the order is created first and holds its stock, then the customer pays. A card order waits 30 minutes, a bKash/Nagad order waits 24 hours. After the deadline the order is cancelled and the stock goes back.
- **Payment retry from the tracking page**: an unpaid card order shows a "Pay with card" button, so a closed tab does not strand the order
- **Payment verification rules**: a manual payment waits for one admin decision, a rejection needs a reason, and only the first valid approval can mark the order paid
- **Awaiting payment list** in the admin panel for orders that still need money
- **Back-in-stock alerts**: a sold-out variant shows **Notify Me**; a subscriber gets one email when the stock returns
- **Order notices**: placed, verified, shipped and refunded events send email (SMTP or Resend) and SMS when configured, and every send is logged in `notifications`

### Authentication & Account
- **JWT auth**: 15-minute access token, 30-day refresh token with rotation
- **Forgot / reset password** via emailed one-time link (hashed token, 30-minute expiry, all sessions revoked after reset)
- **Role-based access**: `user`, `admin`, `staff`, `viewer`
- Automatic token refresh via an authenticated fetch wrapper
- Profile page: view, update and delete account, manage saved addresses
- Server-component data fetching using cookie-based tokens

### 🤖 AI Shopping Assistant
A conversational assistant that recommends toys from the **real product catalog** (no invented products).

- **Natural-language search**, e.g. *"a gift for a 5-year-old who loves cars under BDT 2000"*
- **Two-step pipeline** via **OpenRouter** (free-tier LLMs):
  1. **Understand:** the LLM extracts structured filters: `brand`, `category`, `interest`, `occasion`, `minAge`, `maxAge`, `max_price` and `keywords`. Any field that doesn't apply stays `null`.
  2. **Retrieve & answer:** the backend matches products against **all active filters together**, then the LLM writes a short friendly reply grounded only in the matched products.
- **Hallucination guard:** LLM-provided brand/category/interest/occasion values are validated against the store's real lists; unknown values are discarded
- **Graceful relaxation:** if nothing matches every filter, less important filters are relaxed step by step, while **age and budget are never dropped**
- **Resilient by design:** JSON mode → plain mode → regex fallback, request timeouts, and built-in fallback replies
- Multi-turn context, starter prompts and inline product cards

### 🛠 Admin Dashboard
Role-protected panel (`/admin`). Permissions are verified **server-side from the database on every request**, never trusted from the token alone.

| Role | Can do |
|---|---|
| **admin** | Everything, including users and role changes, and deleting catalog data |
| **staff** | Manage products, inventory, orders, carts and reviews (no users / roles / deletes) |
| **viewer** | Read-only access to every admin page |

- **Dashboard**: live stats for products, users, brands, categories, featured items, low stock, orders and revenue
- **Analytics & Inventory Reporting**: dashboard analytics charts, low-stock monitoring and CSV export for data analysis
- **Products**: searchable list with image, brand, category, price, stock and a **Featured toggle** with a stock-check modal
- **Product details & editing**: product info (including materials) and every **inventory variant**: colour, SKU, stock, buying/selling price, wholesale price, tax, availability and multiple images with a cover image
- **Add Product flow**: two-column form with searchable brand/category pickers, then add inventories with images
- **Brands, Categories, Colours, Materials**: add, edit, delete with image upload; colours support a picker and manual hex input
- **Orders**: status tabs (**All, Pending, Confirmed, Shipped, Delivered, Cancelled, Return Requested, Returned, Refunded**) with live counts, search, expandable item preview, **inline status change** guarded by a SweetAlert2 confirmation
- **Return requests** shown on the order detail page
- **Courier booking (Steadfast)**: book a parcel from the order page, keep the consignment and tracking code, and sync its status back to the order; hidden until keys are set
- **Delivery zones**: add, edit and delete zones with cost and ETA, one default, and the last active default is protected
- **Payments page**: filter by status, verify or reject a manual payment, read the awaiting-payment list, run the expiry sweep and record a refund (admin only)
- **AI image search for inventory**: search product images on the web with SerpAPI, then upload the chosen ones to Cloudinary
- **Smart stock handling**: cancelling, returning or refunding restores stock; re-activating deducts it again with a safety check
- **Carts**: view all guest and user carts grouped by owner, update quantities or remove items
- **Email templates**: edit the subject and body of 14 emails, preview each one with sample data, and fall back to the built-in text when a template is off
- **Users**: list with role management (admin only)
- **Image uploads** to ImageKit through a protected endpoint
- Custom dropdowns (no native `<select>`) that open up or down depending on available space

### 🔐 Security & Quality
- `helmet` HTTP security headers and a restricted CORS allow-list
- **Database-backed rate limiting** (works on serverless, no extra service): login, register, forgot-password, AI chat, order tracking and review endpoints
- **Zod request validation** on sensitive endpoints
- Passwords hashed with bcrypt; reset tokens stored as SHA-256 hashes
- Order tracking answers identically for "wrong ID" and "wrong phone" to avoid order enumeration
- **Automated backend tests** using Jest for AI product filtering, order logic, request validation, rate limiting and role-based permissions (39 tests passing across 6 suites)

### UI / UX
- Fully responsive (mobile, tablet, desktop)
- Custom design system: gold + deep teal palette, Fredoka + Plus Jakarta Sans fonts
- Skeleton loading states, custom 404 page, dynamic SEO metadata

---

### 📄 Pages & SEO

- **Informational pages**: FAQ, Privacy Policy, Terms & Conditions, Shipping & Returns, and Contact
- **Search engine optimization**: sitemap, robots.txt and structured data for improved discoverability
- Per-page metadata with canonical URLs, Open Graph and Twitter cards
- JSON-LD structured data: `Organization`, `WebSite` (with search action), `Product` and `BreadcrumbList`
- `robots.txt` keeps admin, checkout, account and auth pages out of search results

### ⚡ Performance & Accessibility
- AVIF/WebP image delivery through `next/image`, with lazy loading and responsive `sizes`
- The Lottie player loads in its own chunk after first paint
- `optimizePackageImports` for `react-icons`, `framer-motion` and `lodash`
- Security headers (`nosniff`, `Referrer-Policy`, `X-Frame-Options`) and no `X-Powered-By` header
- Skip-to-content link, visible keyboard focus rings, labelled icon buttons and form fields
- `prefers-reduced-motion` support and WCAG AA text contrast on the brand palette

> Handover notes, environment variables and the QA checklist are in [HANDOVER.md](./HANDOVER.md).

---

## 🗺 Roadmap: Four Phases

This store is built in four phases. Each phase is checked before the next one starts.

### Phase 1: Commercial Reliability and Production Readiness: ✅ Done

- Database schema, numbered migrations, rollback files and seed data for a new install.
- Backup and recovery guide (Neon restore points and `pg_dump`).
- Overselling protection: one database transaction, row locks and a guarded stock update.
- Payment checked on the server: gateway validation, idempotent callbacks, separate sandbox and live keys.
- Automated tests: backend unit and API tests, permission tests, stock concurrency tests, and Playwright shopper tests.
- Production error monitoring (Sentry), structured JSON logs and request ids.
- Admin-managed email templates with variables, preview and built-in fallback text.
- Customer purchase history in the admin panel.
- Per-person staff permissions, checked on the backend.

### Phase 2: Toy Shopping Experience and Customer Engagement: ✅ Done

- Wishlist saved to the customer account when logged in (browser-only for guests).
- Recently viewed toys.
- Review images with admin moderation (image fields already exist).
- Product comparison table, saved to the account when logged in.
- Smart gift finder by age, interest, occasion and budget.
- Gift registry with share links and purchased-item tracking.
- Toy learning benefits and safety fields on the product page.
- Product recommendations: related, similar, frequently bought together.
- Promotional campaigns on top of the existing coupons: dates, limits, eligibility.
- Abandoned cart recovery emails.
- Loyalty points and a referral program.
- Curated toy collections and age/occasion landing pages.
- Toy bundle builder.

### Phase 3: Business Operations and Admin Management: ✅ Done

- Supplier profiles and purchase orders with partial deliveries.
- Barcode and SKU management, with barcode lookup.
- Expense management with categories and reports.
- Customer relationship tools: segments, repeat buyers, notes.
- Admin activity audit log.
- Inventory alerts with configurable thresholds and reorder suggestions.
- Complete financial reporting: revenue, cost, discounts, refunds, shipping, expenses, gross and net profit.

### Phase 4: Commercialization and Ownership Handover: ✅ Done

- Full store configuration, including logo, currency, policies and tax.
- Every provider key configurable, so the buyer can use their own accounts.
- Complete environment variable reference.
- Database setup for a new owner, without the current database.
- First-time setup flow that locks after it runs.
- Deployment, domain, HTTPS and background job documentation.
- Configurable business rules, checked on the backend.
- Full ownership handover package.

> All four phases are complete. Phase 1 is deployed. To enable Phases 2, 3 and 4 on the live database, run `cd backend && npm run migrate` once (migrations 012 and 013), then redeploy.

---

## 🛠 Tech Stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | Next.js (App Router), React 19, Tailwind CSS 4, Framer Motion, Swiper, React Icons, SweetAlert2 |
| **Backend** | Node.js, Express.js, `pg` (raw SQL), Multer, Zod, Helmet, Nodemailer |
| **Database** | PostgreSQL (Neon), including triggers and transactions |
| **Auth** | JWT (access + refresh), bcryptjs, role-based middleware |
| **AI** | OpenRouter (free LLM models) |
| **Email** | SMTP via Nodemailer, or Resend (order, payment and password-reset mail) |
| **Media** | ImageKit (catalog uploads), Cloudinary (collected images), SerpAPI (image search) |
| **Deployment** | Vercel |

---

## 🏗 Architecture

```
frontend/ (Next.js App Router)
 ├── src/app/                 → Server components (data fetching, SEO metadata)
 │    └── admin/              → Admin pages (client components, role-guarded)
 ├── src/components/pages/    → Storefront client components
 ├── src/components/admin/    → Admin shell, shared UI, forms, modals
 ├── src/components/orders/   → Order timeline and tracking components
 ├── src/provider/            → AuthProvider, CartProvider, QueryProvider
 └── src/lib/                 → Token storage, guest orders, server fetch helpers

backend/ (Express REST API)
 └── src/
     ├── routes/              → URL → controller mapping
     ├── controllers/         → Request/response handling
     ├── services/            → Business logic, validation, AI pipeline
     ├── models/              → SQL queries
     ├── middleware/          → Auth, roles/permissions, rate limit, validation
     └── utils/               → JWT, hashing, mailer, OpenRouter & ImageKit clients
```

**Pattern:** `Route → Controller → Service → Model`, a layered MVC-style architecture.  
**Rendering:** Storefront pages that depend on query params or user data use SSR (`force-dynamic`, `no-store`). Admin pages are client-rendered because tokens live in the browser.

---

## 🗄 Database Overview

Core tables: `products`, `inventory`, `inventory_images`, `brands`, `categories`, `colors`, `materials`, `reviews`, `review_replies`, `users`, `refresh_tokens`, `cart_items`, `orders`, `order_items`.

Added with the latest features: `user_addresses`, `password_resets`, `order_status_history`, `return_requests`, `rate_limits`, `delivery_zones`, `payment_transactions`, `payment_refunds`, `otp_codes`, `notifications`, `stock_subscriptions`, `store_settings`, `coupons`, `support_tickets`, `product_questions`, `schema_migrations`.

Migration `008_platform_features.sql` adds store settings, coupons, gift wrapping on orders, support tickets, product questions and review images.

`orders` also holds the payment deadline (`payment_due_at`), the payment status, VAT and the courier fields. Migrations live in `backend/db/migrations` and run with `npm run migrate`.

- A product has many **inventory** rows (one per colour variant), each with its own price, stock, wholesale pricing and images.
- Orders store a **price snapshot** (`unit_price`) so history stays accurate when prices change.
- A **PostgreSQL trigger** records every order status change into `order_status_history`, powering the tracking timeline.
- Cart items belong to either a `cart_token` (guest) or a `user_id` (logged in).
- `users.role` (`user` / `admin` / `staff` / `viewer`) controls admin access.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- A PostgreSQL database (e.g. [Neon](https://neon.tech))
- (Optional) [OpenRouter](https://openrouter.ai) API key for the AI assistant
- (Optional) [ImageKit](https://imagekit.io) account for admin image uploads
- (Optional) A Gmail account with an **App Password** for password-reset emails

### 1. Clone

```bash
git clone https://github.com/Sifat-Ikram/play-house.git
cd play-house
```

### 2. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=your_neon_postgres_connection_string
FRONTEND_URL=http://localhost:3000
STOREFRONT_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000

JWT_ACCESS_SECRET=your_long_random_access_secret
JWT_REFRESH_SECRET=your_long_random_refresh_secret

OPENROUTER_API_KEY=your_openrouter_key
OPENROUTER_MODEL=meta-llama/llama-3.1-8b-instruct:free

# Image uploads. The code reads these three names; put your ImageKit keys here.
CLOUDINARY_CLOUD_NAME=your_imagekit_id
CLOUDINARY_API_KEY=your_public_key
CLOUDINARY_API_SECRET=your_private_key

SMTP_USER=your-gmail@gmail.com
SMTP_PASS=your-16-char-app-password

# Optional card payments. Empty values use the local mock gateway.
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWORD=
SSLCOMMERZ_SANDBOX=true
PAYMENT_MOCK_MODE=
# Signs the local test checkout link. Falls back to JWT_ACCESS_SECRET when empty.
MOCK_PAYMENT_SECRET=

# Order-first payment window. After this the order is cancelled.
PAYMENT_CARD_WINDOW_MINUTES=30
PAYMENT_MANUAL_WINDOW_HOURS=24
PAYMENT_EXPIRY_ENABLED=true
```

See [`backend/.env.example`](./backend/.env.example) for every variable with a description.

Apply the SQL migrations (`backend/db/migrations`), register an account on the site, then promote it:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your-email@example.com';
```

```bash
npm run migrate   # apply every migration in backend/db/migrations
npm run dev
```

### 3. Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Log in with an admin, staff or viewer account to be taken to `/admin` automatically.

---

## 🔌 API Overview

| Resource | Endpoints |
|----------|-----------|
| **Auth** | `POST /api/auth/register` · `login` · `refresh` · `logout` · `forgot-password` · `reset-password` |
| **Profile** | `GET / PUT / DELETE /api/profile` (auth) · `GET /api/profile/dashboard` |
| **Addresses** | `GET / POST /api/addresses` · `PUT / DELETE /api/addresses/:id` · `PATCH /:id/default` (auth) |
| **Products** | `GET /api/products/name/:name` · `/featured` · `/new-arrivals` · `/suggest?q=` |
| **Listing** | `GET /api/product-listing?brand=&category=&search=&wholesale=true…` |
| **Cart** | `GET / POST /api/cart` · `PUT / DELETE /api/cart/:id` · `POST /api/cart/merge` |
| **Orders** | `POST /api/orders` · `GET /api/orders/mine` · `GET /api/orders/:id` · `POST /api/orders/:id/reorder` |
| **Tracking** | `POST /api/orders/track` (order ID + phone or OTP token) · `POST /api/otp/request` · `POST /api/otp/verify` · `GET /api/orders/mine/:id/track` · `POST /api/orders/:id/return` |
| **Payments** | `POST /api/payments/manual` · `POST /api/payments/card/start` · SSLCommerz success/fail/IPN callbacks · `GET|POST /api/payments/mock/checkout` (development only) |
| **Storefront config** | `GET /api/storefront/config` (payment methods, VAT, delivery zones) |
| **Stock alerts** | `GET /api/stock-alerts/mine` · `POST /api/stock-alerts` · `DELETE /api/stock-alerts/:inventoryId` (auth) |
| **Contact** | `POST /api/contact` |
| **Reviews** | `GET / POST /api/review/products/:id/reviews` · `POST /api/review/reviews/:id/replies` |
| **AI** | `POST /api/ai-assistant/chat` |
| **Admin** 🔒 | `GET /api/admin/stats` · `/users` · `PATCH /users/:id/role` · `/products` · `/products/:id` · `PATCH /products/:id/featured` |
| **Admin Inventory** 🔒 | `POST / PUT / DELETE /api/admin/inventory` · `POST /api/admin/upload` |
| **Admin Orders** 🔒 | `GET /api/admin/orders?status=&q=` · `GET /orders/:id` · `PATCH /orders/:id/status` |
| **Admin Payments** 🔒 | `GET /api/admin/payments?status=` · `GET /api/admin/payments/awaiting` · `POST /api/admin/payments/expire` · `PATCH /api/admin/payments/:id/verify` · `POST /api/admin/orders/:id/refunds` (admin only) |
| **Admin Courier** 🔒 | `GET /api/admin/courier/status` · `POST /api/admin/orders/:id/courier` · `POST /api/admin/orders/:id/courier/sync` |
| **Admin Delivery Zones** 🔒 | `GET /api/admin/delivery-zones` · `POST /api/admin/delivery-zones` · `PUT / DELETE /:id` · `PATCH /:id/default` (admin only writes) |
| **Admin Carts** 🔒 | `GET /api/admin/carts` · `PUT / DELETE /api/admin/carts/:id` |
| **Health** | `GET /api/health` (liveness) · `GET /api/ready` (database readiness) |
| **Catalog management** 🔒 | write routes for `/api/brands` · `/categories` · `/colors` · `/materials` · `/products` |

🔒 = staff roles only (JWT + database role/permission check)

---

## 🔐 Security Notes
- Passwords hashed with bcrypt; password-reset tokens stored only as SHA-256 hashes, single-use, 30-minute expiry
- Short-lived access tokens, rotating refresh tokens stored server-side
- **Admin routes re-check the user's role and permission in the database** on every request; viewers cannot write even by calling the API directly
- Catalog write operations restricted by role; public routes are read-only
- DB-backed rate limiting (strict on auth/orders/tracking, global ceiling on all `/api`) and request validation on sensitive endpoints
- Shipping cost and totals calculated **server-side** from admin-managed delivery zones
- Every request gets an `X-Request-Id`; structured JSON logs include method, path, status and duration
- Graceful shutdown closes the HTTP server and database pool on SIGTERM/SIGINT
- `/api/health` for liveness and `/api/ready` for database readiness (Vercel/uptime monitors)
- Cart ownership checks prevent modifying other users' carts
- Order placement and status changes wrapped in DB transactions with rollback
- Upload endpoint restricted to image files with a size limit

---

## 👤 Author

**Md. Sifat Ikram**  
[GitHub](https://github.com/Sifat-Ikram) · [LinkedIn](https://www.linkedin.com/in/sifat-ikram-17011713a/) · sifatikram@gmail.com

---

## 📸 Screenshots

<p align="center">
  <img src="./frontend/src/assets/readme/home.png" alt="Home" width="100%" />
</p>
<p align="center"><b>🏠 Home</b></p>

<br/>

<table align="center">
  <tr>
    <td align="center" width="50%">
      <img src="./frontend/src/assets/readme/listing.png" alt="Product Listing" width="100%" /><br/>
      <b>🛍️ Product Listing</b>
    </td>
    <td align="center" width="50%">
      <img src="./frontend/src/assets/readme/details.png" alt="Product Details" width="100%" /><br/>
      <b>🧸 Product Details</b>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./frontend/src/assets/readme/checkout.png" alt="Cart & Checkout" width="100%" /><br/>
      <b>🛒 Cart & Checkout</b>
    </td>
    <td align="center" width="50%">
      <img src="./frontend/src/assets/readme/ai.png" alt="AI Assistant" width="100%" /><br/>
      <b>🤖 AI Assistant</b>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="./frontend/src/assets/readme/admin.png" alt="Admin Panel" width="100%" /><br/>
      <b>🛠️ Admin Panel</b>
    </td>
  </tr>
</table>

---

*Built with ❤️ for little adventures.*
