-- Undo 003: remove payment, OTP and notification tables.
-- WARNING: this deletes all payment records.

DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS otp_codes;
DROP TABLE IF EXISTS payment_refunds;
DROP TABLE IF EXISTS payment_transactions;
