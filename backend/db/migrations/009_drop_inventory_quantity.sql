-- Drop the old duplicate stock column.
--
-- inventory.quantity and inventory.stock_quantity held the same idea twice.
-- All code reads and writes stock_quantity, so quantity is removed.
-- Both price columns stay: base_price and buying_price are not dropped.

ALTER TABLE inventory
  DROP COLUMN IF EXISTS quantity;

-- Keep old inserts safe. A missing base price becomes 0 instead of an error.
ALTER TABLE inventory
  ALTER COLUMN base_price SET DEFAULT 0;
