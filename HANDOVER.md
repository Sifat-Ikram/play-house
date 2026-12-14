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

### 2.2 Seed data (optional)

For a fresh database only. This adds demo accounts, one demo product and one inactive coupon. Do not run it on the live shop.

```bash
npm run seed
```

Demo logins (change the passwords at once if you seed a real shop):

- Admin: `admin@playhouse.local` / `admin123`
- Customer: `customer@playhouse.local` / `customer123`

You can set `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_CUSTOMER_EMAIL` and `SEED_CUSTOMER_PASSWORD` in `backend/.env`.
The seed never adds duplicate rows. It refuses to run when `NODE_ENV=production` unless you also set `SEED_ALLOW_PRODUCTION=1`.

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

### Phase 2, 3 and 4 (migrations 012 and 013)

Run once in `backend/`:

```bash
npm run migrate
```

This applies `012_phase3_business_ops.sql` and `013_phase2_experience.sql`. Safe to re-run: they only add tables, columns and indexes. **Do not run the seed.** Without these migrations the new admin pages (suppliers, purchase orders, barcodes, expenses, customers, finance, promotions, collections, bundles, reviews moderation, marketing) and new storefront pages (gift finder, bundles, collections, registry, rewards) will fail.

**Phase 3 — admin:** `/admin/suppliers`, `/admin/purchase-orders` (partial deliveries add stock + movement), `/admin/barcodes` (SKU/UPC lookup, printable number label), `/admin/expenses`, `/admin/customers` (segments, notes, preferences), `/admin/inventory-alerts` (configurable threshold, reorder suggestions), `/admin/finance` (revenue, cost, discounts, refunds, shipping, expenses, gross/net profit; `buying_price` only here, never on the storefront), audit log (`logAudit`; skipped quietly if the table is missing).

**Phase 2 — storefront:** wishlist / recently viewed / compare saved on the server for logged-in customers (browser for guests); `/gift-finder` (age, interest, occasion, budget); gift registry (`/registry`, `/registry/[slug]` share link, purchased count never exceeds quantity wanted); promotions (`/admin/promotions`) applied automatically at checkout on top of coupons — best active campaign wins, audience new/returning/everyone; loyalty + referrals (`/rewards`) — points earned once per delivered order, 1 point = BDT 1 discount, capped by subtotal; collections (`/collections`, `/age/[age]`, `/occasion/[occasion]`) and bundle builder (`/bundles`); abandoned-cart reminder email (template `abandoned_cart`, at most once a week per customer, run from `/admin/marketing`); product page shows learning benefits, safety info, recommendations and recently viewed; review photos with moderation (`/admin/reviews`, unpublished reviews hidden from the storefront).

**Phase 4 — configuration:** `/admin/settings` holds policies (return, shipping, privacy, terms), `cod_enabled`, `min_order_amount`, `max_item_quantity`, `return_window_days`, loyalty rate, referral reward and abandoned-cart hours — all checked on the server (min order, max quantity per item, COD on/off). First-time setup at `/setup` creates the first admin only when no admin exists and setup is not finished, then locks (409). `/admin/marketing` shows provider status (set / not set — never the values).

**New permissions:** `suppliers:write`, `purchase:write`, `expenses:write`, `crm:write`, `audit:read`, `finance:read`, `marketing:write`. Staff get them by default; narrow them per person in Admin → Users → View.

---

## 4. Deploy

1. Push the repository.
2. Vercel project 1: root `frontend/`. Add `NEXT_PUBLIC_API_URL`.
3. Vercel project 2: root `backend/`. Add every backend variable from section 3.
4. Run `npm run migrate` against the production database once.
5. Open `/api/health` and `/api/ready`. Both must return `200`.

---

## 4A. Backup and restore

### Backup with Neon restore points (easiest)

Neon saves the database history. You can go back to a point in time from the Neon console.

1. Open your project at https://console.neon.tech.
2. Open the **Branches** page.
3. Click **Restore point** and create one before you change anything big. Name it with the date.
4. To restore: open **Branches**, click the restore point, and choose **Restore**. This makes a new branch with the old data. Point `DATABASE_URL` at the new branch to use it.

Important: a restore point is not a file backup. The history window depends on your Neon plan. Keep file backups too.

### Backup to a file with pg_dump

