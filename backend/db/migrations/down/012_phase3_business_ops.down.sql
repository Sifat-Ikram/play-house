-- Undo migration 012. This deletes expenses, notes and the audit log.
DROP TABLE IF EXISTS admin_audit_log;
DROP TABLE IF EXISTS customer_notes;
DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS expense_categories;

ALTER TABLE users DROP COLUMN IF EXISTS customer_tags;
ALTER TABLE users DROP COLUMN IF EXISTS marketing_opt_in;

ALTER TABLE store_settings DROP COLUMN IF EXISTS low_stock_threshold;

DROP INDEX IF EXISTS inventory_barcode_key;
ALTER TABLE inventory DROP COLUMN IF EXISTS low_stock_threshold;
ALTER TABLE inventory DROP COLUMN IF EXISTS barcode;
