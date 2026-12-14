const { pool } = require("../config/db");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const CARD_COLUMNS = `p.id AS product_id, p.name AS product_name,
  b.brand_name, c.category_name, p.occasion, p.interest,
  p.minimum_age_range, p.maximum_age_range,
  inv.id AS inventory_id, inv.selling_price, inv.stock_quantity,
  img.image_url AS display_image_url`;

const CARD_JOINS = `
  FROM products p
  LEFT JOIN brands b ON b.brand_id = p.brand_id
  LEFT JOIN categories c ON c.category_id = p.category_id
  INNER JOIN LATERAL (
    SELECT i.id, i.selling_price, i.stock_quantity
    FROM inventory i
    WHERE i.product_id = p.id AND i.mark_unavailable = false
    ORDER BY i.created_at ASC LIMIT 1
  ) inv ON true
  LEFT JOIN LATERAL (
    SELECT image_url FROM inventory_images
    WHERE inventory_images.inventory_id = inv.id
      AND inventory_images.is_display_image = true
    ORDER BY created_at ASC LIMIT 1
  ) img ON true
`;

const listCardsByIds = async (ids) => {
  const clean = (Array.isArray(ids) ? ids : [])
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0);
  if (clean.length === 0) return [];
  const result = await pool.query(
    `SELECT ${CARD_COLUMNS} ${CARD_JOINS} WHERE p.id = ANY($1::int[]);`,
    [clean],
  );
  const byId = new Map(result.rows.map((row) => [row.product_id, row]));
  return clean.map((id) => byId.get(id)).filter(Boolean);
};

// ---------------- Wishlist ----------------

const listWishlist = async (userId) => {
  const result = await pool.query(
    `SELECT ${CARD_COLUMNS} ${CARD_JOINS}
     JOIN wishlists w ON w.product_id = p.id AND w.user_id = $1
     ORDER BY w.created_at DESC;`,
    [userId],
  );
  return result.rows;
};

const addWishlist = async (userId, productId) => {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) throw bad("Choose a product");
  const result = await pool.query(
    `INSERT INTO wishlists (user_id, product_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, product_id) DO NOTHING
     RETURNING product_id;`,
    [userId, id],
  );
  return { product_id: id, added: result.rowCount > 0 };
};

const removeWishlist = async (userId, productId) => {
  const result = await pool.query(
    `DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2
     RETURNING product_id;`,
    [userId, Number(productId)],
  );
  return result.rows[0] || null;
};

// Save many items at once (the browser list is pushed up on login).
const syncWishlist = async (userId, productIds) => {
  const ids = (Array.isArray(productIds) ? productIds : [])
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, 200);
  for (const id of ids) {
    await pool.query(
      `INSERT INTO wishlists (user_id, product_id)
       VALUES ($1, $2) ON CONFLICT (user_id, product_id) DO NOTHING;`,
      [userId, id],
    );
  }
  return listWishlist(userId);
};

// ---------------- Recently viewed ----------------

const recordView = async (userId, productId) => {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) throw bad("Choose a product");
  await pool.query(
    `INSERT INTO recently_viewed (user_id, product_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, product_id)
     DO UPDATE SET viewed_at = NOW();`,
    [userId, id],
  );
  return { product_id: id };
};

const listRecentlyViewed = async (userId, limit = 8) => {
  const result = await pool.query(
    `SELECT ${CARD_COLUMNS}, rv.viewed_at ${CARD_JOINS}
     JOIN recently_viewed rv ON rv.product_id = p.id AND rv.user_id = $1
     ORDER BY rv.viewed_at DESC
     LIMIT $2::int;`,
    [userId, Math.min(Math.max(Number(limit) || 8, 1), 20)],
  );
  return result.rows;
};

// ---------------- Comparison ----------------

const getComparison = async (userId) => {
  const result = await pool.query(
    `SELECT product_ids FROM saved_comparisons WHERE user_id = $1;`,
    [userId],
  );
  const ids = Array.isArray(result.rows[0]?.product_ids)
    ? result.rows[0].product_ids
    : [];
  return listCardsByIds(ids);
};

const saveComparison = async (userId, productIds) => {
  const ids = (Array.isArray(productIds) ? productIds : [])
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, 4);
  await pool.query(
    `INSERT INTO saved_comparisons (user_id, product_ids, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id)
     DO UPDATE SET product_ids = EXCLUDED.product_ids, updated_at = NOW();`,
    [userId, JSON.stringify(ids)],
  );
  return listCardsByIds(ids);
};

// ---------------- Recommendations ----------------

const recommendations = async (productId) => {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) throw bad("Choose a product");

  const current = (
    await pool.query(`SELECT id, brand_id, category_id FROM products WHERE id = $1;`, [
      id,
    ])
  ).rows[0];
  if (!current) throw bad("Product not found", 404);

  const related = await pool.query(
    `SELECT ${CARD_COLUMNS} ${CARD_JOINS}
     WHERE p.category_id = $1 AND p.id <> $2
     ORDER BY p.created_at DESC LIMIT 4;`,
    [current.category_id, id],
  );

  const similar = await pool.query(
    `SELECT ${CARD_COLUMNS} ${CARD_JOINS}
     WHERE p.brand_id = $1 AND p.id <> $2
     ORDER BY p.created_at DESC LIMIT 4;`,
    [current.brand_id, id],
  );

  // Products bought in the same orders as this one.
  const together = await pool.query(
    `SELECT inv2.product_id, COUNT(*)::int AS bought
     FROM order_items oi
     JOIN inventory inv2 ON inv2.id = oi.inventory_id
     WHERE oi.order_id IN (
       SELECT oi2.order_id FROM order_items oi2
       JOIN inventory inv3 ON inv3.id = oi2.inventory_id
       WHERE inv3.product_id = $1
     )
     AND inv2.product_id <> $1
     GROUP BY inv2.product_id
     ORDER BY bought DESC
     LIMIT 4;`,
    [id],
  );

  return {
    related: related.rows,
    similar: similar.rows,
    together: await listCardsByIds(together.rows.map((row) => row.product_id)),
  };
};

