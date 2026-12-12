const { pool } = require("../config/db");
const { normPhone } = require("./orderTracking.model");

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const TXN_FIELDS = `id, order_id, method, amount, sender_number, transaction_id,
  gateway_txn_id, gateway_val_id, status, verified_by, verified_at, admin_note,
  created_at, updated_at`;

const getOrderForPayment = async (
  orderId,
  { client = pool, forUpdate = false } = {},
) => {
  const result = await client.query(
    `SELECT * FROM orders WHERE id = $1${forUpdate ? " FOR UPDATE" : ""};`,
    [orderId],
  );
  return result.rows[0] || null;
};

const assertOrderAccess = (order, { userId = null, phone = "" } = {}) => {
  if (!order) throw bad("Order not found", 404);

  // Registered orders only belong to their owner. Guest orders are identified
  // by the phone number used at checkout.
  if (order.user_id) {
    if (!userId || Number(userId) !== Number(order.user_id)) {
      throw bad("Order not found", 404);
    }
  } else if (normPhone(order.phone) !== normPhone(phone)) {
    throw bad("Order not found", 404);
  }

  return order;
};

const getOrderForAccess = async (orderId, access) => {
  const order = await getOrderForPayment(orderId);
  return assertOrderAccess(order, access);
};

// An order holds its stock only until its payment window closes. After that the
// customer must start a new order so the price and stock are fresh.
const assertPayable = (order) => {
  if (!order) throw bad("Order not found", 404);
  if (["paid", "refunded"].includes(order.payment_status)) {
    throw bad("This order is already paid");
  }
  if (order.status === "cancelled") {
    throw bad(
      "This order was cancelled. Please place a new order to pay again.",
      409,
    );
  }
  if (
    order.payment_due_at &&
    new Date(order.payment_due_at).getTime() < Date.now()
  ) {
    throw bad(
      "The payment window for this order has passed. Please place a new order.",
      409,
    );
  }
  return order;
};

const getOrderTransactions = async (orderId) => {
  const result = await pool.query(
    `SELECT ${TXN_FIELDS} FROM payment_transactions
     WHERE order_id = $1 ORDER BY created_at DESC;`,
    [orderId],
  );
  return result.rows;
};

const getOrderRefunds = async (orderId) => {
  const result = await pool.query(
    `SELECT id, order_id, amount, note, created_by, created_at
     FROM payment_refunds WHERE order_id = $1 ORDER BY created_at DESC;`,
    [orderId],
  );
  return result.rows;
};

