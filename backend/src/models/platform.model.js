const { pool } = require("../config/db");

const badRequest = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// ---------------- Store settings ----------------

const getSettings = async (client = pool) => {
  const result = await client.query(
    `SELECT * FROM store_settings WHERE id = 1;`,
  );
  return result.rows[0] || null;
};

const updateSettings = async (data) => {
  const current = (await getSettings()) || {};
  const pick = (key) =>
    data[key] === undefined ? current[key] ?? null : data[key];

  const result = await pool.query(
    `UPDATE store_settings SET
       store_name = $1, tagline = $2, logo_url = $3, favicon_url = $4,
       currency = $5, support_email = $6, support_phone = $7, address = $8,
       facebook_url = $9, instagram_url = $10, whatsapp_url = $11,
       vat_rate = $12, gift_wrap_fee = $13, low_stock_threshold = $14,
       return_policy = $15, shipping_policy = $16, privacy_policy = $17,
       terms_policy = $18, cod_enabled = $19, min_order_amount = $20,
       max_item_quantity = $21, return_window_days = $22,
       loyalty_points_per_100 = $23, referral_reward_points = $24,
       abandoned_cart_hours = $25,
       updated_at = NOW()
     WHERE id = 1
     RETURNING *;`,
    [
      String(pick("store_name") || "Play House"),
      String(pick("tagline") || ""),
      pick("logo_url"),
      pick("favicon_url"),
      String(pick("currency") || "BDT"),
      pick("support_email"),
      pick("support_phone"),
      pick("address"),
      pick("facebook_url"),
      pick("instagram_url"),
      pick("whatsapp_url"),
      pick("vat_rate") === null || pick("vat_rate") === ""
        ? null
        : Number(pick("vat_rate")),
      Number(pick("gift_wrap_fee") || 0),
      (() => {
        const value = pick("low_stock_threshold");
        const number = Number(value);
        if (value === null || value === "" || !Number.isFinite(number)) return 5;
        return Math.max(0, Math.floor(number));
      })(),
      pick("return_policy"),
      pick("shipping_policy"),
      pick("privacy_policy"),
      pick("terms_policy"),
      pick("cod_enabled") !== false,
      Math.max(0, Number(pick("min_order_amount") || 0)),
      Math.max(1, Math.trunc(Number(pick("max_item_quantity") || 10))),
      Math.max(1, Math.trunc(Number(pick("return_window_days") || 7))),
      Math.max(0, Number(pick("loyalty_points_per_100") || 1)),
      Math.max(0, Math.trunc(Number(pick("referral_reward_points") || 50))),
      Math.max(1, Math.trunc(Number(pick("abandoned_cart_hours") || 24))),
    ],
  );
  return result.rows[0];
};

const publicSettings = async () => {
  // Before migration 008 runs, the table does not exist yet. The storefront
  // must still load, so fall back to the defaults in that case.
  let s = null;
  try {
    s = await getSettings();
  } catch (error) {
    if (error.code !== "42P01") throw error;
  }
  return {
    store_name: s?.store_name || "Play House",
    tagline: s?.tagline || "",
    logo_url: s?.logo_url || null,
    favicon_url: s?.favicon_url || null,
    currency: s?.currency || "BDT",
    support_email: s?.support_email || null,
    support_phone: s?.support_phone || null,
    address: s?.address || null,
    facebook_url: s?.facebook_url || null,
    instagram_url: s?.instagram_url || null,
    whatsapp_url: s?.whatsapp_url || null,
    vat_rate: s?.vat_rate === null ? null : Number(s?.vat_rate ?? 0),
    gift_wrap_fee: Number(s?.gift_wrap_fee || 0),
    return_policy: s?.return_policy || null,
    shipping_policy: s?.shipping_policy || null,
    privacy_policy: s?.privacy_policy || null,
    terms_policy: s?.terms_policy || null,
    cod_enabled: s?.cod_enabled !== false,
    min_order_amount: Number(s?.min_order_amount || 0),
    max_item_quantity: Number(s?.max_item_quantity || 10),
    return_window_days: Number(s?.return_window_days || 7),
  };
};