You need `pg_dump` on your computer. On Windows, install PostgreSQL tools from https://www.postgresql.org/download/windows/. The Neon connection string works with `pg_dump`.

```bash
cd backend
pg_dump "%DATABASE_URL%" -f backup-YYYY-MM-DD.sql
```

On macOS or Linux, use `$DATABASE_URL` instead of `%DATABASE_URL%`.

Keep the file in a safe place. Never commit it to git. It holds customer data.

### Restore from a file

```bash
psql "%DATABASE_URL%" -f backup-YYYY-MM-DD.sql
```

This warning matters: restoring into a database that already has data can fail, or add duplicate rows. Use a new empty database for a file restore. Then point `DATABASE_URL` at it.

### Undo a migration

```bash
cd backend
npm run migrate:rollback        # undo the newest migration
npm run migrate:rollback -- 2   # undo the newest two
```

Undo files live in `backend/db/migrations/down/`. Two migrations have no undo file: `000_baseline.sql` and `007_remove_combos.sql`. For those, restore from a Neon restore point or a file backup.

A rollback deletes data. For example, rolling back the payments migration deletes payment records. Take a backup first.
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

- The storefront is English only. The English/Bangla toggle was removed in Phase 1. Product names, descriptions and static legal pages stay in the language the admin typed.
- Wishlist and product comparison are saved in the browser (localStorage). They do not follow the customer to another device or browser.
- The AI assistant needs `OPENROUTER_API_KEY`. Without it the page shows an error.

---

## 6A. Phase 1 work (what changed)

### English only

The language toggle button is gone from the navbar. The site is English by default. The old Bangla choice in the browser is ignored now.

### Sentry error reporting

Sentry is off until you set a DSN key. Set the same DSN value in both places:

- Backend (Vercel): `SENTRY_DSN`
- Frontend (Vercel): `NEXT_PUBLIC_SENTRY_DSN`

Get the DSN from sentry.io: create a project, then open Project Settings → Client Keys (DSN). Backend code: `backend/src/config/sentry.js`. Frontend code: `frontend/instrumentation-client.js`, `frontend/sentry.server.config.js`, `frontend/src/app/global-error.js`.

### Structured logging

Every API request is one JSON log line with the request id. Server errors also go to Sentry. See `backend/src/utils/logger.js`.

### Email templates in admin

New table `email_templates` (migration 010). Admin → Email Templates. Edit the subject and body of 14 emails, including the password reset email and support ticket updates. Press **Preview** to see the email with sample values before you save. Turn "Use my text" off to keep the built-in text. You must run the migration first (see section 8).

When an admin replies to a support ticket or changes its status, the customer gets the support ticket email.

### Staff permissions per person

Admin → Users → View. Tick only what that staff person may do. No ticks = normal role access. Admins always have full access. You cannot change your own permissions.

### Customer profile in admin

Admin → Users → View shows orders, support tickets and reviews for that person.

### Shopper journey tests (Playwright)

Installed in `frontend/`. Tests live in `frontend/e2e/shopper.spec.js`.

```bash
cd frontend
npx playwright install chromium
npm run build
npm run start -- -p 3100
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100 npm run test:e2e
```

On Windows PowerShell use `$env:PLAYWRIGHT_BASE_URL="http://127.0.0.1:3100"`.

---

## 8. What you must do now (Phase 1)

Do these steps in order. Do not skip step 1.

1. Make a Neon restore point. Name it with today's date. (See section 4A.)
2. Run the new migration in `backend/`:

```bash
cd backend
npm run migrate
```

This applies `010_phase1_email_templates.sql`. It only adds one new table. It does not change orders, products or payments.

3. Create a Sentry account at https://sentry.io. Make one project for the backend and use the same DSN value for the frontend. Copy the DSN key.
4. In Vercel, set the DSN keys. Backend project: `SENTRY_DSN`. Frontend project: `NEXT_PUBLIC_SENTRY_DSN`. Then redeploy both projects.
5. Open the live site. Check:
   - There is no Bangla toggle button in the navbar.
   - All words are English.
   - Admin → Email Templates opens. Turn one template on, press Preview, then save, place a small test order and check the email.
   - Admin → Users → View opens for one customer.
6. Run the browser tests on your computer (see section 6A).

---

## 7. Support

- API health: `GET /api/health`
- API readiness: `GET /api/ready`
- Every response carries `X-Request-Id`. Give this id when you report a problem.
