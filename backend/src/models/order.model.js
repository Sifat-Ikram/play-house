const { pool } = require("../config/db");
const env = require("../config/env");
const { paymentWindowMinutes } = require("../constants/payment");
const { resolveZone } = require("./deliveryZone.model");
const platform = require("./platform.model");
const promotionModel = require("./promotion.model");
const loyalty = require("./loyalty.model");

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const getCartItemsWithStock = async (client, { cartToken, userId }) => {
  const whereClause = userId
    ? `ci.user_id = $1`
    : `ci.cart_token = $1 AND ci.user_id IS NULL`;
  const param = userId || cartToken;

  const query = `
    SELECT
      ci.id AS cart_item_id,
      ci.inventory_id,
      ci.quantity,
      inv.selling_price,
      inv.stock_quantity,
      inv.mark_unavailable,
      p.name AS product_name
    FROM cart_items ci
    JOIN inventory inv ON inv.id = ci.inventory_id
    JOIN products p ON p.id = inv.product_id
    WHERE ${whereClause}
    FOR UPDATE OF inv;
  `;

  const result = await client.query(query, [param]);
  return result.rows;
};

// Buy Now sends its own item list. The cart is never read or cleared.
const getDirectItemsWithStock = async (client, items) => {
  const result = await client.query(
    `SELECT inv.id AS inventory_id, inv.selling_price, inv.stock_quantity,
            inv.mark_unavailable, p.name AS product_name
     FROM inventory inv
     JOIN products p ON p.id = inv.product_id
     WHERE inv.id = ANY($1::int[])
     FOR UPDATE OF inv;`,
    [items.map((item) => Number(item.inventory_id))],
  );
  const byId = new Map(result.rows.map((row) => [Number(row.inventory_id), row]));

  return items.map((item) => {
    const row = byId.get(Number(item.inventory_id));
    if (!row) {
      const error = new Error("One of the items is no longer available");
      error.statusCode = 400;
      throw error;
    }
    return { ...row, cart_item_id: null, quantity: Number(item.quantity) };
  });
};