// ---------------- Coupons ----------------

const listCoupons = async () => {
  const result = await pool.query(`SELECT * FROM coupons ORDER BY id DESC;`);
  return result.rows;
};

const couponBody = (data) => ({
  code: String(data.code || "")
    .trim()
    .toUpperCase(),
  description: String(data.description || "").trim(),
  discount_type: data.discount_type === "fixed" ? "fixed" : "percent",
  discount_value: Number(data.discount_value),
  min_order: Number(data.min_order || 0),
  max_uses:
    data.max_uses === null || data.max_uses === "" || data.max_uses === undefined
      ? null
      : Number(data.max_uses),
  starts_at: data.starts_at || null,
  ends_at: data.ends_at || null,
  is_active: data.is_active !== false,
});

const createCoupon = async (data) => {
  const c = couponBody(data);
  if (!c.code || !/^[A-Z0-9_-]{3,30}$/.test(c.code)) {
    throw badRequest("Use a code of 3-30 letters, digits, - or _");
  }
  if (!(c.discount_value > 0)) throw badRequest("Discount must be more than 0");
  if (c.discount_type === "percent" && c.discount_value > 100) {
    throw badRequest("A percentage discount cannot be more than 100");
  }

  const result = await pool.query(
    `INSERT INTO coupons
      (code, description, discount_type, discount_value, min_order, max_uses, starts_at, ends_at, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *;`,
    [
      c.code,
      c.description,
      c.discount_type,
      c.discount_value,
      c.min_order,
      c.max_uses,
      c.starts_at,
      c.ends_at,
      c.is_active,
    ],
  );
  return result.rows[0];
};

const updateCoupon = async (id, data) => {
  const c = couponBody(data);
  if (!c.code || !/^[A-Z0-9_-]{3,30}$/.test(c.code)) {
    throw badRequest("Use a code of 3-30 letters, digits, - or _");
  }
  if (!(c.discount_value > 0)) throw badRequest("Discount must be more than 0");
  if (c.discount_type === "percent" && c.discount_value > 100) {
    throw badRequest("A percentage discount cannot be more than 100");
  }

  const result = await pool.query(
    `UPDATE coupons SET
       code = $1, description = $2, discount_type = $3, discount_value = $4,
       min_order = $5, max_uses = $6, starts_at = $7, ends_at = $8, is_active = $9
     WHERE id = $10
     RETURNING *;`,
    [
      c.code,
      c.description,
      c.discount_type,
      c.discount_value,
      c.min_order,
      c.max_uses,
      c.starts_at,
      c.ends_at,
      c.is_active,
      id,
    ],
  );
  return result.rows[0] || null;
};

const deleteCoupon = async (id) => {
  const result = await pool.query(
    `DELETE FROM coupons WHERE id = $1 RETURNING id;`,
    [id],
  );
  return result.rows[0] || null;
};

const couponDiscount = (coupon, subtotal) => {
  const value = Number(coupon.discount_value);
  const discount =
    coupon.discount_type === "percent" ? (subtotal * value) / 100 : value;
  return round2(Math.min(discount, subtotal));
};

// Called with a transaction client while an order is created. The row is
// locked so two buyers cannot use the last use of a coupon at the same time.
const applyCoupon = async (client, code, subtotal) => {
  const normalized = String(code || "")
    .trim()
    .toUpperCase();
  if (!normalized) return null;

  const result = await client.query(
    `SELECT * FROM coupons WHERE code = $1 FOR UPDATE;`,
    [normalized],
  );
  const coupon = result.rows[0];
  if (!coupon || !coupon.is_active) throw badRequest("This coupon is not valid");

  const now = Date.now();
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > now) {
    throw badRequest("This coupon is not active yet");
  }
  if (coupon.ends_at && new Date(coupon.ends_at).getTime() < now) {
    throw badRequest("This coupon has expired");
  }
  if (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses) {
    throw badRequest("This coupon has reached its limit");
  }
  if (subtotal < Number(coupon.min_order)) {
    throw badRequest(
      `This coupon needs an order of at least ${Number(coupon.min_order)}`,
    );
  }

  return {
    code: coupon.code,
    discount: couponDiscount(coupon, subtotal),
  };
};

