-- Undo 009: bring back the old duplicate stock column.
-- Stock values are copied from stock_quantity.

ALTER TABLE inventory
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 0;

UPDATE inventory SET quantity = COALESCE(stock_quantity, 0);
