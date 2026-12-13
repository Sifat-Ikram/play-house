-- Undo 005: remove the payment deadline column.

DROP INDEX IF EXISTS idx_orders_payment_due;
ALTER TABLE orders DROP COLUMN IF EXISTS payment_due_at;