const checkCoupon = async (code, subtotal) => {
  const client = await pool.connect();
  try {
    const applied = await applyCoupon(client, code, Number(subtotal) || 0);
    if (!applied) throw badRequest("Enter a coupon code");
    return applied;
  } finally {
    client.release();
  }
};

const markCouponUsed = async (client, code) => {
  await client.query(
    `UPDATE coupons SET used_count = used_count + 1 WHERE code = $1;`,
    [code],
  );
};

const giftWrapFee = async (client) => {
  const settings = await getSettings(client);
  return round2(settings?.gift_wrap_fee || 0);
};

// ---------------- Support tickets ----------------

const createTicket = async (data, userId = null) => {
  const name = String(data.name || "").trim();
  const email = String(data.email || "").trim();
  const subject = String(data.subject || "").trim();
  const message = String(data.message || "").trim();

  if (!name || !email || !subject || !message) {
    throw badRequest("Name, email, subject and message are required");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw badRequest("Please provide a valid email address");
  }
  if (message.length > 4000) throw badRequest("Message is too long");

  const result = await pool.query(
    `INSERT INTO support_tickets (user_id, name, email, subject, message)
     VALUES ($1,$2,$3,$4,$5) RETURNING *;`,
    [userId, name, email, subject, message],
  );
  return result.rows[0];
};

const listTickets = async (status) => {
  const result = status
    ? await pool.query(
        `SELECT * FROM support_tickets WHERE status = $1 ORDER BY created_at DESC;`,
        [status],
      )
    : await pool.query(`SELECT * FROM support_tickets ORDER BY created_at DESC;`);
  return result.rows;
};

const listMyTickets = async (userId) => {
  const result = await pool.query(
    `SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC;`,
    [userId],
  );
  return result.rows;
};

const updateTicket = async (id, data, adminId) => {
  const status = ["open", "in_progress", "resolved", "closed"].includes(
    data.status,
  )
    ? data.status
    : null;
  const reply =
    data.admin_reply === undefined ? undefined : String(data.admin_reply || "");

  const result = await pool.query(
    `UPDATE support_tickets SET
       status = COALESCE($1, status),
       admin_reply = COALESCE($2, admin_reply),
       replied_at = CASE WHEN $2::text IS NULL THEN replied_at ELSE NOW() END,
       updated_at = NOW()
     WHERE id = $3
     RETURNING *;`,
    [status, reply ?? null, id],
  );
  void adminId;
  return result.rows[0] || null;
};

// ---------------- Product questions ----------------

const listQuestions = async (productId, onlyPublished = true) => {
  const result = await pool.query(
    `SELECT id, product_id, name, question, answer, answered_at, created_at
     FROM product_questions
     WHERE product_id = $1 AND ($2::boolean = false OR is_published = true)
     ORDER BY created_at DESC;`,
    [productId, onlyPublished],
  );
  return result.rows;
};

const listAllQuestions = async () => {
  const result = await pool.query(
    `SELECT q.*, p.name AS product_name
     FROM product_questions q
     JOIN products p ON p.id = q.product_id
     ORDER BY q.created_at DESC LIMIT 200;`,
  );
  return result.rows;
};

