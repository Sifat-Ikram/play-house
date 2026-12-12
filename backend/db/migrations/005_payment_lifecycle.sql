-- Phase 5: order-first payment lifecycle
-- An order is created first and held as pending until its payment window ends.
-- Idempotent so it can be re-run safely against an existing database.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_due_at TIMESTAMPTZ;

-- The expiry sweep only looks at pending orders with a deadline.
CREATE INDEX IF NOT EXISTS idx_orders_payment_due
  ON orders (payment_due_at)
  WHERE payment_due_at IS NOT NULL;
