require("dotenv").config({ quiet: true });

const { Client } = require("pg");
const { hashPassword } = require("../src/utils/password");

// Demo data for a fresh database, after `npm run migrate`.
// Safe to run again: existing rows are kept, nothing is duplicated.
// Never run this on the live shop unless you want demo products and demo
// accounts in it. In production it refuses to run without SEED_ALLOW_PRODUCTION=1.

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@playhouse.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "admin123";
const CUSTOMER_EMAIL = process.env.SEED_CUSTOMER_EMAIL || "customer@playhouse.local";
const CUSTOMER_PASSWORD = process.env.SEED_CUSTOMER_PASSWORD || "customer123";

const findOrCreate = async (client, checkSql, checkParams, insertSql, insertParams) => {
  const found = await client.query(checkSql, checkParams);
  if (found.rows.length) return found.rows[0].id;
  const inserted = await client.query(insertSql, insertParams);
  return inserted.rows[0].id;
};

const seed = async (client) => {
  // Accounts. Change these passwords at once if you ever seed a real shop.
  const adminHash = await hashPassword(ADMIN_PASSWORD);
  await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Demo Admin', $1, $2, 'admin')
     ON CONFLICT (email) DO NOTHING;`,
    [ADMIN_EMAIL, adminHash],
  );

  const customerHash = await hashPassword(CUSTOMER_PASSWORD);
  await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Demo Customer', $1, $2, 'user')
     ON CONFLICT (email) DO NOTHING;`,
    [CUSTOMER_EMAIL, customerHash],
  );

  // Catalogue.
  const brandId = await findOrCreate(
    client,
    "SELECT brand_id AS id FROM brands WHERE brand_name = $1;",
    ["Demo Toys"],
    "INSERT INTO brands (brand_name) VALUES ($1) RETURNING brand_id AS id;",
    ["Demo Toys"],
  );

  const categoryId = await findOrCreate(
    client,
    "SELECT category_id AS id FROM categories WHERE category_name = $1;",
    ["Demo Category"],
    "INSERT INTO categories (category_name) VALUES ($1) RETURNING category_id AS id;",
    ["Demo Category"],
  );

  const colorId = await findOrCreate(
    client,
    "SELECT color_id AS id FROM colors WHERE color_name = $1;",
    ["Red"],
    "INSERT INTO colors (color_name, hex_code) VALUES ($1, $2) RETURNING color_id AS id;",
    ["Red", "#ff0000"],
  );

  const productId = await findOrCreate(
    client,
    "SELECT id FROM products WHERE name = $1;",
    ["Demo Building Blocks"],
    `INSERT INTO products (category_id, brand_id, name, description, summary)
     VALUES ($1, $2, $3, $4, $5) RETURNING id;`,
    [
      categoryId,
      brandId,
      "Demo Building Blocks",
      "A demo product added by the seed script.",
      "Demo product. Delete it when real products are ready.",
    ],
  );

  // base_price = base price. buying_price = price the customer pays in this shop.
  // selling_price is kept equal to buying_price.
  const existingVariant = await client.query(
    "SELECT id FROM inventory WHERE product_id = $1 AND sku = $2;",
    [productId, "DEMO-BLOCKS-RED"],
  );
  if (!existingVariant.rows.length) {
    await client.query(
      `INSERT INTO inventory
         (product_id, color_id, stock_quantity, base_price, buying_price,
          selling_price, sku, is_featured)
       VALUES ($1, $2, 20, 800, 1000, 1000, 'DEMO-BLOCKS-RED', true);`,
      [productId, colorId],
    );
  }

  // One demo coupon. Deactivate it in admin before real sales.
  await client.query(
    `INSERT INTO coupons (code, description, discount_type, discount_value, is_active)
     VALUES ('WELCOME10', 'Demo coupon from the seed script', 'percent', 10, false)
     ON CONFLICT (code) DO NOTHING;`,
  );

  return { brandId, categoryId, productId };
};

const run = async () => {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not defined");
    process.exit(1);
  }
  if (process.env.NODE_ENV === "production" && process.env.SEED_ALLOW_PRODUCTION !== "1") {
    console.error(
      "Refusing to seed in production. Set SEED_ALLOW_PRODUCTION=1 only if you really want demo data in the live shop.",
    );
    process.exit(1);
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
  });

  await client.connect();
  try {
    await client.query("BEGIN");
    await seed(client);
    await client.query("COMMIT");
    console.log("Seed done.");
    console.log(`Demo admin:    ${ADMIN_EMAIL} / ${ADMIN_PASSWORD} (change the password)`);
    console.log(`Demo customer: ${CUSTOMER_EMAIL} / ${CUSTOMER_PASSWORD} (change the password)`);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
};

if (require.main === module) {
  run().catch((error) => {
    console.error("Seed failed:", error.message);
    process.exit(1);
  });
}

module.exports = { seed };
