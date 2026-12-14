const crypto = require("crypto");
const { pool } = require("../config/db");
const engagement = require("./engagement.model");

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const createRegistry = async (userId, data) => {
  const title = String(data.title || "").trim();
  if (!title) throw bad("Give the registry a name");

  const base = slugify(title) || "gift-list";
  const slug = `${base}-${crypto.randomBytes(3).toString("hex")}`;

  const result = await pool.query(
    `INSERT INTO gift_registries
       (user_id, title, slug, child_name, event_date, message, is_public)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING *;`,
    [
      userId,
      title,
      slug,
      String(data.child_name || "").trim() || null,
      data.event_date || null,
      String(data.message || "").trim() || null,
      data.is_public !== false,
    ],
  );
  return result.rows[0];
};

const listMine = async (userId) => {
  const registries = await pool.query(
    `SELECT g.*,
       (SELECT COUNT(*)::int FROM gift_registry_items i WHERE i.registry_id = g.id)
         AS item_count,
       (SELECT COALESCE(SUM(i.quantity_purchased), 0)::int
          FROM gift_registry_items i WHERE i.registry_id = g.id) AS purchased_count
     FROM gift_registries g
     WHERE g.user_id = $1
     ORDER BY g.created_at DESC;`,
    [userId],
  );

  const ids = registries.rows.map((row) => row.id);
  if (ids.length === 0) return [];
  const items = await pool.query(
    `SELECT i.*, p.name AS product_name
     FROM gift_registry_items i
     JOIN products p ON p.id = i.product_id
     WHERE i.registry_id = ANY($1::int[])
     ORDER BY i.created_at ASC;`,
    [ids],
  );
  return registries.rows.map((registry) => ({
    ...registry,
    items: items.rows.filter((item) => item.registry_id === registry.id),
  }));
};

const getBySlug = async (slug, { includePrivate = false } = {}) => {
  const registry = (
    await pool.query(`SELECT * FROM gift_registries WHERE slug = $1;`, [slug])
  ).rows[0];
  if (!registry) throw bad("Gift registry not found", 404);
  if (!registry.is_public && !includePrivate) {
    throw bad("This gift registry is private", 403);
  }

  const items = await pool.query(
    `SELECT i.id, i.product_id, i.quantity_wanted, i.quantity_purchased,
            i.purchased_by, i.purchased_at, p.name AS product_name
     FROM gift_registry_items i
     JOIN products p ON p.id = i.product_id
     WHERE i.registry_id = $1
     ORDER BY i.created_at ASC;`,
    [registry.id],
  );

  const productIds = items.rows.map((item) => item.product_id);
  const cards = await engagement.listCardsByIds(productIds);
  const byId = new Map(cards.map((card) => [card.product_id, card]));

  return {
    ...registry,
    items: items.rows.map((item) => ({
      ...item,
      product: byId.get(item.product_id) || null,
    })),
  };
};

const addItem = async (userId, registryId, data) => {
  const owned = await pool.query(
    `SELECT id FROM gift_registries WHERE id = $1 AND user_id = $2;`,
    [Number(registryId), userId],
  );
  if (!owned.rows[0]) throw bad("Gift registry not found", 404);

  const productId = Number(data.product_id);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw bad("Choose a product");
  }
  const quantity = Math.max(1, Number(data.quantity_wanted) || 1);

  const result = await pool.query(
    `INSERT INTO gift_registry_items (registry_id, product_id, quantity_wanted)
     VALUES ($1,$2,$3)
     ON CONFLICT (registry_id, product_id)
     DO UPDATE SET quantity_wanted = $3
     RETURNING *;`,
    [Number(registryId), productId, quantity],
  );
  return result.rows[0];
};

const removeItem = async (userId, registryId, itemId) => {
  const result = await pool.query(
    `DELETE FROM gift_registry_items i
     USING gift_registries g
     WHERE i.registry_id = g.id AND g.user_id = $1
       AND i.registry_id = $2 AND i.id = $3
     RETURNING i.id;`,
    [userId, Number(registryId), Number(itemId)],
  );
  return result.rows[0] || null;
};

const markPurchased = async (slug, itemId, buyerName) => {
  const item = (
    await pool.query(
      `SELECT i.*, g.is_public FROM gift_registry_items i
       JOIN gift_registries g ON g.id = i.registry_id
       WHERE g.slug = $1 AND i.id = $2;`,
      [slug, Number(itemId)],
    )
  ).rows[0];
  if (!item) throw bad("Gift not found", 404);
  if (!item.is_public) throw bad("This gift registry is private", 403);

  const result = await pool.query(
    `UPDATE gift_registry_items SET
       quantity_purchased = LEAST(quantity_purchased + 1, quantity_wanted),
       purchased_by = $1, purchased_at = NOW()
     WHERE id = $2 RETURNING *;`,
    [String(buyerName || "").trim().slice(0, 80) || "A friend", Number(itemId)],
  );
  return result.rows[0];
};

const removeRegistry = async (userId, registryId) => {
  const result = await pool.query(
    `DELETE FROM gift_registries WHERE id = $1 AND user_id = $2 RETURNING id;`,
    [Number(registryId), userId],
  );
  return result.rows[0] || null;
};

const listAll = async () => {
  const result = await pool.query(
    `SELECT g.*, u.name AS owner_name, u.email AS owner_email,
       (SELECT COUNT(*)::int FROM gift_registry_items i WHERE i.registry_id = g.id)
         AS item_count
     FROM gift_registries g
     JOIN users u ON u.id = g.user_id
     ORDER BY g.created_at DESC LIMIT 100;`,
  );
  return result.rows;
};

module.exports = {
  createRegistry,
  listMine,
  getBySlug,
  addItem,
  removeItem,
  markPurchased,
  removeRegistry,
  listAll,
};
