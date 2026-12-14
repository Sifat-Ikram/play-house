const { pool } = require("../config/db");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const lookup = async (code) => {
  const value = String(code || "").trim();
  if (!value) throw bad("Enter a barcode or SKU");

  const result = await pool.query(
    `SELECT inv.id AS inventory_id, inv.sku, inv.barcode, inv.stock_quantity,
            inv.selling_price, inv.buying_price, p.id AS product_id,
            p.name AS product_name, col.color_name
     FROM inventory inv
     JOIN products p ON p.id = inv.product_id
     LEFT JOIN colors col ON col.color_id = inv.color_id
     WHERE inv.barcode = $1 OR UPPER(inv.sku) = UPPER($1)
     LIMIT 1;`,
    [value],
  );

  if (!result.rows[0]) throw bad("No product with this barcode or SKU", 404);
  return result.rows[0];
};

const setBarcode = async (inventoryId, code) => {
  const value = String(code || "").trim() || null;
  if (value && value.length > 64) throw bad("Barcode is too long");

  try {
    const result = await pool.query(
      `UPDATE inventory SET barcode = $1, updated_at = NOW()
       WHERE id = $2 RETURNING id, sku, barcode;`,
      [value, inventoryId],
    );
    if (!result.rows[0]) throw bad("Product variant not found", 404);
    return result.rows[0];
  } catch (error) {
    if (error.code === "23505") throw bad("This barcode is already used by another variant");
    throw error;
  }
};

// Manual correction of the stock count. Every change writes one history row,
// so a wrong number can always be traced.
const adjustStock = async (inventoryId, change, note, adminId) => {
  const delta = Number(change);
  if (!Number.isInteger(delta) || delta === 0) {
    throw bad("Enter a whole number to add or subtract (not zero)");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const current = (
      await client.query(
        `SELECT id, stock_quantity FROM inventory WHERE id = $1 FOR UPDATE;`,
        [inventoryId],
      )
    ).rows[0];
    if (!current) throw bad("Product variant not found", 404);

    const next = Number(current.stock_quantity) + delta;
    if (next < 0) throw bad("Stock cannot go below zero");

    await client.query(
      `UPDATE inventory SET stock_quantity = $1, updated_at = NOW() WHERE id = $2;`,
      [next, inventoryId],
    );

    await client.query(
      `INSERT INTO stock_movements
         (inventory_id, change, reason, reference_type, note, created_by)
       VALUES ($1,$2,'adjustment','manual',NULL,$3,$4);`,
      [inventoryId, delta, String(note || "").trim() || null, adminId || null],
    );

    await client.query("COMMIT");
    return { inventory_id: inventoryId, stock_quantity: next };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const lowStockAlerts = async () => {
  const result = await pool.query(
    `SELECT inv.id AS inventory_id, inv.sku, inv.barcode, inv.stock_quantity,
            COALESCE(inv.low_stock_threshold, ss.low_stock_threshold, 5)::int AS threshold,
            p.name AS product_name, col.color_name,
            COALESCE(sold.units, 0)::int AS sold_30d,
            GREATEST(
              0,
              CEIL(GREATEST(
                COALESCE(inv.low_stock_threshold, ss.low_stock_threshold, 5),
                COALESCE(sold.units, 0) / 2.0
              )) - inv.stock_quantity
            )::int AS suggested_reorder
     FROM inventory inv
     JOIN products p ON p.id = inv.product_id
     LEFT JOIN colors col ON col.color_id = inv.color_id
     LEFT JOIN store_settings ss ON ss.id = 1
     LEFT JOIN LATERAL (
       SELECT COALESCE(SUM(oi.quantity), 0)::int AS units
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.inventory_id = inv.id
         AND o.status NOT IN ('cancelled', 'returned', 'refunded')
         AND o.created_at >= NOW() - INTERVAL '30 days'
     ) sold ON true
     WHERE inv.stock_quantity <= COALESCE(inv.low_stock_threshold, ss.low_stock_threshold, 5)
     ORDER BY inv.stock_quantity ASC, p.name ASC;`,
  );
  return result.rows;
};

const adjustmentHistory = async (inventoryId) => {
  const result = await pool.query(
    `SELECT m.id, m.change, m.reason, m.note, m.created_at,
            u.name AS admin_name
     FROM stock_movements m
     LEFT JOIN users u ON u.id = m.created_by
     WHERE m.inventory_id = $1
     ORDER BY m.created_at DESC
     LIMIT 100;`,
    [inventoryId],
  );
  return result.rows;
};

module.exports = {
  lookup,
  setBarcode,
  adjustStock,
  lowStockAlerts,
  adjustmentHistory,
};