const createOrder = async (data, { userId = null } = {}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const directItems =
      Array.isArray(data.items) && data.items.length > 0 ? data.items : null;

    const cartItems = directItems
      ? await getDirectItemsWithStock(client, directItems)
      : await getCartItemsWithStock(client, {
          cartToken: data.cart_token,
          userId,
        });

    if (cartItems.length === 0) {
      const error = new Error("Your cart is empty");
      error.statusCode = 400;
      throw error;
    }

    // Validate stock for every item
    for (const item of cartItems) {
      if (item.mark_unavailable) {
        const error = new Error(
          `${item.product_name} is currently unavailable`,
        );
        error.statusCode = 400;
        throw error;
      }

      if (item.stock_quantity < item.quantity) {
        const error = new Error(
          `Insufficient stock for ${item.product_name}. Only ${item.stock_quantity} left.`,
        );
        error.statusCode = 400;
        throw error;
      }
    }

    const subtotal = round2(
      cartItems.reduce(
        (sum, item) => sum + Number(item.selling_price) * item.quantity,
        0,
      ),
    );

    // Shipping is resolved from delivery_zones, never from client input and
    // never from a hardcoded table in code.
    const zone = await resolveZone(data.city, client);
    const shippingCost = round2(zone.cost);

    // A coupon is checked inside this transaction. The row lock stops two
    // buyers from using the last use at the same time.
    const coupon = data.coupon_code
      ? await platform.applyCoupon(client, data.coupon_code, subtotal)
      : null;

    // Settings are optional until migration 008 runs; VAT then falls back to
    // the environment value.
    let storeSettings = null;
    try {
      storeSettings = await platform.getSettings(client);
    } catch (error) {
      if (error.code !== "42P01") throw error;
    }

    // Phase 4: business rules are checked here, on the server, so the browser
    // cannot skip them.
    const paymentMethod = data.payment_method ?? "cod";
    const minOrder = Number(storeSettings?.min_order_amount || 0);
    if (minOrder > 0 && subtotal < minOrder) {
      const error = new Error(`Orders must be at least ${minOrder}`);
      error.statusCode = 400;
      throw error;
    }
    const maxQuantity = Number(storeSettings?.max_item_quantity || 0);
    if (maxQuantity > 0) {
      for (const item of cartItems) {
        if (item.quantity > maxQuantity) {
          const error = new Error(
            `You can buy up to ${maxQuantity} of ${item.product_name} in one order`,
          );
          error.statusCode = 400;
          throw error;
        }
      }
    }
    if (paymentMethod === "cod" && storeSettings?.cod_enabled === false) {
      const error = new Error("Cash on delivery is turned off. Choose another payment method.");
      error.statusCode = 400;
      throw error;
    }

    // The best active campaign applies automatically. Loyalty points can be
    // spent in the same transaction; both are capped by the subtotal.
    const promotion = await promotionModel.bestPromotion(client, subtotal, userId);
    const loyaltyUsed =
      userId && Number(data.loyalty_points) > 0
        ? await loyalty.redeem(client, userId, data.loyalty_points, subtotal)
        : { points: 0, discount: 0 };

    const discountAmount = round2(
      Math.min(
        subtotal,
        (coupon ? coupon.discount : 0) +
          (promotion ? promotion.discount : 0) +
          loyaltyUsed.discount,
      ),
    );
    const vatRate =
      storeSettings?.vat_rate === null || storeSettings?.vat_rate === undefined
        ? env.vatRate
        : Number(storeSettings.vat_rate);
    const vatAmount = round2((subtotal * vatRate) / 100);

    const giftWrap = data.gift_wrap === true;
    const giftWrapFee = giftWrap ? await platform.giftWrapFee(client) : 0;

    const total = round2(
      subtotal + shippingCost + vatAmount + giftWrapFee - discountAmount,
    );

    // The order is held as pending until the payment window closes. Card
    // buyers get a short window, mobile-wallet buyers get a longer one.
    const windowMinutes = paymentWindowMinutes(paymentMethod);
    const paymentDueAt = windowMinutes
      ? new Date(Date.now() + windowMinutes * 60 * 1000)
      : null;

    const orderResult = await client.query(
      `INSERT INTO orders (
        user_id, cart_token, name, email, phone,
        shipping_address, city, delivery_option, payment_method,
        subtotal, shipping_cost, vat_rate, vat_amount, total,
        coupon_code, discount_amount, gift_wrap, gift_message, gift_wrap_fee,
        promotion_name, promotion_discount, loyalty_points_used, loyalty_discount,
        status, payment_status, payment_due_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, 'pending', 'unpaid', $24)
      RETURNING *;`,
      [
        userId,
        data.cart_token ?? null,
        data.name,
        data.email,
        data.phone,
        data.shipping_address,
        data.city,
        zone.code,
        paymentMethod,
        subtotal,
        shippingCost,
        vatRate,
        vatAmount,
        total,
        coupon ? coupon.code : null,
        discountAmount,
        giftWrap,
        giftWrap ? String(data.gift_message || "").slice(0, 500) : null,
        giftWrapFee,
        promotion ? promotion.name : null,
        promotion ? promotion.discount : 0,
        loyaltyUsed.points,
        loyaltyUsed.discount,
        paymentDueAt,
      ],
    );

    const order = orderResult.rows[0];

    // Insert order items with price snapshot
    for (const item of cartItems) {
      await client.query(
        `INSERT INTO order_items (order_id, inventory_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4);`,
        [order.id, item.inventory_id, item.quantity, item.selling_price],
      );

      const upd = await client.query(
        `UPDATE inventory SET stock_quantity = stock_quantity - $1
         WHERE id = $2 AND stock_quantity >= $1 RETURNING id;`,
        [item.quantity, item.inventory_id],
      );
      if (upd.rowCount === 0) {
        const error = new Error(`Insufficient stock for ${item.product_name}`);
        error.statusCode = 400;
        throw error;
      }
    }

    if (coupon) await platform.markCouponUsed(client, coupon.code);

    // A Buy Now order leaves the cart exactly as it was.
    if (!directItems) {
      if (userId) {
        await client.query(`DELETE FROM cart_items WHERE user_id = $1;`, [
          userId,
        ]);
      } else {
        await client.query(
          `DELETE FROM cart_items WHERE cart_token = $1 AND user_id IS NULL;`,
          [data.cart_token],
        );
      }
    }

    await client.query("COMMIT");

    return order;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const getOrderById = async (id) => {
  const orderQuery = `SELECT * FROM orders WHERE id = $1;`;
  const orderResult = await pool.query(orderQuery, [id]);
  const order = orderResult.rows[0];

  if (!order) return null;

  const itemsQuery = `
    SELECT
      oi.*,
      p.name AS product_name,
      col.color_name,
      img.image_url AS display_image_url
    FROM order_items oi
    JOIN inventory inv ON inv.id = oi.inventory_id
    JOIN products p ON p.id = inv.product_id
    LEFT JOIN colors col ON col.color_id = inv.color_id
    LEFT JOIN LATERAL (
      SELECT image_url
      FROM inventory_images
      WHERE inventory_images.inventory_id = inv.id
        AND inventory_images.is_display_image = true
      ORDER BY created_at ASC
      LIMIT 1
    ) img ON true
    WHERE oi.order_id = $1;
  `;

  const itemsResult = await pool.query(itemsQuery, [id]);

  return { ...order, items: itemsResult.rows };
};

const getOrdersByUserId = async (userId) => {
  const query = `
    SELECT id, name, total, status, payment_status, payment_method, created_at,
           (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = orders.id)::int
             AS item_count
    FROM orders
    WHERE user_id = $1
    ORDER BY created_at DESC;
  `;
  const result = await pool.query(query, [userId]);
  return result.rows;
};

const getOrderSummary = async (userId) => {
  const result = await pool.query(
    `SELECT
       COUNT(*)::int AS total_orders,
       COUNT(*) FILTER (
         WHERE status IN ('pending', 'confirmed', 'shipped', 'return_requested')
       )::int AS active_orders,
       COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered_orders,
       COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'), 0) AS total_spent
     FROM orders WHERE user_id = $1;`,
    [userId],
  );
  return result.rows[0];
};

// "Buy again" copies the previous order into the signed-in cart. Quantities are
// capped by current stock and unavailable variants are reported, not silently
// added, so the cart never contains something the shop cannot sell.
const reorder = async (userId, orderId) => {
  const owned = await pool.query(
    `SELECT id FROM orders WHERE id = $1 AND user_id = $2;`,
    [orderId, userId],
  );
  if (!owned.rows[0]) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  const items = await pool.query(
    `SELECT oi.inventory_id, oi.quantity, inv.stock_quantity,
            inv.mark_unavailable, p.name AS product_name
     FROM order_items oi
     JOIN inventory inv ON inv.id = oi.inventory_id
     JOIN products p ON p.id = inv.product_id
     WHERE oi.order_id = $1;`,
    [orderId],
  );

  let added = 0;
  const skipped = [];

  for (const item of items.rows) {
    const stock = Number(item.stock_quantity) || 0;
    if (item.mark_unavailable || stock < 1) {
      skipped.push(item.product_name);
      continue;
    }

    const quantity = Math.min(Number(item.quantity) || 1, stock);
    await pool.query(
      `INSERT INTO cart_items (cart_token, inventory_id, quantity, user_id)
       VALUES (NULL, $1, $2, $3)
       ON CONFLICT (user_id, inventory_id) WHERE user_id IS NOT NULL
       DO UPDATE SET
         quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, $4),
         updated_at = CURRENT_TIMESTAMP;`,
      [item.inventory_id, quantity, userId, stock],
    );
    added += quantity;
  }

  if (added === 0 && skipped.length > 0) {
    const error = new Error(
      "None of these items are in stock right now. Please check back soon.",
    );
    error.statusCode = 400;
    throw error;
  }

  return { added, skipped };
};

// A customer may cancel their own order while it is still unpaid and the shop
// has not confirmed it. Stock is released at once, the same way the payment
// window sweep releases it.
const cancelMyOrder = async (userId, orderId) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const order = (
      await client.query(
        `SELECT * FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE;`,
        [orderId, userId],
      )
    ).rows[0];

    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      throw error;
    }

    const cancellable =
      order.status === "pending" &&
      ["unpaid", "failed"].includes(order.payment_status);

    if (!cancellable) {
      const error = new Error(
        ["pending_verification", "paid", "refunded"].includes(
          order.payment_status,
        )
          ? "This order has a payment in progress. Please contact us to cancel it."
          : "This order can no longer be cancelled",
      );
      error.statusCode = 400;
      throw error;
    }

    const items = await client.query(
      `SELECT inventory_id, quantity FROM order_items WHERE order_id = $1;`,
      [orderId],
    );
    for (const item of items.rows) {
      await client.query(
        `UPDATE inventory SET stock_quantity = stock_quantity + $1 WHERE id = $2;`,
        [item.quantity, item.inventory_id],
      );
    }

    await client.query(
      `UPDATE payment_transactions
       SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE order_id = $1 AND status IN ('pending', 'failed', 'pending_verification');`,
      [orderId],
    );

    const updated = (
      await client.query(
        `UPDATE orders
         SET status = 'cancelled', payment_status = 'cancelled',
             payment_due_at = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *;`,
        [orderId],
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
  createOrder,
  getOrderById,
  getOrdersByUserId,
  getOrderSummary,
  reorder,
  cancelMyOrder,
};