// Customer submitted a bKash/Nagad TrxID. The order moves to
// pending_verification; only an admin can mark it paid.
const submitManualPayment = async ({
  orderId,
  method,
  senderNumber,
  transactionId,
  userId = null,
  phone = "",
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const order = await getOrderForPayment(orderId, {
      client,
      forUpdate: true,
    });
    assertOrderAccess(order, { userId, phone });

    if (order.payment_method !== method) {
      throw bad("This order uses a different payment method");
    }
    assertPayable(order);

    // One review at a time. A rejected attempt can be replaced by a new TrxID.
    const inReview = await client.query(
      `SELECT 1 FROM payment_transactions
       WHERE order_id = $1 AND status IN ('pending', 'pending_verification');`,
      [orderId],
    );
    if (inReview.rowCount > 0) {
      throw bad(
        "A payment for this order is already under review. We will email you when it is checked.",
        409,
      );
    }

    const duplicate = await client.query(
      `SELECT 1 FROM payment_transactions
       WHERE method = $1 AND transaction_id = $2;`,
      [method, transactionId],
    );
    if (duplicate.rowCount > 0) {
      throw bad("This transaction ID has already been submitted", 409);
    }

    const transaction = (
      await client.query(
        `INSERT INTO payment_transactions
           (order_id, method, amount, sender_number, transaction_id, status)
         VALUES ($1, $2, $3, $4, $5, 'pending_verification')
         RETURNING ${TXN_FIELDS};`,
        [orderId, method, order.total, senderNumber, transactionId],
      )
    ).rows[0];

    await client.query(
      `UPDATE orders SET payment_status = 'pending_verification',
       updated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
      [orderId],
    );

    await client.query("COMMIT");
    return { order, transaction };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") {
      throw bad("This transaction ID has already been submitted", 409);
    }
    throw error;
  } finally {
    client.release();
  }
};

const beginCardPayment = async ({ order, gatewayTxnId }) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const locked = await getOrderForPayment(order.id, {
      client,
      forUpdate: true,
    });
    if (!locked) throw bad("Order not found", 404);
    if (locked.payment_method !== "card") {
      throw bad("This order does not use card payment");
    }
    assertPayable(locked);

    const transaction = (
      await client.query(
        `INSERT INTO payment_transactions
           (order_id, method, amount, gateway_txn_id, status)
         VALUES ($1, 'card', $2, $3, 'pending')
         RETURNING ${TXN_FIELDS};`,
        [locked.id, locked.total, gatewayTxnId],
      )
    ).rows[0];

    await client.query(
      `UPDATE orders SET payment_status = 'pending',
       updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND payment_status <> 'paid';`,
      [locked.id],
    );

    await client.query("COMMIT");
    return { order: locked, transaction };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// SSLCommerz redirects the browser back to us; this settles the session once.
const settleCardPayment = async ({
  gatewayTxnId,
  paid,
  status = "failed",
  valId = null,
  raw = null,
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = (
      await client.query(
        `SELECT ${TXN_FIELDS} FROM payment_transactions
         WHERE gateway_txn_id = $1 FOR UPDATE;`,
        [gatewayTxnId],
      )
    ).rows[0];

    if (!existing) throw bad("Payment session not found", 404);

    // The gateway can call success and IPN for the same session.
    if (existing.status === "paid") {
      const order = await getOrderForPayment(existing.order_id, { client });
      await client.query("COMMIT");
      return { transaction: existing, order };
    }

    const finalStatus = paid ? "paid" : status || "failed";

    const transaction = (
      await client.query(
        `UPDATE payment_transactions
         SET status = $1, gateway_val_id = $2, raw_response = $3,
             verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING ${TXN_FIELDS};`,
        [
          finalStatus,
          valId,
          raw ? JSON.stringify(raw) : null,
          existing.id,
        ],
      )
    ).rows[0];

    // A paid order becomes confirmed; the pending payment window is closed.
    await client.query(
      `UPDATE orders SET payment_status = $1,
         payment_due_at = CASE WHEN $1 = 'paid' THEN NULL ELSE payment_due_at END,
         status = CASE WHEN $1 = 'paid' AND status = 'pending' THEN 'confirmed' ELSE status END,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND payment_status <> 'refunded';`,
      [finalStatus, existing.order_id],
    );

    const order = await getOrderForPayment(existing.order_id, { client });

    await client.query("COMMIT");
    return { transaction, order };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const listTransactions = async (status = null) => {
  const result = await pool.query(
    `SELECT pt.id, pt.order_id, pt.method, pt.amount, pt.sender_number,
            pt.transaction_id, pt.gateway_txn_id, pt.status, pt.admin_note,
            pt.verified_at, pt.created_at,
            o.name, o.phone, o.email, o.total AS order_total,
            o.payment_method, o.status AS order_status, o.payment_due_at
     FROM payment_transactions pt
     JOIN orders o ON o.id = pt.order_id
     WHERE ($1::text IS NULL OR pt.status = $1::text)
     ORDER BY pt.created_at DESC
     LIMIT 200;`,
    [status || null],
  );
  return result.rows;
};

// Admin-only. Approving makes the order paid; rejecting marks the transaction
// failed so the customer can submit a corrected TrxID.
const verifyManualPayment = async ({
  transactionId,
  approved,
  note = "",
  adminId,
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = (
      await client.query(
        `SELECT ${TXN_FIELDS} FROM payment_transactions
         WHERE id = $1 FOR UPDATE;`,
        [transactionId],
      )
    ).rows[0];
    if (!existing) throw bad("Payment not found", 404);
    if (!["pending_verification", "pending"].includes(existing.status)) {
      throw bad("This payment has already been processed", 409);
    }

    const transaction = (
      await client.query(
        `UPDATE payment_transactions
         SET status = $1, verified_by = $2, verified_at = CURRENT_TIMESTAMP,
             admin_note = $3, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING ${TXN_FIELDS};`,
        [approved ? "paid" : "failed", adminId, note || null, transactionId],
      )
    ).rows[0];

    const order = await getOrderForPayment(existing.order_id, {
      client,
      forUpdate: true,
    });
    if (!order) throw bad("Order not found", 404);

    let updatedOrder;

    if (approved) {
      updatedOrder = (
        await client.query(
          `UPDATE orders SET payment_status = 'paid', payment_due_at = NULL,
             status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END,
             updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND payment_status <> 'refunded' RETURNING *;`,
          [order.id],
        )
      ).rows[0];
    } else {
      // A rejected TrxID cancels the order, so the held stock goes back.
      if (order.status === "pending") {
        const items = await client.query(
          `SELECT inventory_id, quantity FROM order_items WHERE order_id = $1;`,
          [order.id],
        );
        for (const item of items.rows) {
          await client.query(
            `UPDATE inventory SET stock_quantity = stock_quantity + $1
             WHERE id = $2;`,
            [item.quantity, item.inventory_id],
          );
        }
      }

      updatedOrder = (
        await client.query(
          `UPDATE orders SET payment_status = 'failed', payment_due_at = NULL,
             status = CASE WHEN status = 'pending' THEN 'cancelled' ELSE status END,
             updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND payment_status <> 'refunded' RETURNING *;`,
          [order.id],
        )
      ).rows[0];
    }

    await client.query("COMMIT");
    return { transaction, order: updatedOrder };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// Record-only refund: money is returned outside the app, this keeps the books.
const createRefund = async ({ orderId, amount, note = "", adminId }) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const order = await getOrderForPayment(orderId, {
      client,
      forUpdate: true,
    });
    if (!order) throw bad("Order not found", 404);
    if (!["paid", "refunded"].includes(order.payment_status)) {
      throw bad("Refunds are only allowed for paid orders");
    }

    const refunded = Number(
      (
        await client.query(
          `SELECT COALESCE(SUM(amount), 0) AS total FROM payment_refunds
           WHERE order_id = $1;`,
          [orderId],
        )
      ).rows[0].total,
    );
    const remaining = round2(Number(order.total) - refunded);
    const value = round2(amount);

    if (!Number.isFinite(value) || value <= 0) {
      throw bad("Enter a refund amount greater than zero");
    }
    if (value > remaining) {
      throw bad(`Refund exceeds the remaining refundable amount (${remaining})`);
    }

    const refund = (
      await client.query(
        `INSERT INTO payment_refunds (order_id, amount, note, created_by)
         VALUES ($1, $2, $3, $4)
         RETURNING id, order_id, amount, note, created_by, created_at;`,
        [orderId, value, note || null, adminId],
      )
    ).rows[0];

    const updated = (
      await client.query(
        `UPDATE orders SET payment_status = 'refunded',
         updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *;`,
        [orderId],
      )
    ).rows[0];

    await client.query("COMMIT");
    return { refund, order: updated };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  getOrderForPayment,
  getOrderForAccess,
  getOrderTransactions,
  getOrderRefunds,
  submitManualPayment,
  beginCardPayment,
  settleCardPayment,
  listTransactions,
  verifyManualPayment,
  createRefund,
};
