const { pool } = require("../config/db");

// Orders that need money before they are confirmed. Cash on delivery never
// expires because it is paid at the door.
const PREPAID_METHODS = ["card", "bkash", "nagad"];

// A payment under review must not be swept away while an admin checks it.
const EXPIRABLE_PAYMENT_STATUSES = ["unpaid", "pending", "failed", "cancelled"];

const findExpired = async (limit = 25) => {
  const result = await pool.query(
    `SELECT id FROM orders
     WHERE status = 'pending'
       AND payment_method = ANY($2::text[])
       AND payment_status = ANY($3::text[])
       AND payment_due_at IS NOT NULL
       AND payment_due_at < NOW()
     ORDER BY payment_due_at ASC
     LIMIT $1;`,
    [limit, PREPAID_METHODS, EXPIRABLE_PAYMENT_STATUSES],
  );
  return result.rows;
};

const cancelExpired = async (id) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const order = (
      await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE;`, [id])
    ).rows[0];

    if (
      !order ||
      order.status !== "pending" ||
      !order.payment_due_at ||
      new Date(order.payment_due_at).getTime() >= Date.now() ||
      !EXPIRABLE_PAYMENT_STATUSES.includes(order.payment_status)
    ) {
      await client.query("ROLLBACK");
      return null;
    }

    // The stock was reserved when the order was placed, so give it back.
    const items = await client.query(
      `SELECT inventory_id, quantity FROM order_items WHERE order_id = $1;`,
      [id],
    );
    for (const item of items.rows) {
      await client.query(
        `UPDATE inventory SET stock_quantity = stock_quantity + $1 WHERE id = $2;`,
        [item.quantity, item.inventory_id],
      );
    }

    await client.query(
      `UPDATE payment_transactions
       SET status = 'cancelled',
           admin_note = COALESCE(admin_note, 'Payment window expired'),
           updated_at = CURRENT_TIMESTAMP
       WHERE order_id = $1 AND status IN ('pending', 'failed');`,
      [id],
    );

    const updated = (
      await client.query(
        `UPDATE orders
         SET status = 'cancelled', payment_status = 'cancelled',
             payment_due_at = NULL, updated_at = CURRENT_TIMESTAMP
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

// Cancels every pending order whose payment window has closed and returns the
// orders that were cancelled, so the caller can email the customers.
const expireStaleOrders = async ({ limit = 25 } = {}) => {
  const rows = await findExpired(limit);
  const expired = [];

  for (const row of rows) {
    const order = await cancelExpired(row.id);
    if (order) expired.push(order);
  }

  return expired;
};

// Reconciliation list for the admin panel: orders that still wait for money.
const listAwaitingPayment = async () => {
  const result = await pool.query(
    `SELECT o.id, o.name, o.phone, o.email, o.total, o.payment_method,
            o.payment_status, o.payment_due_at, o.created_at,
            (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id)::int
              AS item_count
     FROM orders o
     WHERE o.status = 'pending'
       AND o.payment_method = ANY($1::text[])
       AND o.payment_status = ANY($2::text[])
     ORDER BY o.payment_due_at ASC NULLS LAST, o.created_at DESC
     LIMIT 200;`,
    [PREPAID_METHODS, EXPIRABLE_PAYMENT_STATUSES],
  );
  return result.rows;
};

module.exports = {
  PREPAID_METHODS,
  findExpired,
  cancelExpired,
  expireStaleOrders,
  listAwaitingPayment,
};
