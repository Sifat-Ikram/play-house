-- Phase 2: shopping experience and customer engagement.
-- Phase 4: commercial configuration and ownership handover.
-- Safe to re-run.

-- ---------- Phase 2: product fields ----------
ALTER TABLE products ADD COLUMN IF NOT EXISTS learning_benefits TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS safety_info TEXT;

-- Review images can be hidden by an admin without deleting the review.
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;

-- ---------- Phase 2: wishlist, recently viewed, comparison ----------
CREATE TABLE IF NOT EXISTS wishlists (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS recently_viewed (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_user
  ON recently_viewed (user_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS saved_comparisons (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Phase 2: gift registry ----------
CREATE TABLE IF NOT EXISTS gift_registries (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  child_name TEXT,
  event_date DATE,
  message TEXT,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gift_registry_items (
  id SERIAL PRIMARY KEY,
  registry_id INTEGER NOT NULL REFERENCES gift_registries(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity_wanted INTEGER NOT NULL DEFAULT 1 CHECK (quantity_wanted > 0),
  quantity_purchased INTEGER NOT NULL DEFAULT 0,
  purchased_by TEXT,
  purchased_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (registry_id, product_id)
);

-- ---------- Phase 2: promotional campaigns ----------
CREATE TABLE IF NOT EXISTS promotions (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  min_order NUMERIC(10, 2) NOT NULL DEFAULT 0,
  max_discount NUMERIC(10, 2),
  audience TEXT NOT NULL DEFAULT 'all'
    CHECK (audience IN ('all', 'new', 'returning')),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_promotions_active
  ON promotions (is_active, starts_at, ends_at);

-- ---------- Phase 2: loyalty and referrals ----------
CREATE TABLE IF NOT EXISTS loyalty_accounts (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  lifetime_points INTEGER NOT NULL DEFAULT 0,
  tier TEXT NOT NULL DEFAULT 'Bronze',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_user
  ON loyalty_transactions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS referrals (
  id SERIAL PRIMARY KEY,
  referrer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referee_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed')),
  reward_points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- ---------- Phase 2: collections and bundles ----------
CREATE TABLE IF NOT EXISTS collections (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collection_products (
  collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, product_id)
);

CREATE TABLE IF NOT EXISTS bundles (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (discount_percent >= 0 AND discount_percent <= 100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bundle_items (
  id SERIAL PRIMARY KEY,
  bundle_id INTEGER NOT NULL REFERENCES bundles(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  UNIQUE (bundle_id, product_id)
);

-- ---------- Phase 2: abandoned cart recovery ----------
CREATE TABLE IF NOT EXISTS abandoned_cart_notices (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  cart_value NUMERIC(10, 2) NOT NULL DEFAULT 0,
  item_count INTEGER NOT NULL DEFAULT 0,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_abandoned_cart_notices_user
  ON abandoned_cart_notices (user_id, sent_at DESC);

-- ---------- Phase 2 / 4: money fields on an order ----------
ALTER TABLE orders ADD COLUMN IF NOT EXISTS promotion_name TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS promotion_discount NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS loyalty_points_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS loyalty_discount NUMERIC(10, 2) NOT NULL DEFAULT 0;

-- ---------- Phase 4: store configuration and business rules ----------
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS return_policy TEXT;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS shipping_policy TEXT;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS privacy_policy TEXT;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS terms_policy TEXT;

ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS cod_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS max_item_quantity INTEGER NOT NULL DEFAULT 10;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS return_window_days INTEGER NOT NULL DEFAULT 7;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS loyalty_points_per_100 NUMERIC(10, 2) NOT NULL DEFAULT 1;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS referral_reward_points INTEGER NOT NULL DEFAULT 50;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS abandoned_cart_hours INTEGER NOT NULL DEFAULT 24;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS setup_completed_at TIMESTAMPTZ;
