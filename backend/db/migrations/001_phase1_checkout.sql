-- Phase 1: server-side checkout pricing
-- Idempotent so it can be re-run safely against an existing database.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS vat_rate NUMERIC(5,2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS vat_amount NUMERIC(12,2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders (payment_status);

CREATE TABLE IF NOT EXISTS delivery_zones (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label_en TEXT NOT NULL,
  label_bn TEXT,
  cities TEXT[] NOT NULL DEFAULT '{}',
  cost NUMERIC(10,2) NOT NULL CHECK (cost >= 0),
  eta_days TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO delivery_zones (code, label_en, label_bn, cities, cost, eta_days, is_default)
VALUES
  ('INSIDE_DHAKA', 'Inside Dhaka', 'ঢাকার ভিতরে', ARRAY['Dhaka'], 60, '1-2 days', false),
  ('OUTSIDE_DHAKA', 'Outside Dhaka', 'ঢাকার বাইরে', ARRAY[]::TEXT[], 120, '3-5 days', true)
ON CONFLICT (code) DO NOTHING;

-- Used by the rate limiter; kept here so a fresh database is complete.
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at TIMESTAMPTZ NOT NULL
);
