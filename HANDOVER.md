# Play House — Handover Guide

This document tells you how to run, deploy and check the Play House store.
Read the sections in order.

---

## 1. What is in the project

| Folder | What it is |
|--------|------------|
| `frontend/` | Next.js 16 storefront and admin panel |
| `backend/` | Express API with PostgreSQL |
| `backend/db/migrations/` | SQL migrations, applied in number order |

Live sites:

- Storefront: https://play-house-phi.vercel.app
- API: https://play-house-backend.vercel.app/api

---

## 2. Local setup

### 2.1 Database

You need a PostgreSQL database. Neon works well.

1. Create a database.
2. Copy its connection string. Keep `?sslmode=require` at the end.

### 2.2 Backend

```bash
cd backend
npm install
cp .env.example .env
```

Fill `backend/.env`. See section 3 for each variable.

```bash
npm run migrate   # applies every migration in order
npm run dev       # API on http://localhost:5000
```

Make the first admin:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your-email@example.com';
```

Register the account on the site first, then run this SQL.

### 2.3 Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

```bash
npm run dev   # http://localhost:3000
```

---

## 3. Environment variables

Put every value in `backend/.env`. Never commit this file.

### Required

| Name | What it does |
|------|--------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Long random string for access tokens |
| `JWT_REFRESH_SECRET` | Long random string for refresh tokens |
| `FRONTEND_URL` | Storefront origin, used in emails and CORS |
| `CORS_ORIGINS` | Comma-separated list of allowed origins |

### Optional — each feature turns itself on when its values are set

| Name | Feature |
|------|---------|
| `VAT_RATE` | VAT percent added at checkout (default `0`) |
| `BKASH_NUMBER`, `BKASH_ACCOUNT_TYPE` | Show bKash manual payment |
| `NAGAD_NUMBER`, `NAGAD_ACCOUNT_TYPE` | Show Nagad manual payment |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` | Show card payment and use the real SSLCommerz sandbox API |
| `PAYMENT_MOCK_MODE` | Local test card gateway. Empty = mock when keys are missing, `false` = off, `true` = force on outside production. The mock never runs in production. |
| `PAYMENT_CARD_WINDOW_MINUTES` | Minutes a card order waits for payment (default `30`) |
| `PAYMENT_MANUAL_WINDOW_HOURS` | Hours a bKash/Nagad order waits for the TrxID (default `24`) |
| `PAYMENT_EXPIRY_ENABLED` | `false` turns the automatic expiry sweep off |
| `STEADFAST_API_KEY`, `STEADFAST_SECRET_KEY`, `STEADFAST_BASE_URL` | Courier booking |
| `RESEND_API_KEY`, `MAIL_FROM`, `DEV_EMAIL_TO` | Order and status emails |
| `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID`, `SMS_API_URL` | SMS notices |
| `TRACK_OTP_REQUIRED` | `true` = tracking needs an OTP (default) |
| `OTP_TTL_MINUTES` | OTP lifetime in minutes |
| `STOREFRONT_URL` | Absolute storefront URL for links in messages |
| `SENTRY_DSN` | Error reporting |
| `DB_POOL_MAX` | Database pool size |

Cash on delivery is always available. A payment method with no keys does not appear at checkout.

Card payments use the real SSLCommerz sandbox when store keys exist. Without keys, development uses a mock gateway at `/api/payments/mock/checkout` where you can approve, fail or cancel a test payment. The mock changes order and transaction rows in your database, so use a test order.

### Payment lifecycle (order first, payment after)

1. `POST /api/orders` creates the order as `pending` / `unpaid`, takes the stock and sets `payment_due_at`.
2. Card: `POST /api/payments/card/start` opens the gateway session. The browser returns to the callback, the server validates the payment and the order becomes `confirmed` / `paid`.
3. bKash/Nagad: the customer sends money and submits the TrxID. The order becomes `pending_verification`. Only an admin can approve it. A rejection needs a note, and the customer can submit a new TrxID.
4. When the window closes, the sweep cancels the order, marks the transaction `cancelled` and returns the stock.

