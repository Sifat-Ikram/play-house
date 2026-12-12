-- Phase 4: Steadfast courier shipments
-- Shipment state lives on the order so an order has at most one parcel.
-- Columns are nullable: courier is optional and hidden until keys are set.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_provider TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_consignment_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_tracking_code TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_status TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_note TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_dispatched_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_synced_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_orders_courier_consignment
  ON orders (courier_consignment_id);
