-- Phase 3: suppliers, purchase orders and stock movements.
-- Safe to run more than once. It only adds tables and indexes.

CREATE TABLE IF NOT EXISTS suppliers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  website TEXT,
  payment_terms TEXT,
  lead_time_days INT CHECK (lead_time_days IS NULL OR lead_time_days >= 0),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive')),
  notes TEXT,
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS suppliers_name_key
  ON suppliers (LOWER(name));

-- Products a supplier sells. An optional preferred supplier per product is
-- marked with is_preferred.
CREATE TABLE IF NOT EXISTS supplier_products (
  supplier_id INT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supplier_sku TEXT,
  cost_price NUMERIC(10, 2),
  is_preferred BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (supplier_id, product_id)
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id SERIAL PRIMARY KEY,
  supplier_id INT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  reference TEXT,
  status TEXT NOT NULL DEFAULT 'ordered'
    CHECK (status IN ('draft', 'ordered', 'partial', 'received', 'cancelled')),
  expected_date DATE,
  notes TEXT,
  total_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  received_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS purchase_orders_supplier_idx
  ON purchase_orders (supplier_id, created_at DESC);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id SERIAL PRIMARY KEY,
  purchase_order_id INT NOT NULL
    REFERENCES purchase_orders(id) ON DELETE CASCADE,
  inventory_id INT NOT NULL REFERENCES inventory(id) ON DELETE RESTRICT,
  quantity_ordered INT NOT NULL CHECK (quantity_ordered > 0),
  quantity_received INT NOT NULL DEFAULT 0
    CHECK (quantity_received >= 0 AND quantity_received <= quantity_ordered),
  unit_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
  UNIQUE (purchase_order_id, inventory_id)
);

-- Every stock change gets a row here. Sales, cancellations, receiving goods
-- and manual adjustments all use the same table.
CREATE TABLE IF NOT EXISTS stock_movements (
  id SERIAL PRIMARY KEY,
  inventory_id INT NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
  change INT NOT NULL,
  reason TEXT NOT NULL,
  reference_type TEXT,
  reference_id INT,
  note TEXT,
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS stock_movements_inventory_idx
  ON stock_movements (inventory_id, created_at DESC);
