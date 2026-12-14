const { pool } = require("../config/db");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// The order rows only. Stock is never touched here: goods change the stock
// when they are actually received (see receivePurchaseOrder).
const cleanItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw bad("Add at least one product to the purchase order");
  }

  const seen = new Set();
  return items.map((item) => {
    const inventoryId = Number(item.inventory_id);
    const quantity = Number(item.quantity_ordered);
    const cost = item.unit_cost === "" || item.unit_cost === undefined
      ? 0
      : Number(item.unit_cost);

    if (!inventoryId) throw bad("Choose a product variant for every line");
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw bad("Ordered quantity must be a whole number above zero");
    }
    if (!Number.isFinite(cost) || cost < 0) {
      throw bad("Unit cost must be zero or more");
    }
    if (seen.has(inventoryId)) {
      throw bad("The same product variant is listed twice");
    }
    seen.add(inventoryId);

    return { inventory_id: inventoryId, quantity_ordered: quantity, unit_cost: round2(cost) };
  });
};

const createPurchaseOrder = async (data, adminId) => {
  const supplierId = Number(data.supplier_id);
  if (!supplierId) throw bad("Choose a supplier");

  const items = cleanItems(data.items);
  const total = round2(
    items.reduce((sum, item) => sum + item.quantity_ordered * item.unit_cost, 0),
  );

  const expected = String(data.expected_date || "").trim() || null;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const supplier = await client.query(
      `SELECT id FROM suppliers WHERE id = $1;`,
      [supplierId],
    );
    if (!supplier.rows[0]) throw bad("Supplier not found", 404);

    const found = await client.query(
      `SELECT id FROM inventory WHERE id = ANY($1::int[]);`,
      [items.map((item) => item.inventory_id)],
    );
    if (found.rows.length !== items.length) {
      throw bad("One of the product variants no longer exists");
    }

    const order = (
      await client.query(
        `INSERT INTO purchase_orders
           (supplier_id, reference, status, expected_date, notes, total_cost, created_by)
         VALUES ($1,$2,'ordered',$3,$4,$5,$6)
         RETURNING *;`,
        [
          supplierId,
          String(data.reference || "").trim() || null,
          expected,
          String(data.notes || "").trim() || null,
          total,
          adminId || null,
        ],
      )
    ).rows[0];

    for (const item of items) {
      await client.query(
        `INSERT INTO purchase_order_items
           (purchase_order_id, inventory_id, quantity_ordered, unit_cost)
         VALUES ($1,$2,$3,$4);`,
        [order.id, item.inventory_id, item.quantity_ordered, item.unit_cost],
      );
    }

    await client.query("COMMIT");
    return order;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23503") throw bad("Supplier not found", 404);
    throw error;
  } finally {
    client.release();
  }
};

const listPurchaseOrders = async (status) => {
  const result = await pool.query(
    `SELECT po.*, s.name AS supplier_name,
       COALESCE(SUM(poi.quantity_ordered), 0)::int AS units_ordered,
       COALESCE(SUM(poi.quantity_received), 0)::int AS units_received,
       COUNT(poi.id)::int AS line_count
     FROM purchase_orders po
     JOIN suppliers s ON s.id = po.supplier_id
     LEFT JOIN purchase_order_items poi ON poi.purchase_order_id = po.id
     WHERE ($1::text IS NULL OR po.status = $1::text)
     GROUP BY po.id, s.name
     ORDER BY po.created_at DESC;`,
    [status || null],
  );
  return result.rows;
};

const getPurchaseOrder = async (id) => {
  const order = (
    await pool.query(
      `SELECT po.*, s.name AS supplier_name, s.phone AS supplier_phone,
              s.email AS supplier_email
       FROM purchase_orders po
       JOIN suppliers s ON s.id = po.supplier_id
       WHERE po.id = $1;`,
      [id],
    )
  ).rows[0];
  if (!order) return null;

  const items = await pool.query(
    `SELECT poi.*, p.name AS product_name, c.color_name, inv.sku,
            inv.stock_quantity
     FROM purchase_order_items poi
     JOIN inventory inv ON inv.id = poi.inventory_id
     JOIN products p ON p.id = inv.product_id
     LEFT JOIN colors c ON c.color_id = inv.color_id
     WHERE poi.purchase_order_id = $1
     ORDER BY poi.id ASC;`,
    [id],
  );

  return { ...order, items: items.rows };
};

