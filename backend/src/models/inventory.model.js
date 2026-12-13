const { pool } = require("../config/db");

const INVENTORY_FIELDS = [
  "color_id",
  "sku",
  "stock_quantity",
  "base_price",
  "buying_price",
  "selling_price",
  "min_wholesale_qty",
  "wholesale_price",
  "mark_unavailable",
  "applicable_tax_percent",
  "is_featured",
];

// Columns safe to expose on public endpoints. buying_price is internal margin
// data and must never leave the server.
const PUBLIC_COLUMNS = `
  id, product_id, color_id, sku, stock_quantity, selling_price,
  min_wholesale_qty, wholesale_price, mark_unavailable,
  applicable_tax_percent, is_featured, created_at, updated_at
`;

const createInventory = async (data) => {
  const query = `
    INSERT INTO inventory (
      product_id,
      color_id,
      sku,
      stock_quantity,
      base_price,
      buying_price,
      selling_price,
      min_wholesale_qty,
      wholesale_price,
      mark_unavailable,
      applicable_tax_percent,
      is_featured
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    RETURNING *;
  `;

  // Price meaning:
  // - selling_price = price the customer pays (cart, checkout, public pages)
  // - buying_price  = our cost. Internal only. Never shown to customers.
  // - base_price    = kept for old data. Do not use for checkout.
  const values = [
    data.product_id,
    data.color_id ?? null,
    data.sku ?? null,
    data.stock_quantity ?? 0,
    data.base_price ?? data.selling_price ?? 0,
    data.buying_price ?? 0,
    data.selling_price,
    data.min_wholesale_qty ?? 0,
    data.wholesale_price ?? 0,
    data.mark_unavailable ?? false,
    data.applicable_tax_percent ?? null,
    data.is_featured ?? false,
  ];

  const result = await pool.query(query, values);

  return result.rows[0];
};

// Public detail for one variant. Buy Now needs the product name and picture,
// so this joins the product but still never exposes buying_price.
const getInventoryById = async (id) => {
  const query = `
    SELECT
      inv.id, inv.product_id, inv.color_id, inv.sku, inv.stock_quantity,
      inv.selling_price, inv.min_wholesale_qty, inv.wholesale_price,
      inv.mark_unavailable, inv.applicable_tax_percent, inv.is_featured,
      inv.created_at, inv.updated_at,
      p.name AS product_name, b.brand_name, col.color_name,
      img.image_url AS display_image_url
    FROM inventory inv
    JOIN products p ON p.id = inv.product_id
    LEFT JOIN brands b ON b.brand_id = p.brand_id
    LEFT JOIN colors col ON col.color_id = inv.color_id
    LEFT JOIN LATERAL (
      SELECT image_url FROM inventory_images
      WHERE inventory_images.inventory_id = inv.id
      ORDER BY is_display_image DESC, created_at ASC LIMIT 1
    ) img ON true
    WHERE inv.id = $1;
  `;

  const result = await pool.query(query, [id]);

  return result.rows[0];
};

const getInventoryByProductId = async (productId) => {
  const query = `
    SELECT ${PUBLIC_COLUMNS}
    FROM inventory
    WHERE product_id = $1;
  `;

  const result = await pool.query(query, [productId]);

  return result.rows;
};

const updateInventory = async (id, data) => {
  const fields = [];
  const values = [];

  let index = 1;

  for (const [key, value] of Object.entries(data)) {
    if (!INVENTORY_FIELDS.includes(key)) continue;
    fields.push(`${key} = $${index}`);
    values.push(value);
    index++;
  }

  if (fields.length === 0) {
    const error = new Error("No valid inventory fields to update");
    error.statusCode = 400;
    throw error;
  }

  values.push(id);

  const query = `
    UPDATE inventory
    SET ${fields.join(", ")},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $${index}
    RETURNING *;
  `;

  const result = await pool.query(query, values);

  return result.rows[0];
};

const deleteInventory = async (id) => {
  const query = `
    DELETE FROM inventory
    WHERE id = $1
    RETURNING *;
  `;

  const result = await pool.query(query, [id]);

  return result.rows[0];
};

const getFeaturedInventories = async () => {
  const query = `
    SELECT ${PUBLIC_COLUMNS}
    FROM inventory
    WHERE is_featured = true
    ORDER BY created_at DESC;
  `;
  const result = await pool.query(query);
  return result.rows;
};

module.exports = {
  createInventory,
  getInventoryById,
  getInventoryByProductId,
  updateInventory,
  deleteInventory,
  getFeaturedInventories,
};
