-- Undo 004: remove courier columns from orders.

DROP INDEX IF EXISTS idx_orders_courier_consignment;

ALTER TABLE orders DROP COLUMN IF EXISTS courier_synced_at;
ALTER TABLE orders DROP COLUMN IF EXISTS courier_dispatched_at;
ALTER TABLE orders DROP COLUMN IF EXISTS courier_note;
ALTER TABLE orders DROP COLUMN IF EXISTS courier_status;
ALTER TABLE orders DROP COLUMN IF EXISTS courier_tracking_code;
ALTER TABLE orders DROP COLUMN IF EXISTS courier_consignment_id;
ALTER TABLE orders DROP COLUMN IF EXISTS courier_provider;