// Receive goods. Only this function increases the stock, and every increase
// writes one stock_movements row. Over-receiving is refused.
const receivePurchaseOrder = async (id, receipts, adminId) => {
  const list = (Array.isArray(receipts) ? receipts : [])
    .map((r) => ({
      item_id: Number(r.item_id),
      quantity: Number(r.quantity),
    }))
    .filter((r) => r.item_id && Number.isInteger(r.quantity) && r.quantity > 0);

  if (list.length === 0) {
    throw bad("Enter the quantity that arrived for at least one line");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const order = (
      await client.query(
        `SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE;`,
        [id],
      )
    ).rows[0];
    if (!order) throw bad("Purchase order not found", 404);
    if (["received", "cancelled"].includes(order.status)) {
      throw bad(`This purchase order is already ${order.status}`);
    }

    const items = (
      await client.query(
        `SELECT * FROM purchase_order_items
         WHERE purchase_order_id = $1 ORDER BY id ASC FOR UPDATE;`,
        [id],
      )
    ).rows;

    for (const receipt of list) {
      const item = items.find((row) => row.id === receipt.item_id);
      if (!item) throw bad("One of the lines is not on this purchase order");

      const orderedQty = Number(item.quantity_ordered);
      const receivedQty = Number(item.quantity_received);
      if (receivedQty + receipt.quantity > orderedQty) {
        throw bad(
          `Cannot receive ${receipt.quantity}: only ${orderedQty - receivedQty} left on that line`,
        );
      }

      await client.query(
        `UPDATE purchase_order_items
         SET quantity_received = quantity_received + $1
         WHERE id = $2;`,
        [receipt.quantity, item.id],
      );

      const stock = await client.query(
        `UPDATE inventory SET stock_quantity = stock_quantity + $1
         WHERE id = $2 RETURNING id;`,
        [receipt.quantity, item.inventory_id],
      );
      if (stock.rowCount === 0) {
        throw bad("One of the product variants no longer exists");
      }

      await client.query(
        `INSERT INTO stock_movements
           (inventory_id, change, reason, reference_type, reference_id, note, created_by)
         VALUES ($1,$2,'purchase_received','purchase_order',$3,$4,$5);`,
        [
          item.inventory_id,
          receipt.quantity,
          id,
          order.reference ? `Purchase order ${order.reference}` : `Purchase order #${id}`,
          adminId || null,
        ],
      );

      item.quantity_received = receivedQty + receipt.quantity;
    }

    const complete = items.every(
      (row) => Number(row.quantity_received) >= Number(row.quantity_ordered),
    );
    const anyReceived = items.some((row) => Number(row.quantity_received) > 0);
    const status = complete ? "received" : anyReceived ? "partial" : order.status;

    const updated = (
      await client.query(
        `UPDATE purchase_orders
         SET status = $1, received_at = CASE WHEN $1 = 'received' THEN NOW() ELSE received_at END,
             updated_at = NOW()
         WHERE id = $2 RETURNING *;`,
        [status, id],
      )
    ).rows[0];

    await client.query("COMMIT");
    return updated;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const cancelPurchaseOrder = async (id) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const order = (
      await client.query(
        `SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE;`,
        [id],
      )
    ).rows[0];
    if (!order) throw bad("Purchase order not found", 404);
    if (order.status === "received") {
      throw bad("Received goods cannot be cancelled");
    }

    const received = await client.query(
      `SELECT COALESCE(SUM(quantity_received), 0)::int AS units
       FROM purchase_order_items WHERE purchase_order_id = $1;`,
      [id],
    );
    if (received.rows[0].units > 0) {
      throw bad("Goods were already received on this order");
    }

    const updated = (
      await client.query(
        `UPDATE purchase_orders SET status = 'cancelled', updated_at = NOW()
         WHERE id = $1 RETURNING *;`,
        [id],
      )
    ).rows[0];

    await client.query("COMMIT");
    return updated;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  createPurchaseOrder,
  listPurchaseOrders,
  getPurchaseOrder,
  receivePurchaseOrder,
  cancelPurchaseOrder,
  cleanItems,
};
