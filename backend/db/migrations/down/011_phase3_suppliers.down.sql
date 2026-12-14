-- Undo migration 011. This deletes supplier and purchase order records.
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS purchase_order_items;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS supplier_products;
DROP TABLE IF EXISTS suppliers;
