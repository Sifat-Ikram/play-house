-- Phase 6: back-in-stock alerts
-- Used by POST /api/stock-alerts and the "Notify Me" button on a sold-out variant.
-- stockNotify.service.js deletes a row after it sends the email.
-- Idempotent so it can be re-run safely against an existing database.

CREATE TABLE IF NOT EXISTS stock_subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  inventory_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, inventory_id)
);

CREATE INDEX IF NOT EXISTS idx_stock_subscriptions_inventory
  ON stock_subscriptions (inventory_id);
