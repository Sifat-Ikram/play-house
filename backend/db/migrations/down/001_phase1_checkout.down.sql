-- Undo 001: remove checkout pricing columns and tables.

DROP TABLE IF EXISTS delivery_zones;
DROP TABLE IF EXISTS rate_limits;

DROP INDEX IF EXISTS idx_orders_payment_status;

ALTER TABLE orders DROP COLUMN IF EXISTS vat_amount;
ALTER TABLE orders DROP COLUMN IF EXISTS vat_rate;
ALTER TABLE orders DROP COLUMN IF EXISTS payment_status;