// ---------------- Gift finder ----------------

const giftFinder = async ({ minAge, maxAge, interest, occasion, budget } = {}) => {
  const values = [];
  const where = ["inv.stock_quantity > 0"];

  if (minAge !== undefined && minAge !== null && minAge !== "") {
    values.push(Number(minAge));
    where.push(`(p.maximum_age_range IS NULL OR p.maximum_age_range >= $${values.length})`);
    values.push(Number(minAge));
    where.push(`(p.minimum_age_range IS NULL OR p.minimum_age_range <= $${values.length})`);
  }
  if (maxAge !== undefined && maxAge !== null && maxAge !== "") {
    values.push(Number(maxAge));
    where.push(`(p.minimum_age_range IS NULL OR p.minimum_age_range <= $${values.length})`);
  }
  if (interest) {
    values.push(String(interest));
    where.push(`LOWER(p.interest) = LOWER($${values.length})`);
  }
  if (occasion) {
    values.push(String(occasion));
    where.push(`LOWER(p.occasion) = LOWER($${values.length})`);
  }
  if (budget !== undefined && budget !== null && budget !== "") {
    values.push(Number(budget));
    where.push(`inv.selling_price <= $${values.length}`);
  }

  const result = await pool.query(
    `SELECT ${CARD_COLUMNS} ${CARD_JOINS}
     WHERE ${where.join(" AND ")}
     ORDER BY inv.selling_price ASC
     LIMIT 24;`,
    values,
  );
  return result.rows;
};

// ---------------- Collections ----------------

const listCollections = async (onlyActive = true) => {
  const result = await pool.query(
    `SELECT c.*,
       (SELECT COUNT(*)::int FROM collection_products cp WHERE cp.collection_id = c.id)
         AS product_count
     FROM collections c
     WHERE ($1::boolean = false OR c.is_active = true)
     ORDER BY c.sort_order ASC, c.title ASC;`,
    [onlyActive],
  );
  return result.rows;
};

const getCollection = async (slug) => {
  const collection = (
    await pool.query(`SELECT * FROM collections WHERE slug = $1;`, [slug])
  ).rows[0];
  if (!collection) throw bad("Collection not found", 404);

  const products = await pool.query(
    `SELECT ${CARD_COLUMNS}, cp.sort_order ${CARD_JOINS}
     JOIN collection_products cp ON cp.product_id = p.id
     WHERE cp.collection_id = $1
     ORDER BY cp.sort_order ASC, p.name ASC;`,
    [collection.id],
  );
  return { ...collection, products: products.rows };
};

// ---------------- Bundles ----------------

const listBundles = async (onlyActive = true) => {
  const result = await pool.query(
    `SELECT b.*,
       (SELECT COUNT(*)::int FROM bundle_items bi WHERE bi.bundle_id = b.id)
         AS item_count
     FROM bundles b
     WHERE ($1::boolean = false OR b.is_active = true)
     ORDER BY b.created_at DESC;`,
    [onlyActive],
  );
  return result.rows;
};

const getBundle = async (slug) => {
  const bundle = (
    await pool.query(`SELECT * FROM bundles WHERE slug = $1;`, [slug])
  ).rows[0];
  if (!bundle) throw bad("Bundle not found", 404);

  const result = await pool.query(
    `SELECT bi.quantity, ${CARD_COLUMNS} ${CARD_JOINS}
     JOIN bundle_items bi ON bi.product_id = p.id
     WHERE bi.bundle_id = $1
     ORDER BY p.name ASC;`,
    [bundle.id],
  );

  const items = result.rows;
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.selling_price) * Number(item.quantity),
    0,
  );
  const discount = Math.round(
    ((subtotal * Number(bundle.discount_percent)) / 100 + Number.EPSILON) * 100,
  ) / 100;

  return {
    ...bundle,
    items,
    subtotal: Math.round((subtotal + Number.EPSILON) * 100) / 100,
    bundle_price: Math.round((subtotal - discount + Number.EPSILON) * 100) / 100,
  };
};

// ---------------- Review moderation ----------------

const listReviewsForModeration = async ({ published = null } = {}) => {
  const result = await pool.query(
    `SELECT r.review_id, r.product_id, r.user_name, r.review_rating,
            r.review_comment, r.user_image_url, r.images, r.is_published,
            r.created_at, p.name AS product_name
     FROM reviews r
     LEFT JOIN products p ON p.id = r.product_id
     WHERE ($1::boolean IS NULL OR r.is_published = $1::boolean)
     ORDER BY r.created_at DESC
     LIMIT 200;`,
    [published],
  );
  return result.rows;
};

const setReviewPublished = async (reviewId, isPublished) => {
  const result = await pool.query(
    `UPDATE reviews SET is_published = $1 WHERE review_id = $2
     RETURNING review_id, is_published;`,
    [isPublished === true, Number(reviewId)],
  );
  return result.rows[0] || null;
};

module.exports = {
  listCardsByIds,
  listWishlist,
  addWishlist,
  removeWishlist,
  syncWishlist,
  recordView,
  listRecentlyViewed,
  getComparison,
  saveComparison,
  recommendations,
  giftFinder,
  listCollections,
  getCollection,
  listBundles,
  getBundle,
  listReviewsForModeration,
  setReviewPublished,
};
