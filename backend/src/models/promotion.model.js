const { pool } = require("../config/db");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// ---------------- Admin: campaigns ----------------

const listPromotions = async () => {
  const result = await pool.query(`SELECT * FROM promotions ORDER BY id DESC;`);
  return result.rows;
};

const promotionBody = (data) => {
  const discountType = data.discount_type === "fixed" ? "fixed" : "percent";
  const value = Number(data.discount_value);
  if (!(value > 0)) throw bad("Discount must be more than 0");
  if (discountType === "percent" && value > 100) {
    throw bad("A percentage discount cannot be more than 100");
  }
  const audience = ["all", "new", "returning"].includes(data.audience)
    ? data.audience
    : "all";
  return {
    name: String(data.name || "").trim(),
    description: String(data.description || "").trim(),
    discount_type: discountType,
    discount_value: value,
    min_order: Number(data.min_order || 0),
    max_discount:
      data.max_discount === "" || data.max_discount === null || data.max_discount === undefined
        ? null
        : Number(data.max_discount),
    audience,
    starts_at: data.starts_at || null,
    ends_at: data.ends_at || null,
    is_active: data.is_active !== false,
  };
};

const createPromotion = async (data) => {
  const p = promotionBody(data);
  if (!p.name) throw bad("Promotion name is required");
  const result = await pool.query(
    `INSERT INTO promotions
       (name, description, discount_type, discount_value, min_order,
        max_discount, audience, starts_at, ends_at, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *;`,
    [
      p.name,
      p.description,
      p.discount_type,
      p.discount_value,
      p.min_order,
      p.max_discount,
      p.audience,
      p.starts_at,
      p.ends_at,
      p.is_active,
    ],
  );
  return result.rows[0];
};

const updatePromotion = async (id, data) => {
  const p = promotionBody(data);
  if (!p.name) throw bad("Promotion name is required");
  const result = await pool.query(
    `UPDATE promotions SET
       name = $1, description = $2, discount_type = $3, discount_value = $4,
       min_order = $5, max_discount = $6, audience = $7, starts_at = $8,
       ends_at = $9, is_active = $10
     WHERE id = $11 RETURNING *;`,
    [
      p.name,
      p.description,
      p.discount_type,
      p.discount_value,
      p.min_order,
      p.max_discount,
      p.audience,
      p.starts_at,
      p.ends_at,
      p.is_active,
      Number(id),
    ],
  );
  return result.rows[0] || null;
};

const deletePromotion = async (id) => {
  const result = await pool.query(
    `DELETE FROM promotions WHERE id = $1 RETURNING id;`,
    [Number(id)],
  );
  return result.rows[0] || null;
};

// The best active campaign for this order. Runs inside the order transaction.
const bestPromotion = async (client, subtotal, userId = null) => {
  let orderCount = 0;
  if (userId) {
    const counted = await client.query(
      `SELECT COUNT(*)::int AS count FROM orders WHERE user_id = $1;`,
      [userId],
    );
    orderCount = counted.rows[0]?.count || 0;
  }

  const result = await client.query(
    `SELECT * FROM promotions
     WHERE is_active = true
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
       AND min_order <= $1
     ORDER BY discount_value DESC;`,
    [subtotal],
  );

  let best = null;
  for (const promotion of result.rows) {
    if (promotion.audience === "new" && orderCount > 0) continue;
    if (promotion.audience === "returning" && (!userId || orderCount === 0)) {
      continue;
    }

    const raw =
      promotion.discount_type === "percent"
        ? (subtotal * Number(promotion.discount_value)) / 100
        : Number(promotion.discount_value);
    let discount = Math.min(raw, subtotal);
    if (promotion.max_discount !== null) {
      discount = Math.min(discount, Number(promotion.max_discount));
    }
    discount = round2(discount);
    if (!best || discount > best.discount) {
      best = { name: promotion.name, discount };
    }
  }
  return best;
};

// ---------------- Admin: collections ----------------

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const createCollection = async (data) => {
  const title = String(data.title || "").trim();
  if (!title) throw bad("Collection title is required");
  const slug = slugify(data.slug || title);
  if (!slug) throw bad("Collection needs a valid name");
  const result = await pool.query(
    `INSERT INTO collections (slug, title, description, image_url, is_active, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *;`,
    [
      slug,
      title,
      String(data.description || "").trim(),
      String(data.image_url || "").trim() || null,
      data.is_active !== false,
      Number(data.sort_order || 0),
    ],
  );
  return result.rows[0];
};

