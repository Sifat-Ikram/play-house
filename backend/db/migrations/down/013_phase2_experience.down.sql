-- Undo migration 013. This deletes wishlists, registries, loyalty records,
-- promotions, collections, bundles and the new order/setting columns.
DROP TABLE IF EXISTS abandoned_cart_notices;
DROP TABLE IF EXISTS bundle_items;
DROP TABLE IF EXISTS bundles;
DROP TABLE IF EXISTS collection_products;
DROP TABLE IF EXISTS collections;
DROP TABLE IF EXISTS referrals;
DROP TABLE IF EXISTS loyalty_transactions;
DROP TABLE IF EXISTS loyalty_accounts;
DROP TABLE IF EXISTS promotions;
DROP TABLE IF EXISTS gift_registry_items;
DROP TABLE IF EXISTS gift_registries;
DROP TABLE IF EXISTS saved_comparisons;
DROP TABLE IF EXISTS recently_viewed;
DROP TABLE IF EXISTS wishlists;

ALTER TABLE orders DROP COLUMN IF EXISTS promotion_name;
ALTER TABLE orders DROP COLUMN IF EXISTS promotion_discount;
ALTER TABLE orders DROP COLUMN IF EXISTS loyalty_points_used;
ALTER TABLE orders DROP COLUMN IF EXISTS loyalty_discount;

ALTER TABLE store_settings DROP COLUMN IF EXISTS return_policy;
ALTER TABLE store_settings DROP COLUMN IF EXISTS shipping_policy;
ALTER TABLE store_settings DROP COLUMN IF EXISTS privacy_policy;
ALTER TABLE store_settings DROP COLUMN IF EXISTS terms_policy;
ALTER TABLE store_settings DROP COLUMN IF EXISTS cod_enabled;
ALTER TABLE store_settings DROP COLUMN IF EXISTS min_order_amount;
ALTER TABLE store_settings DROP COLUMN IF EXISTS max_item_quantity;
ALTER TABLE store_settings DROP COLUMN IF EXISTS return_window_days;
ALTER TABLE store_settings DROP COLUMN IF EXISTS loyalty_points_per_100;
ALTER TABLE store_settings DROP COLUMN IF EXISTS referral_reward_points;
ALTER TABLE store_settings DROP COLUMN IF EXISTS abandoned_cart_hours;
ALTER TABLE store_settings DROP COLUMN IF EXISTS setup_completed_at;

ALTER TABLE reviews DROP COLUMN IF EXISTS is_published;
ALTER TABLE products DROP COLUMN IF EXISTS learning_benefits;
ALTER TABLE products DROP COLUMN IF EXISTS safety_info;
