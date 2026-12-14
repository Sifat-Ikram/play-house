-- Phase 3: barcode, expenses, customer notes, audit log, low stock setting.
-- Safe to run more than once.

-- Barcode and SKU helper on each variant.
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS barcode TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS inventory_barcode_key
  ON inventory (barcode) WHERE barcode IS NOT NULL;

-- A variant may set its own alert level. NULL means use the store setting.
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS low_stock_threshold INT
  CHECK (low_stock_threshold IS NULL OR low_stock_threshold >= 0);

ALTER TABLE store_settings
  ADD COLUMN IF NOT EXISTS low_stock_threshold INT NOT NULL DEFAULT 5;

-- Expenses.
CREATE TABLE IF NOT EXISTS expense_categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS expense_categories_name_key
  ON expense_categories (LOWER(name));

INSERT INTO expense_categories (name) VALUES
  ('Shipping'), ('Packaging'), ('Marketing'), ('Store rent'),
  ('Utilities'), ('Supplier payment'), ('Other')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  category_id INT REFERENCES expense_categories(id) ON DELETE SET NULL,
  spent_at DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  description TEXT NOT NULL,
  payment_method TEXT,
  attachment_url TEXT,
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses (spent_at DESC);

-- Customer relationship data.
CREATE TABLE IF NOT EXISTS customer_notes (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  admin_id INT REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS customer_notes_user_idx
  ON customer_notes (user_id, created_at DESC);

ALTER TABLE users ADD COLUMN IF NOT EXISTS marketing_opt_in BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS customer_tags TEXT[];

-- Admin activity log. Rows are only added, never edited by the panel.
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  before_value JSONB,
  after_value JSONB,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS admin_audit_log_created_idx
  ON admin_audit_log (created_at DESC);
