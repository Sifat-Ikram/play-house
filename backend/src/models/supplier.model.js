const { pool } = require("../config/db");

const COLUMNS = `id, name, contact_name, phone, email, address, city, website,
  payment_terms, lead_time_days, status, notes, created_at, updated_at`;

const PREFIXED = `s.id, s.name, s.contact_name, s.phone, s.email, s.address,
  s.city, s.website, s.payment_terms, s.lead_time_days, s.status, s.notes,
  s.created_at, s.updated_at`;

const bad = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const clean = (data) => {
  const name = String(data.name || "").trim();
  if (!name) throw bad("Supplier name is required");
  if (name.length > 120) throw bad("Supplier name is too long");

  const email = String(data.email || "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw bad("Please provide a valid supplier email");
  }

  const leadRaw = data.lead_time_days;
  const lead =
    leadRaw === "" || leadRaw === null || leadRaw === undefined
      ? null
      : Number(leadRaw);
  if (lead !== null && (!Number.isFinite(lead) || lead < 0)) {
    throw bad("Lead time must be zero or more days");
  }

  return {
    name,
    contact_name: String(data.contact_name || "").trim() || null,
    phone: String(data.phone || "").trim() || null,
    email: email || null,
    address: String(data.address || "").trim() || null,
    city: String(data.city || "").trim() || null,
    website: String(data.website || "").trim() || null,
    payment_terms: String(data.payment_terms || "").trim() || null,
    lead_time_days: lead,
    status: data.status === "inactive" ? "inactive" : "active",
    notes: String(data.notes || "").trim() || null,
  };
};

const listSuppliers = async (q) => {
  const result = await pool.query(
    `SELECT ${PREFIXED},
       (SELECT COUNT(*)::int FROM supplier_products sp
        WHERE sp.supplier_id = s.id) AS product_count,
       (SELECT COUNT(*)::int FROM purchase_orders po
        WHERE po.supplier_id = s.id) AS order_count,
       (SELECT MAX(po.created_at) FROM purchase_orders po
        WHERE po.supplier_id = s.id) AS last_order_at
     FROM suppliers s
     WHERE ($1::text IS NULL
        OR s.name ILIKE $1::text
        OR s.contact_name ILIKE $1::text
        OR s.email ILIKE $1::text)
     ORDER BY (s.status = 'inactive') ASC, s.name ASC;`,
    [q ? `%${q}%` : null],
  );
  return result.rows;
};

const getSupplier = async (id) => {
  const supplier = (
    await pool.query(`SELECT ${COLUMNS} FROM suppliers WHERE id = $1;`, [id])
  ).rows[0];
  if (!supplier) return null;

  const products = await pool.query(
    `SELECT sp.product_id, sp.supplier_sku, sp.cost_price, sp.is_preferred,
            p.name AS product_name,
            COALESCE(SUM(inv.stock_quantity), 0)::int AS total_stock
     FROM supplier_products sp
     JOIN products p ON p.id = sp.product_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE sp.supplier_id = $1
     GROUP BY sp.product_id, sp.supplier_sku, sp.cost_price, sp.is_preferred,
              p.name
     ORDER BY p.name ASC;`,
    [id],
  );

  const orders = await pool.query(
    `SELECT po.id, po.reference, po.status, po.total_cost, po.expected_date,
            po.created_at, po.received_at,
            COALESCE(SUM(poi.quantity_ordered), 0)::int AS units_ordered,
            COALESCE(SUM(poi.quantity_received), 0)::int AS units_received
     FROM purchase_orders po
     LEFT JOIN purchase_order_items poi ON poi.purchase_order_id = po.id
     WHERE po.supplier_id = $1
     GROUP BY po.id
     ORDER BY po.created_at DESC
     LIMIT 20;`,
    [id],
  );

  return { ...supplier, products: products.rows, orders: orders.rows };
};

const createSupplier = async (data, adminId) => {
  const d = clean(data);
  try {
    const result = await pool.query(
      `INSERT INTO suppliers
         (name, contact_name, phone, email, address, city, website,
          payment_terms, lead_time_days, status, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING ${COLUMNS};`,
      [
        d.name,
        d.contact_name,
        d.phone,
        d.email,
        d.address,
        d.city,
        d.website,
        d.payment_terms,
        d.lead_time_days,
        d.status,
        d.notes,
        adminId || null,
      ],
    );
    return result.rows[0];
  } catch (error) {
    if (error.code === "23505") {
      throw bad("A supplier with this name already exists");
    }
    throw error;
  }
};

const updateSupplier = async (id, data) => {
  const d = clean(data);
  try {
    const result = await pool.query(
      `UPDATE suppliers SET
         name = $1, contact_name = $2, phone = $3, email = $4, address = $5,
         city = $6, website = $7, payment_terms = $8, lead_time_days = $9,
         status = $10, notes = $11, updated_at = NOW()
       WHERE id = $12
       RETURNING ${COLUMNS};`,
      [
        d.name,
        d.contact_name,
        d.phone,
        d.email,
        d.address,
        d.city,
        d.website,
        d.payment_terms,
        d.lead_time_days,
        d.status,
        d.notes,
        id,
      ],
    );
    return result.rows[0] || null;
  } catch (error) {
    if (error.code === "23505") {
      throw bad("A supplier with this name already exists");
    }
    throw error;
  }
};

// A supplier with purchase orders is never deleted: the history must stay.
const removeSupplier = async (id) => {
  const used = await pool.query(
    `SELECT COUNT(*)::int AS count FROM purchase_orders WHERE supplier_id = $1;`,
    [id],
  );
  if (used.rows[0].count > 0) {
    throw bad("This supplier has purchase orders. Mark it inactive instead.");
  }
  const result = await pool.query(
    `DELETE FROM suppliers WHERE id = $1 RETURNING id;`,
    [id],
  );
  return result.rows[0] || null;
};

const linkProduct = async (supplierId, data) => {
  const productId = Number(data.product_id);
  if (!productId) throw bad("Choose a product");

  const cost =
    data.cost_price === "" || data.cost_price === null || data.cost_price === undefined
      ? null
      : Number(data.cost_price);
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
    throw bad("Cost price must be zero or more");
  }

  try {
    const result = await pool.query(
      `INSERT INTO supplier_products
         (supplier_id, product_id, supplier_sku, cost_price, is_preferred)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (supplier_id, product_id) DO UPDATE SET
         supplier_sku = EXCLUDED.supplier_sku,
         cost_price = EXCLUDED.cost_price,
         is_preferred = EXCLUDED.is_preferred
       RETURNING *;`,
      [
        supplierId,
        productId,
        String(data.supplier_sku || "").trim() || null,
        cost,
        data.is_preferred === true,
      ],
    );
    return result.rows[0];
  } catch (error) {
    if (error.code === "23503") throw bad("Product or supplier not found");
    throw error;
  }
};

const unlinkProduct = async (supplierId, productId) => {
  const result = await pool.query(
    `DELETE FROM supplier_products
     WHERE supplier_id = $1 AND product_id = $2 RETURNING product_id;`,
    [supplierId, productId],
  );
  return result.rows[0] || null;
};

module.exports = {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  removeSupplier,
  linkProduct,
  unlinkProduct,
  clean,
};