The sweep runs every 10 minutes in `server.js`, from `POST /api/admin/payments/expire`, and from `npm run payments:expire`. A payment under review is never expired.

A card buyer can finish the payment later from the tracking page with the same order, so a closed tab does not create a second order.

```text
pending / unpaid
  ├─ card paid, validated  ──▶ confirmed / paid
  ├─ TrxID submitted       ──▶ pending_verification ──▶ admin approve ──▶ confirmed / paid
  │                                                └── admin reject  ──▶ pending / failed (retry)
  └─ window closed         ──▶ cancelled / cancelled (stock released)
```

The admin **Awaiting payment** tab lists every order that still needs money, with the time left.

Frontend needs only `NEXT_PUBLIC_API_URL`.

---

## 4. Deploy

1. Push the repository.
2. Vercel project 1: root `frontend/`. Add `NEXT_PUBLIC_API_URL`.
3. Vercel project 2: root `backend/`. Add every backend variable from section 3.
4. Run `npm run migrate` against the production database once.
5. Open `/api/health` and `/api/ready`. Both must return `200`.

---

## 5. QA checklist

Run this list after each deploy. Tick each line only when you see it work.

### Storefront
- [ ] Home page loads with banner, categories, new arrivals and testimonials
- [ ] Product listing filters by category, brand, age, price and search
- [ ] Product page shows gallery, variants, stock, reviews and similar items
- [ ] Add to cart as guest, then log in — the cart merges
- [ ] Checkout shows only the payment methods that have keys
- [ ] Delivery zone changes the shipping cost
- [ ] VAT line matches `VAT_RATE`

### Payments
- [ ] COD order is created and appears in My Orders
- [ ] bKash/Nagad order asks for a TrxID and shows "pending verification"
- [ ] Card order redirects to SSLCommerz and returns to the success page
- [ ] A successful payment moves the order to confirmed
- [ ] An unpaid card order can be paid again from the tracking page
- [ ] Admin verifies a manual payment; the order status changes
- [ ] A rejection without a reason is refused
- [ ] Awaiting payment tab shows the time left
- [ ] `npm run payments:expire` cancels an order past its window and returns the stock
- [ ] Admin records a refund; the record shows on the order

### Orders and tracking
- [ ] Order confirmation email arrives
- [ ] Tracking asks for an OTP, sends it, and accepts the code
- [ ] Wrong order ID and wrong phone give the same answer
- [ ] Status change adds a line to the tracking timeline
- [ ] Reorder adds items and caps quantity at current stock

### Courier
- [ ] Admin books a parcel and gets a tracking code
- [ ] Sync updates the order only for `delivered` or `cancelled`

### Admin
- [ ] Viewer role sees pages but cannot save
- [ ] Staff cannot verify payments or record refunds
- [ ] Admin can add, edit and delete a delivery zone
- [ ] The last active default zone cannot be deleted
- [ ] Payments page filters by status

### Performance, SEO and access
- [ ] Lighthouse mobile score is 90+ for Performance, Accessibility, Best Practices and SEO
- [ ] `/sitemap.xml` and `/robots.txt` load
- [ ] A product page shows `Product` and `BreadcrumbList` in the page source
- [ ] Tab key moves through the page with a visible focus ring
- [ ] The skip link appears on the first Tab press
- [ ] The site works with "reduce motion" turned on

---

## 6. Known gaps

These items are not built. They are outside the current scope.

- The footer newsletter form does not save addresses. There is no newsletter table or API.
- Refunds are records only. No money moves through the app.
- One parcel per order. Split shipments are not supported.
- The storefront and the admin panel are English only.
- The AI assistant needs `OPENROUTER_API_KEY`. Without it the page shows an error.

---

## 7. Support

- API health: `GET /api/health`
- API readiness: `GET /api/ready`
- Every response carries `X-Request-Id`. Give this id when you report a problem.
