-- Undo 008: remove platform features.
-- WARNING: this deletes store settings, coupons, tickets and questions.

DROP TABLE IF EXISTS product_questions;
DROP TABLE IF EXISTS support_tickets;
DROP TABLE IF EXISTS coupons;
DROP TABLE IF EXISTS store_settings;

ALTER TABLE reviews DROP COLUMN IF EXISTS images;
ALTER TABLE users DROP COLUMN IF EXISTS permissions;

ALTER TABLE orders DROP COLUMN IF EXISTS gift_wrap_fee;
ALTER TABLE orders DROP COLUMN IF EXISTS gift_message;
ALTER TABLE orders DROP COLUMN IF EXISTS gift_wrap;
ALTER TABLE orders DROP COLUMN IF EXISTS discount_amount;
ALTER TABLE orders DROP COLUMN IF EXISTS coupon_code;