const updateCollection = async (id, data) => {
  const title = String(data.title || "").trim();
  if (!title) throw bad("Collection title is required");
  const result = await pool.query(
    `UPDATE collections SET slug = $1, title = $2, description = $3,
       image_url = $4, is_active = $5, sort_order = $6
     WHERE id = $7 RETURNING *;`,
    [
      slugify(data.slug || title),
      title,
      String(data.description || "").trim(),
      String(data.image_url || "").trim() || null,
      data.is_active !== false,
      Number(data.sort_order || 0),
      Number(id),
    ],
  );
  return result.rows[0] || null;
};

const deleteCollection = async (id) => {
  const result = await pool.query(
    `DELETE FROM collections WHERE id = $1 RETURNING id;`,
    [Number(id)],
  );
  return result.rows[0] || null;
};

const setCollectionProducts = async (id, productIds) => {
  const ids = (Array.isArray(productIds) ? productIds : [])
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM collection_products WHERE collection_id = $1;`, [
      Number(id),
    ]);
    let order = 0;
    for (const productId of ids) {
      await client.query(
        `INSERT INTO collection_products (collection_id, product_id, sort_order)
         VALUES ($1,$2,$3) ON CONFLICT DO NOTHING;`,
        [Number(id), productId, order++],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return { collection_id: Number(id), product_count: ids.length };
};

// ---------------- Admin: bundles ----------------

const listBundlesAdmin = async () => {
  const result = await pool.query(
    `SELECT b.*,
       (SELECT COUNT(*)::int FROM bundle_items bi WHERE bi.bundle_id = b.id)
         AS item_count
     FROM bundles b ORDER BY b.id DESC;`,
  );
  return result.rows;
};

const createBundle = async (data) => {
  const title = String(data.title || "").trim();
  if (!title) throw bad("Bundle title is required");
  const slug = slugify(data.slug || title);
  if (!slug) throw bad("Bundle needs a valid name");
  const result = await pool.query(
    `INSERT INTO bundles (slug, title, description, discount_percent, is_active)
     VALUES ($1,$2,$3,$4,$5) RETURNING *;`,
    [
      slug,
      title,
      String(data.description || "").trim(),
      Math.min(Math.max(Number(data.discount_percent || 0), 0), 100),
      data.is_active !== false,
    ],
  );
  return result.rows[0];
};

const updateBundle = async (id, data) => {
  const title = String(data.title || "").trim();
  if (!title) throw bad("Bundle title is required");
  const result = await pool.query(
    `UPDATE bundles SET slug = $1, title = $2, description = $3,
       discount_percent = $4, is_active = $5
     WHERE id = $6 RETURNING *;`,
    [
      slugify(data.slug || title),
      title,
      String(data.description || "").trim(),
      Math.min(Math.max(Number(data.discount_percent || 0), 0), 100),
      data.is_active !== false,
      Number(id),
    ],
  );
  return result.rows[0] || null;
};

const deleteBundle = async (id) => {
  const result = await pool.query(
    `DELETE FROM bundles WHERE id = $1 RETURNING id;`,
    [Number(id)],
  );
  return result.rows[0] || null;
};

const setBundleItems = async (id, items) => {
  const clean = (Array.isArray(items) ? items : [])
    .map((item) => ({
      product_id: Number(item.product_id),
      quantity: Math.max(1, Number(item.quantity) || 1),
    }))
    .filter((item) => Number.isInteger(item.product_id) && item.product_id > 0);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM bundle_items WHERE bundle_id = $1;`, [
      Number(id),
    ]);
    for (const item of clean) {
      await client.query(
        `INSERT INTO bundle_items (bundle_id, product_id, quantity)
         VALUES ($1,$2,$3) ON CONFLICT (bundle_id, product_id)
         DO UPDATE SET quantity = EXCLUDED.quantity;`,
        [Number(id), item.product_id, item.quantity],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return { bundle_id: Number(id), item_count: clean.length };
};

module.exports = {
  listPromotions,
  createPromotion,
  updatePromotion,
  deletePromotion,
  bestPromotion,
  createCollection,
  updateCollection,
  deleteCollection,
  setCollectionProducts,
  listBundlesAdmin,
  createBundle,
  updateBundle,
  deleteBundle,
  setBundleItems,
};