const askQuestion = async (productId, data, userId = null) => {
  const name = String(data.name || "").trim();
  const question = String(data.question || "").trim();
  if (!name || !question) throw badRequest("Name and question are required");
  if (question.length > 1000) throw badRequest("Question is too long");

  const exists = await pool.query(`SELECT id FROM products WHERE id = $1;`, [
    productId,
  ]);
  if (!exists.rows[0]) {
    const error = new Error("Product not found");
    error.statusCode = 404;
    throw error;
  }

  const result = await pool.query(
    `INSERT INTO product_questions (product_id, user_id, name, question)
     VALUES ($1,$2,$3,$4) RETURNING *;`,
    [productId, userId, name, question],
  );
  return result.rows[0];
};

const answerQuestion = async (id, data, adminId) => {
  const answer = String(data.answer || "").trim();
  if (!answer) throw badRequest("Write an answer first");

  const result = await pool.query(
    `UPDATE product_questions SET answer = $1, answered_by = $2,
       answered_at = NOW(), is_published = COALESCE($3, is_published)
     WHERE id = $4 RETURNING *;`,
    [answer, adminId, data.is_published, id],
  );
  return result.rows[0] || null;
};

// ---------------- Reports ----------------

const profitReport = async (from, to) => {
  const start = from || "1970-01-01";
  const end = to || "2999-12-31";

  const summary = await pool.query(
    `SELECT
       COALESCE(SUM(oi.quantity * oi.unit_price), 0)::float AS revenue,
       COALESCE(SUM(oi.quantity * inv.buying_price), 0)::float AS cost,
       COALESCE(SUM(oi.quantity), 0)::int AS units,
       COUNT(DISTINCT o.id)::int AS orders
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN inventory inv ON inv.id = oi.inventory_id
     WHERE o.status NOT IN ('cancelled', 'returned', 'refunded')
       AND o.created_at::date BETWEEN $1::date AND $2::date;`,
    [start, end],
  );

  const byProduct = await pool.query(
    `SELECT p.name,
            SUM(oi.quantity)::int AS units,
            COALESCE(SUM(oi.quantity * oi.unit_price), 0)::float AS revenue,
            COALESCE(SUM(oi.quantity * inv.buying_price), 0)::float AS cost
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN inventory inv ON inv.id = oi.inventory_id
     JOIN products p ON p.id = inv.product_id
     WHERE o.status NOT IN ('cancelled', 'returned', 'refunded')
       AND o.created_at::date BETWEEN $1::date AND $2::date
     GROUP BY p.id, p.name
     ORDER BY revenue DESC LIMIT 100;`,
    [start, to || "2999-12-31"],
  );

  const row = summary.rows[0] || { revenue: 0, cost: 0, units: 0, orders: 0 };
  return {
    ...row,
    profit: round2(Number(row.revenue) - Number(row.cost)),
    by_product: byProduct.rows.map((p) => ({
      ...p,
      profit: round2(Number(p.revenue) - Number(p.cost)),
    })),
  };
};

const customerRows = async () => {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone_number, u.created_at::date AS joined,
            COUNT(o.id)::int AS orders,
            COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::float AS total_spent
     FROM users u
     LEFT JOIN orders o ON o.user_id = u.id AND o.status <> 'cancelled'
     GROUP BY u.id
     ORDER BY total_spent DESC;`,
  );
  return result.rows;
};

const financialRows = async (from, to) => {
  const result = await pool.query(
    `SELECT o.id AS order_id, o.created_at::date AS date, o.name, o.phone,
            o.payment_method, o.payment_status, o.status,
            o.subtotal, o.discount_amount, o.shipping_cost, o.vat_amount,
            o.total
     FROM orders o
     WHERE o.created_at::date BETWEEN $1::date AND $2::date
     ORDER BY o.created_at DESC;`,
    [from || "1970-01-01", to || "2999-12-31"],
  );
  return result.rows;
};

module.exports = {
  getSettings,
  updateSettings,
  publicSettings,
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  checkCoupon,
  applyCoupon,
  markCouponUsed,
  giftWrapFee,
  createTicket,
  listTickets,
  listMyTickets,
  updateTicket,
  listQuestions,
  listAllQuestions,
  askQuestion,
  answerQuestion,
  profitReport,
  customerRows,
  financialRows,
};
