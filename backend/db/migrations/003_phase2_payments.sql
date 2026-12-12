-- Phase 2: payments (manual bKash/Nagad, SSLCommerz cards, record-only refunds)
-- Phase 3: OTP verification + notification log
-- Idempotent so it can be re-run safely against an existing database.

CREATE TABLE IF NOT EXISTS payment_transactions (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  sender_number TEXT,
  transaction_id TEXT,
  gateway_txn_id TEXT,
  gateway_val_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending_verification',
  verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  admin_note TEXT,
  raw_response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_order
  ON payment_transactions (order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status
  ON payment_transactions (status);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_payment_transactions_trx
  ON payment_transactions (method, transaction_id)
  WHERE transaction_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_payment_transactions_gateway
  ON payment_transactions (gateway_txn_id)
  WHERE gateway_txn_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS payment_refunds (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  note TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_refunds_order
  ON payment_refunds (order_id);

CREATE TABLE IF NOT EXISTS otp_codes (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  destination TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'email',
  purpose TEXT NOT NULL DEFAULT 'order_tracking',
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_codes_order
  ON otp_codes (order_id, purpose);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  channel TEXT NOT NULL,
  recipient TEXT,
  template TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_order
  ON notifications (order_id);
